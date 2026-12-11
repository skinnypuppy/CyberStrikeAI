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

func TestUnfinishedPlanPreservesDraftAndStepDetails(t *testing.T) {
	db, err := database.NewDB(filepath.Join(t.TempDir(), "chat.db"), zap.NewNop())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = db.Close() })
	conversation, err := db.CreateConversation("Draft notes", database.ConversationCreateMeta{})
	if err != nil {
		t.Fatal(err)
	}
	message, err := db.AddMessage(conversation.ID, "assistant", "Processing...", nil)
	if err != nil {
		t.Fatal(err)
	}
	const draft = "This is the organized **draft notes**."
	result := &multiagent.RunResult{
		Response:                draft,
		RuntimeStatus:           agentfinalizer.StatusBlocked,
		RuntimeCompletionReason: multiagent.ReasonUnfinishedPlan,
		UnfinishedPlanSteps: []multiagent.PlanStep{
			{ID: "1", Subject: "verify numbers", Status: "in_progress"},
			{ID: "2", Subject: "proofread [title]\nand summary", Status: "pending"},
		},
	}
	h := &AgentHandler{db: db}
	decision := h.finalizeAgentRunForDelivery(conversation.ID, message.ID, "single", result, nil, "")
	if decision.Status != agentfinalizer.StatusBlocked || decision.Finalized || decision.Finalizable || decision.EvidenceVerified {
		t.Fatalf("a draft must not be promoted to a completed result: %+v", decision)
	}
	reply := finalizationBlockedMessage(decision)
	for _, want := range []string{"This round's task is not finished", "running · verify numbers", "pending · proofread \\[title\\] and summary", "interim results", draft} {
		if !strings.Contains(reply, want) {
			t.Fatalf("reply is missing %q: %q", want, reply)
		}
	}
	if strings.Contains(reply, "agent run status is blocked") {
		t.Fatalf("reply contains a redundant internal status: %q", reply)
	}
	payload := finalizationResponsePayload(decision, nil)
	steps, ok := payload["unfinishedPlanSteps"].([]multiagent.PlanStep)
	if !ok || len(steps) != 2 || steps[1] != result.UnfinishedPlanSteps[1] {
		t.Fatalf("response metadata lost unfinished steps: %+v", payload)
	}
	var saved string
	if err := db.QueryRow("SELECT content FROM messages WHERE id = ?", message.ID).Scan(&saved); err != nil {
		t.Fatal(err)
	}
	if saved != reply {
		t.Fatalf("reloading chat should show the same reply, got %q", saved)
	}
	details, err := db.GetProcessDetails(message.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(details) != 1 || details[0].EventType != "finalization_check" ||
		!strings.Contains(details[0].Message, "verify numbers") || strings.Contains(details[0].Message, draft) {
		t.Fatalf("expected a concise finalization check, got %+v", details)
	}
}

func TestUnfinishedPlanWithoutDraftShowsOnlyNotice(t *testing.T) {
	for _, response := range []string{"", "(The Pi session completed, but no assistant text output was captured.)"} {
		result := &multiagent.RunResult{
			Response:                response,
			RuntimeStatus:           agentfinalizer.StatusBlocked,
			RuntimeCompletionReason: multiagent.ReasonUnfinishedPlan,
		}
		reply := finalizationBlockedMessage(agentfinalizer.FromRunResult(nil, result, agentfinalizer.Input{}))
		if reply != "this round is unfinished: the plan still has pending or running steps." {
			t.Fatalf("expected only the notice, got %q", reply)
		}
	}
}

func TestIterationLimitPreservesDraftAndUnfinishedStepsWithoutRawBlockedCheck(t *testing.T) {
	for _, reason := range []string{multiagent.ReasonIterationLimit, multiagent.ReasonPlanningIterationLimit} {
		result := &multiagent.RunResult{
			Response:                "The first half already written.",
			RuntimeStatus:           agentfinalizer.StatusBlocked,
			RuntimeCompletionReason: reason,
			UnfinishedPlanSteps: []multiagent.PlanStep{
				{ID: "2", Subject: "verify backend weak credentials", Status: "in_progress"},
			},
		}
		decision := agentfinalizer.FromRunResult(nil, result, agentfinalizer.Input{})
		if decision.Finalizable || decision.Status != agentfinalizer.StatusBlocked || decision.CompletionReason != reason {
			t.Fatalf("unexpected decision for %s: %+v", reason, decision)
		}
		reply := finalizationBlockedMessage(decision)
		for _, want := range []string{"continue", "running · verify backend weak credentials", "interim results", "The first half already written."} {
			if !strings.Contains(reply, want) {
				t.Fatalf("reason=%s reply missing %q: %q", reason, want, reply)
			}
		}
		if strings.Contains(reply, "agent run status is blocked") {
			t.Fatalf("reason=%s reply leaked raw internal check: %q", reason, reply)
		}
		checkMsg := finalizationCheckMessage(decision)
		if strings.Contains(checkMsg, "The first half already written.") || !strings.Contains(checkMsg, "verify backend weak credentials") {
			t.Fatalf("reason=%s expected concise check message, got %q", reason, checkMsg)
		}
	}
}
