package app

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"

	"cyberstrike-ai/internal/authctx"
	"cyberstrike-ai/internal/config"
	"cyberstrike-ai/internal/database"
	"cyberstrike-ai/internal/mcp"
	"cyberstrike-ai/internal/mcp/builtin"
	"cyberstrike-ai/internal/project"

	"go.uber.org/zap"
)

func projectIDFromConversation(db *database.DB, ctx context.Context) (string, error) {
	convID := mcpAuthorizationConversationID(ctx)
	if convID == "" {
		return "", fmt.Errorf("cannot determine the current conversation; use the project fact tool within a conversation context")
	}
	pid, err := db.GetConversationProjectID(convID)
	if err != nil {
		return "", err
	}
	if strings.TrimSpace(pid) == "" {
		return "", fmt.Errorf("Current conversation has no bound project; select a project in the conversation or create a conversation with a project first")
	}
	p, err := db.GetProject(pid)
	if err != nil {
		return "", err
	}
	if p.Status == database.ProjectStatusArchived {
		return "", fmt.Errorf("Project is archived; restore it to use project facts in conversations")
	}
	return pid, nil
}

func textResult(msg string, isErr bool) *mcp.ToolResult {
	return &mcp.ToolResult{
		Content: []mcp.Content{{Type: "text", Text: msg}},
		IsError: isErr,
	}
}

