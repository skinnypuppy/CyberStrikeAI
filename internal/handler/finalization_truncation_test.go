package handler

import (
	"path/filepath"
	"strings"
	"testing"

	"cyberstrike-ai/internal/agentfinalizer"
	"cyberstrike-ai/internal/database"
	"cyberstrike-ai/internal/multiagent"

	"go.uber.org/zap"
)

func TestFinalizationBlockedMessageKeepsTruncatedText(t *testing.T) {
	decision := agentfinalizer.Decision{
		Status:           agentfinalizer.StatusBlocked,
		CompletionReason: multiagent.ReasonModelOutputTruncated,
		FinalText:        "on",
		MissingChecks:    []string{"agent run status is blocked"},
	}
	got := finalizationBlockedMessage(decision)
	if !strings.Contains(got, "on") || !strings.Contains(got, "\n---\n") || !strings.Contains(got, "Send \"continue\" to keep generating.") {
		t.Fatalf("truncated text was discarded: %q", got)
	}
	if strings.TrimSpace(got) == "the model output reached its length limit; this reply is unfinished.\nreason: model_output_truncated\nmissing checks: agent run status is blocked" {
		t.Fatal("blocked notice replaced the generated text")
	}

	empty := finalizationBlockedMessage(agentfinalizer.Decision{
		Status:           agentfinalizer.StatusBlocked,
		CompletionReason: multiagent.ReasonModelOutputTruncated,
		MissingChecks:    []string{"agent run status is blocked"},
	})
	if strings.Contains(empty, "---") || !strings.HasPrefix(empty, "the model output reached its length limit; this reply is unfinished.") {
		t.Fatalf("empty truncation should stay a notice: %q", empty)
	}

	unfinished := finalizationBlockedMessage(agentfinalizer.Decision{
		Status:           agentfinalizer.StatusBlocked,
		CompletionReason: multiagent.ReasonUnfinishedPlan,
		FinalText:        "Plan body",
	})
	if !strings.Contains(unfinished, "Plan body") || !strings.Contains(unfinished, "unfinished") || strings.Contains(unfinished, "length limit") {
		t.Fatalf("unfinished plan notice changed: %q", unfinished)
	}

	hitl := finalizationBlockedMessage(agentfinalizer.Decision{
		Status:           agentfinalizer.StatusAwaitingHITL,
		CompletionReason: agentfinalizer.ReasonAwaitingHITL,
		FinalText:        "Body pending approval",
	})
	if strings.Contains(hitl, "Body pending approval") {
		t.Fatalf("awaiting HITL should keep its status notice: %q", hitl)
	}
}

func TestPersistTruncatedFinalizationKeepsGeneratedText(t *testing.T) {
	logger := zap.NewNop()
	db, err := database.NewDB(filepath.Join(t.TempDir(), "truncation.db"), logger)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	conv, err := db.CreateConversation("truncation", database.ConversationCreateMeta{})
	if err != nil {
		t.Fatal(err)
	}
	msg, err := db.AddMessage(conv.ID, "assistant", "Available tools (use only when operating on this connection; set connection_id to \"", nil)
	if err != nil {
		t.Fatal(err)
	}
	h := &AgentHandler{db: db, logger: logger}
	decision := agentfinalizer.Decision{
		Status:           agentfinalizer.StatusBlocked,
		CompletionReason: multiagent.ReasonModelOutputTruncated,
		FinalText:        "on",
		MissingChecks:    []string{"agent run status is blocked"},
		Finalizable:      false,
	}
	h.persistFinalizationDecision(conv.ID, msg.ID, "single", nil, "", decision)
	messages, err := db.GetMessages(conv.ID)
	if err != nil {
		t.Fatal(err)
	}
	var stored string
	for _, message := range messages {
		if message.ID == msg.ID {
			stored = message.Content
		}
	}
	if !strings.Contains(stored, "on") || !strings.Contains(stored, multiagent.ReasonModelOutputTruncated) {
		t.Fatalf("stored content discarded the partial answer: %q", stored)
	}
}