// registerProjectFactTools 注册项目黑板 MCP 工具。
func registerProjectFactTools(mcpServer *mcp.Server, db *database.DB, cfg *config.Config, logger *zap.Logger) {
	if db == nil || cfg == nil || !cfg.Project.Enabled {
		if logger != nil {
			logger.Info("Project fact board tools not registered (not enabled)")
		}
		return
	}

	upsertTool := mcp.Tool{
		Name: builtin.ToolUpsertProjectFact,
		Description: "Write or update project blackboard facts, used to persist reproducible context across sessions (not formal vulnerability entries; deliverable vulnerabilities use record_vulnerability separately)." +
			"Record while testing: call immediately after confirming new cognition (port/entry/credential/exploitable point) with same fact_key overwrites update, do not wait until session ends." +
			"Prohibited to write only conclusions: summary must contain what+where+how to verify; body must contain attack chain/request-response/command and other reproducible details." +
			"Discovery type recommends fact_key as finding|chain|exploit|poc/<slug>, category corresponds to finding|chain|exploit|poc, body filled per attack chain template." +
			"Script results use category=note、artifact/<slug>, body records working directory relative path, dependencies, invocation method and success evidence; test results use category=note、test/<slug>, body records tested conditions, evidence and retest trigger conditions, negative conclusions do not use deprecated." +
			"Environment type uses target|auth|infra|business/<slug>. Same fact_key overwrites update. Current conversation must be bound to a project.",
		ShortDescription: "Write/update project fact (including attack chain body)",
		InputSchema: map[string]interface{}{
			"type": "object",
			"properties": map[string]interface{}{
				"fact_key": map[string]interface{}{
					"type":        "string",
					"description": "Unique key within the project: target/primary_domain, finding/sqli-login, exploit/upload-rce, etc.",
				},
				"category": map[string]interface{}{
					"type":        "string",
					"description": "target | auth | infra | business | finding | chain | exploit | poc | note",
					"enum":        []string{"target", "auth", "infra", "business", "finding", "chain", "exploit", "poc", "note"},
				},
				"summary": map[string]interface{}{
					"type":        "string",
					"description": "Index line: conclusion + location + trigger/verification points (do not write empty statements like \"XSS exists\")",
				},
				"body": map[string]interface{}{
					"type": "string",
					"description": "Full reproducible detail (returned only by get_project_fact): must include attack chain steps, raw HTTP/commands, observed responses, evidence, and relations." +
						"Required on first write for findings/exploits; environment facts should include source evidence. Attack-chain facts may follow the template sections: Conclusion, Target and Entry, Attack Chain, Exploit/POC, Key Evidence, Relations, Notes." +
						"When updating an existing fact_key, omitting or leaving body empty keeps the existing body in the store (you may change only the summary).",
				},
				"confidence": map[string]interface{}{
					"type":        "string",
					"description": "confirmed | tentative | deprecated. Upgrading to confirmed requires confirmation_note.",
					"enum":        []string{"confirmed", "tentative", "deprecated"},
				},
				"confirmation_note": map[string]interface{}{
					"type":        "string",
					"description": "Review note when marking a fact as confirmed. Without it, a fact cannot be upgraded to confirmed from any other confidence level.",
				},
				"pinned": map[string]interface{}{
					"type":        "boolean",
					"description": "Whether to appear first in the fact board index",
				},
				"related_vulnerability_id": map[string]interface{}{
					"type":        "string",
					"description": "Optional: related vulnerability record ID",
				},
				"asset_ids": map[string]interface{}{
					"type":        "array",
					"description": "Optional: asset IDs this fact refers to. Passing replaces existing links; omitting keeps them. When confirmed together with successful tool receipts, it counts toward asset observation coverage.",
					"items":       map[string]interface{}{"type": "string"},
				},
				"execution_ids": map[string]interface{}{
					"type":        "array",
					"description": "Optional: successful tool execution IDs supporting this fact (tool_executions.id). Passing replaces existing links; omitting keeps them.",
					"items":       map[string]interface{}{"type": "string"},
				},
				"links": map[string]interface{}{
					"type":        "array",
					"description": "Optional: relation edges (from → this fact). A finding needs at least one {from:target/*, type:discovered_on}; to record an exploit on a finding use {from:exploit/*, type:exploits}. Omit to keep existing edges; pass [] to clear all relation edges.",
					"items": map[string]interface{}{
						"type": "object",
						"properties": map[string]interface{}{
							"from": map[string]interface{}{
								"type":        "string",
								"description": "Source fact_key: stored as from → this fact",
							},
							"type": map[string]interface{}{
								"type":        "string",
								"description": "depends_on | leads_to | enables | exploits | discovered_on | contains | part_of | supports",
							},
							"confidence": map[string]interface{}{
								"type":        "string",
								"description": "confirmed | tentative | deprecated",
							},
						},
						"required": []string{"from", "type"},
					},
				},
			},
			"required": []string{"fact_key", "summary"},
		},
	}

	mcpServer.RegisterTool(upsertTool, func(ctx context.Context, args map[string]interface{}) (*mcp.ToolResult, error) {
		projectID, err := projectIDFromConversation(db, ctx)
		if err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		factKey, _ := args["fact_key"].(string)
		summary, _ := args["summary"].(string)
		if database.IsContextCheckpointKey(factKey) {
			return textResult("Error: note/context-* are system continuation records and cannot be overwritten with fact write tools; use a separate fact_key for project-shared facts", true), nil
		}
		if strings.TrimSpace(factKey) == "" || strings.TrimSpace(summary) == "" {
			return textResult("Error: fact_key and summary are required", true), nil
		}
		if len([]rune(summary)) > cfg.Project.FactSummaryMaxRunesEffective() {
			return textResult(fmt.Sprintf("Error: summary is too long (max %d characters)", cfg.Project.FactSummaryMaxRunesEffective()), true), nil
		}
		f := &database.ProjectFact{
			ProjectID:              projectID,
			FactKey:                factKey,
			Category:               strArg(args, "category"),
			Summary:                summary,
			Body:                   strArg(args, "body"),
			Confidence:             strArg(args, "confidence"),
			Pinned:                 boolArg(args, "pinned"),
			RelatedVulnerabilityID: strArg(args, "related_vulnerability_id"),
			ConfirmationNote:       strArg(args, "confirmation_note"),
		}
		if convID := mcpAuthorizationConversationID(ctx); convID != "" {
			f.SourceConversationID = convID
		}
		_, hasAssets := args["asset_ids"]
		_, hasExecutions := args["execution_ids"]
		created, err := db.SaveProjectFact(f, stringListArg(args["asset_ids"]), stringListArg(args["execution_ids"]), hasAssets, hasExecutions)
		if err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		if _, hasLinks := args["links"]; hasLinks {
			linkInputs, err := project.ParseFactLinkInputs(args["links"])
			if err != nil {
				return textResult("Error: "+err.Error(), true), nil
			}
			convID := mcpAuthorizationConversationID(ctx)
			if err := project.PersistFactLinksFromParsed(db, projectID, created.FactKey, convID, linkInputs, true); err != nil {
				return textResult("Error: failed to save relation edges: "+err.Error(), true), nil
			}
			created, _ = db.GetProjectFactByKey(projectID, created.FactKey)
		} else if parsed := project.ParseLinksFromBody(created.Body); len(parsed) > 0 {
			if err := project.PersistFactIncomingLinks(db, projectID, created.FactKey, parsed, true); err != nil {
				return textResult("Error: failed to parse edges from body: "+err.Error(), true), nil
			}
			created, _ = db.GetProjectFactByKey(projectID, created.FactKey)
		}
		msg := fmt.Sprintf("Fact saved.\nfact_key: %s\nid: %s\nconfidence: %s", created.FactKey, created.ID, created.Confidence)
		if in, _ := db.ListIncomingProjectFactEdges(projectID, created.FactKey); len(in) > 0 {
			in = scopedProjectMemoryEdges(db, projectID, mcpAuthorizationConversationID(ctx), false, in)
			if len(in) > 0 {
				msg += "\nRelation edges: " + project.FormatFactLinksText(in)
			}
		}
		if warn := project.SparseBodyWarningIfNeeded(f.Category, f.FactKey, f.Body); warn != "" {
			msg += warn
		}
		if principal, hasPrincipal := authctx.PrincipalFromContext(ctx); !hasPrincipal || principal.HasPermission("asset:write") {
			ownerID := ""
			allowGlobal := true
			if hasPrincipal {
				ownerID = principal.UserID
				allowGlobal = principal.ScopeFor("asset:write") == database.RBACScopeAll
			}
			_, _ = db.SyncFactTargetsToAssets(projectID, created, ownerID, allowGlobal)
		}
		return textResult(msg, false), nil
	})

	getTool := mcp.Tool{
		Name:             builtin.ToolGetProjectFact,
		Description:      "Get full body and metadata of project fact by fact_key. Default reads shared facts and current session continuation records; other session continuations require explicit include_history=true, for historical reference only. Call when summary is insufficient, do not fabricate details.",
		ShortDescription: "Get fact details by key",
		InputSchema: map[string]interface{}{
			"type": "object",
			"properties": map[string]interface{}{
				"include_history": map[string]interface{}{"type": "boolean", "description": "Explicitly query auto-continuation records from other conversations in this project; defaults to false — historical records are not current task instructions"},
				"fact_key":        map[string]interface{}{"type": "string", "description": "fact key"},
			},
			"required": []string{"fact_key"},
		},
	}
	mcpServer.RegisterTool(getTool, func(ctx context.Context, args map[string]interface{}) (*mcp.ToolResult, error) {
		projectID, err := projectIDFromConversation(db, ctx)
		if err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		key := strings.TrimSpace(strArg(args, "fact_key"))
		if key == "" {
			return textResult("Error: fact_key is required", true), nil
		}
		f, err := db.GetProjectFactByKey(projectID, key)
		if err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		conversationID := mcpAuthorizationConversationID(ctx)
		includeHistory := boolArg(args, "include_history")
		if !database.ContextCheckpointVisible(f, conversationID, includeHistory) {
			return textResult("This key is a historical continuation record from another conversation or an unknown source; to reference it, pass include_history=true explicitly. Historical tasks are not executed automatically.", true), nil
		}
		msg := fmt.Sprintf("fact_key: %s\ncategory: %s\nconfidence: %s\nsummary: %s\nupdated_at: %s",
			f.FactKey, f.Category, f.Confidence, f.Summary, f.UpdatedAt.Format("2006-01-02 15:04:05"))
		if f.RelatedVulnerabilityID != "" {
			msg += fmt.Sprintf("\nrelated_vulnerability_id: %s", f.RelatedVulnerabilityID)
		}
		if f.SourceConversationID != "" {
			msg += fmt.Sprintf("\nsource_conversation_id: %s", f.SourceConversationID)
		}
		if in, _ := db.ListIncomingProjectFactEdges(projectID, f.FactKey); len(in) > 0 {
			in = scopedProjectMemoryEdges(db, projectID, conversationID, includeHistory, in)
			msg += "\nRelation edges (from → this fact):\n"
			for _, e := range in {
				msg += fmt.Sprintf("- %s ← %s (%s)\n", e.EdgeType, e.SourceFactKey, e.Confidence)
			}
		}
		if out, _ := db.ListOutgoingProjectFactEdges(projectID, f.FactKey); len(out) > 0 {
			out = scopedProjectMemoryEdges(db, projectID, conversationID, includeHistory, out)
			msg += "Points to other facts:\n"
			for _, e := range out {
				msg += fmt.Sprintf("- %s → %s (%s)\n", e.EdgeType, e.TargetFactKey, e.Confidence)
			}
		}
		msg += checkpointReadLabel(f, conversationID)
		msg += "\n\n--- body ---\n" + f.Body
		if warn := project.SparseBodyWarningIfNeeded(f.Category, f.FactKey, f.Body); warn != "" {
			msg += warn
		}
		return textResult(msg, false), nil
	})

	listTool := mcp.Tool{
		Name:             builtin.ToolListProjectFacts,
		Description:      "List current project shared facts and current session continuation records (paginated); include_history=true can explicitly view this project history continuation.",
		ShortDescription: "List project facts",
		InputSchema: map[string]interface{}{
			"type": "object",
			"properties": map[string]interface{}{
				"source_conversation_id": map[string]interface{}{"type": "string", "description": "Optional: filter by source conversation; continuation records from other conversations still require include_history=true"},
				"include_history":        map[string]interface{}{"type": "boolean", "description": "Explicitly query auto-continuation records from other conversations in this project; defaults to false — historical records are not current task instructions"},
				"category":               map[string]interface{}{"type": "string"},
				"confidence":             map[string]interface{}{"type": "string"},
				"limit":                  map[string]interface{}{"type": "integer"},
				"offset":                 map[string]interface{}{"type": "integer"},
			},
		},
	}
	mcpServer.RegisterTool(listTool, func(ctx context.Context, args map[string]interface{}) (*mcp.ToolResult, error) {
		projectID, err := projectIDFromConversation(db, ctx)
		if err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		limit := intArg(args, "limit", 50)
		offset := intArg(args, "offset", 0)
		filter := database.ProjectFactListFilter{
			Category:                   strArg(args, "category"),
			Confidence:                 strArg(args, "confidence"),
			RestrictContextCheckpoints: !boolArg(args, "include_history"),
			ContextConversationID:      mcpAuthorizationConversationID(ctx),
			SourceConversationID:       strArg(args, "source_conversation_id"),
		}
		list, err := db.ListProjectFacts(projectID, filter, limit, offset)
		if err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		var b strings.Builder
		b.WriteString(fmt.Sprintf("%d total (limit=%d offset=%d):\n", len(list), limit, offset))
		for _, f := range list {
			b.WriteString(fmt.Sprintf("- [%s] %s — %s (%s)\n", f.FactKey, f.Category, f.Summary, f.Confidence))
			b.WriteString(checkpointReadLabel(f, mcpAuthorizationConversationID(ctx)))
		}
		return textResult(b.String(), false), nil
	})

	searchTool := mcp.Tool{
		Name:             builtin.ToolSearchProjectFacts,
		Description:      "Search current project shared facts and current session continuation (summary/body/fact_key); other session continuations require include_history=true.",
		ShortDescription: "Search project facts",
		InputSchema: map[string]interface{}{
			"type": "object",
			"properties": map[string]interface{}{
				"source_conversation_id": map[string]interface{}{"type": "string", "description": "Optional: filter by source conversation; continuation records from other conversations still require include_history=true"},
				"include_history":        map[string]interface{}{"type": "boolean", "description": "Explicitly query auto-continuation records from other conversations in this project; defaults to false — historical records are not current task instructions"},
				"query":                  map[string]interface{}{"type": "string"},
				"limit":                  map[string]interface{}{"type": "integer"},
				"offset":                 map[string]interface{}{"type": "integer"},
			},
			"required": []string{"query"},
		},
	}
	mcpServer.RegisterTool(searchTool, func(ctx context.Context, args map[string]interface{}) (*mcp.ToolResult, error) {
		projectID, err := projectIDFromConversation(db, ctx)
		if err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		q := strings.TrimSpace(strArg(args, "query"))
		if q == "" {
			return textResult("Error: query is required", true), nil
		}
		list, err := db.ListProjectFacts(projectID, database.ProjectFactListFilter{Search: q, RestrictContextCheckpoints: !boolArg(args, "include_history"), ContextConversationID: mcpAuthorizationConversationID(ctx), SourceConversationID: strArg(args, "source_conversation_id")}, intArg(args, "limit", 30), intArg(args, "offset", 0))
		if err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		var b strings.Builder
		b.WriteString(fmt.Sprintf("Search \"%s\" found %d results:\n", q, len(list)))
		for _, f := range list {
			b.WriteString(fmt.Sprintf("- [%s] %s — %s\n", f.FactKey, f.Category, f.Summary))
			b.WriteString(checkpointReadLabel(f, mcpAuthorizationConversationID(ctx)))
		}
		return textResult(b.String(), false), nil
	})

	deprecateTool := mcp.Tool{
		Name:             builtin.ToolDeprecateProjectFact,
		Description:      "Mark a fact as deprecated, excluding it from blackboard index.",
		ShortDescription: "Deprecate project fact",
		InputSchema: map[string]interface{}{
			"type": "object",
			"properties": map[string]interface{}{
				"fact_key": map[string]interface{}{"type": "string"},
			},
			"required": []string{"fact_key"},
		},
	}
	mcpServer.RegisterTool(deprecateTool, func(ctx context.Context, args map[string]interface{}) (*mcp.ToolResult, error) {
		projectID, err := projectIDFromConversation(db, ctx)
		if err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		key := strings.TrimSpace(strArg(args, "fact_key"))
		if database.IsContextCheckpointKey(key) {
			f, err := db.GetProjectFactByKey(projectID, key)
			if err != nil || !database.ContextCheckpointVisible(f, mcpAuthorizationConversationID(ctx), false) {
				return textResult("Error: cannot modify auto-continuation records of other conversations", true), nil
			}
		}
		if err := db.DeprecateProjectFact(projectID, key); err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		return textResult("Fact marked as deprecated: "+key, false), nil
	})

	restoreTool := mcp.Tool{
		Name:             builtin.ToolRestoreProjectFact,
		Description:      "Restore a deprecated (deprecated) fact to tentative or confirmed, re-engaging it in blackboard index.",
		ShortDescription: "Restore deprecated project fact",
		InputSchema: map[string]interface{}{
			"type": "object",
			"properties": map[string]interface{}{
				"fact_key": map[string]interface{}{"type": "string"},
				"confidence": map[string]interface{}{
					"type":        "string",
					"description": "Confidence after restore: tentative (default) or confirmed",
					"enum":        []string{"tentative", "confirmed"},
				},
			},
			"required": []string{"fact_key"},
		},
	}
	mcpServer.RegisterTool(restoreTool, func(ctx context.Context, args map[string]interface{}) (*mcp.ToolResult, error) {
		projectID, err := projectIDFromConversation(db, ctx)
		if err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		key := strings.TrimSpace(strArg(args, "fact_key"))
		if database.IsContextCheckpointKey(key) {
			f, err := db.GetProjectFactByKey(projectID, key)
			if err != nil || !database.ContextCheckpointVisible(f, mcpAuthorizationConversationID(ctx), false) {
				return textResult("Error: cannot modify auto-continuation records of other conversations", true), nil
			}
		}
		if key == "" {
			return textResult("Error: fact_key is required", true), nil
		}
		conf := strArg(args, "confidence")
		if err := db.RestoreProjectFact(projectID, key, conf); err != nil {
			return textResult("Error: "+err.Error(), true), nil
		}
		if conf == "" {
			conf = "tentative"
		}
		return textResult(fmt.Sprintf("Fact restored to %s: %s", conf, key), false), nil
	})

	credTool := mcp.Tool{
		Name: builtin.ToolProjectCredentials,
		Description: "查询或提取当前绑定项目的加密测试凭据（受有效期、撤销状态、用途限制和目标范围强校验）。" +
			"action=list 仅返回脱敏摘要与状态；action=reveal 时传 credential_id（及匹配的 target_url / purpose）获取解密后的凭据。严禁将明文凭据写入摘要或报告。",
		ShortDescription: "列出或按范围提取项目加密测试凭据",
		Annotations:      map[string]bool{"readOnlyHint": true},
		InputSchema: map[string]interface{}{
			"type": "object",
			"properties": map[string]interface{}{
				"action":        map[string]interface{}{"type": "string", "enum": []string{"list", "reveal"}, "description": "list 返回脱敏摘要；reveal 按范围/用途/有效期校验后返回明文凭据"},
				"credential_id": map[string]interface{}{"type": "string", "description": "action=reveal 时必填的凭据 ID"},
				"target_url":    map[string]interface{}{"type": "string", "description": "即将使用该凭据的目标 URL 或主机，用于核对凭据 target_scope"},
				"purpose":       map[string]interface{}{"type": "string", "description": "使用用途（如 http_auth / idor_compare / login），当凭据配置了 allowed_purposes 时必填"},
			},
			"required": []string{"action"},
		},
	}
	mcpServer.RegisterTool(credTool, func(ctx context.Context, args map[string]interface{}) (*mcp.ToolResult, error) {
		projectID, err := projectIDFromConversation(db, ctx)
		if err != nil {
			return textResult("错误: "+err.Error(), true), nil
		}
		action := strings.ToLower(strings.TrimSpace(strArg(args, "action")))
		switch action {
		case "list", "":
			items, err := db.ListProjectCredentials(projectID)
			if err != nil {
				return textResult("错误: "+err.Error(), true), nil
			}
			b, _ := json.Marshal(map[string]any{"credentials": items})
			return textResult(string(b), false), nil
		case "reveal":
			credID := strings.TrimSpace(strArg(args, "credential_id"))
			if credID == "" {
				return textResult("错误: reveal 需要提供 credential_id", true), nil
			}
			rev, err := db.RevealProjectCredential(projectID, credID, strArg(args, "target_url"), strArg(args, "purpose"))
			if err != nil {
				return textResult("错误: "+err.Error(), true), nil
			}
			b, _ := json.Marshal(rev)
			return textResult(string(b), false), nil
		default:
			return textResult("错误: action 仅支持 list 或 reveal", true), nil
		}
	})

	if logger != nil {
		logger.Debug("Project fact board MCP tools registered")
	}
}

func stringListArg(raw interface{}) []string {
	items, ok := raw.([]interface{})
	if !ok {
		return nil
	}
	out := make([]string, 0, len(items))
	for _, item := range items {
		if text, ok := item.(string); ok {
			out = append(out, text)
		}
	}
	return out
}

func strArg(args map[string]interface{}, key string) string {
	if v, ok := args[key].(string); ok {
		return v
	}
	return ""
}

func boolArg(args map[string]interface{}, key string) bool {
	if v, ok := args[key].(bool); ok {
		return v
	}
	return false
}

func intArg(args map[string]interface{}, key string, def int) int {
	switch v := args[key].(type) {
	case float64:
		return int(v)
	case int:
		return v
	case int64:
		return int(v)
	default:
		return def
	}
}

// History is a read opt-in, not promotion to a confirmed fact or new authorization.
func checkpointReadLabel(f *database.ProjectFact, conversationID string) string {
	if !database.IsContextCheckpointKey(f.FactKey) {
		return ""
	}
	label := "Current conversation working record"
	if strings.TrimSpace(conversationID) == "" || f.SourceConversationID != conversationID {
		label = "Historical reference, not the current task; verify current authorization, targets, and credential validity"
	}
	source := f.SourceConversationID
	if source == "" {
		source = "unknown source"
	}
	return fmt.Sprintf("\n[Continuation record: %s; source conversation=%s; updated at=%s]\n", label, source, f.UpdatedAt.Format("2006-01-02T15:04:05Z07:00"))
}

func scopedProjectMemoryEdges(db *database.DB, projectID, conversationID string, includeHistory bool, edges []*database.ProjectFactEdge) []*database.ProjectFactEdge {
	if includeHistory {
		return edges
	}
	var visible []*database.ProjectFactEdge
	allowed := make(map[string]bool)
	for _, e := range edges {
		keep := true
		for _, key := range []string{e.SourceFactKey, e.TargetFactKey} {
			if !database.IsContextCheckpointKey(key) {
				continue
			}
			ok, seen := allowed[key]
			if !seen {
				f, err := db.GetProjectFactByKey(projectID, key)
				ok = err == nil && database.ContextCheckpointVisible(f, conversationID, false)
				allowed[key] = ok
			}
			if !ok {
				keep = false
				break
			}
		}
		if keep {
			visible = append(visible, e)
		}
	}
	return visible
}
