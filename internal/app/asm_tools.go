package app

import (
	"context"
	"fmt"
	"strings"

	"cyberstrike-ai/internal/asm"
	"cyberstrike-ai/internal/authctx"
	"cyberstrike-ai/internal/database"
	"cyberstrike-ai/internal/mcp"
	"cyberstrike-ai/internal/mcp/builtin"

	"go.uber.org/zap"
)

const asmAgentContinuationMCPGuidance = "Every ASM resource has an Agent linkage policy configured by the user on the ASM Scan page; the agent_continuation returned by asm_list_resources reflects the currently effective setting. After an Agent/MCP dispatches a task, the system tracks the scan in the background and resumes the originating conversation per that policy once results and screenshots are localized. If the user actively stops the originating conversation, the system permanently cancels ASM linkages not yet triggered for that conversation; do not restart the Agent. After a task is created successfully, do not call sleep to wait, and do not poll task status in a loop; only perform a single bounded status query when the user explicitly asks for immediate progress."

func registerASMTools(server *mcp.Server, service *asm.Service, db *database.DB, logger *zap.Logger) {
	if server == nil || service == nil {
		return
	}

	register := func(tool mcp.Tool, run func(context.Context, map[string]interface{}) (interface{}, error)) {
		server.RegisterTool(tool, func(ctx context.Context, args map[string]interface{}) (*mcp.ToolResult, error) {
			value, err := run(ctx, args)
			if err != nil {
				if logger != nil {
					logger.Warn("ASM MCP tool call failed", zap.String("tool", tool.Name), zap.Error(err))
				}
				return textResult("Error: "+err.Error(), true), nil
			}
			return textResult(asm.MarshalResult(value), false), nil
		})
	}

	register(mcp.Tool{
		Name: builtin.ToolASMListResources, ShortDescription: "List available ASM connections and Agent linkage settings",
		Description: "List currently enabled ASM resources with sanitized credentials, including their type, connection status, capabilities, and Agent linkage settings. Call this tool before dispatching ASM tasks to select a resource_id." + asmAgentContinuationMCPGuidance,
		InputSchema: map[string]interface{}{"type": "object", "properties": map[string]interface{}{}},
	}, func(_ context.Context, _ map[string]interface{}) (interface{}, error) {
		return service.ListResources(true)
	})

	resourceSchema := func(extra map[string]interface{}, required ...string) map[string]interface{} {
		properties := map[string]interface{}{"resource_id": map[string]interface{}{"type": "string", "description": "ASM resource ID as returned by asm_list_resources"}}
		for key, value := range extra {
			properties[key] = value
		}
		allRequired := append([]string{"resource_id"}, required...)
		return map[string]interface{}{"type": "object", "properties": properties, "required": allRequired}
	}

	register(mcp.Tool{
		Name: builtin.ToolASMTestConnection, ShortDescription: "Test ASM connection",
		Description: "Verify that the address and credentials of the specified ASM are usable and update the resource connection status. Does not create scan tasks.",
		InputSchema: resourceSchema(nil),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		return service.TestConnection(ctx, asmStringArg(args, "resource_id"))
	})

	register(mcp.Tool{
		Name: builtin.ToolASMGetTaskProfile, ShortDescription: "Read ASM task creation profile",
		Description: "Read the fixed version, task modes, available fields, enums, defaults, dependencies, and dynamic option categories of the specified ASM. Call this tool before creating a task to avoid passing invalid fields to the wrong platform.",
		InputSchema: resourceSchema(nil),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		return service.GetTaskProfile(ctx, asmStringArg(args, "resource_id"))
	})

	register(mcp.Tool{
		Name: builtin.ToolASMListTaskOptions, ShortDescription: "Query ASM dynamic task options",
		Description: "Query platform-live policies, engines, dictionaries, port dictionaries, nodes, templates, plugins, POCs, or brute-force plugins by category; ARL uses pocs and brute_plugins to distinguish the two plugin types. kind=template_presets returns CyberStrikeAI built-in presets for quick discovery, information collection, vulnerability sweeping, and full scans; each provider_config is the exact configuration for the current resource platform, and mcp_usage gives creation and dispatch parameters — the Agent should compare before choosing a preset_id. kind may also be all to batch-query one page of every list-type category under the current pagination; ARL policy_detail and ScopeSentry template_detail require an id to query upstream template settings separately. The capability_summary returned by the ScopeSentry detail is the authoritative port/capability basis, and verification_token must be passed to asm_create_task. Never infer full-featured or all-ports from the template name alone.",
		InputSchema: resourceSchema(map[string]interface{}{
			"kind":      map[string]interface{}{"type": "string", "description": "Dynamic option category; all queries one page per list-type category using page/page_size"},
			"query":     map[string]interface{}{"type": "string", "description": "Filter by name or keyword"},
			"id":        map[string]interface{}{"type": "string", "description": "Upstream ID used when querying details"},
			"page":      map[string]interface{}{"type": "integer", "minimum": 1},
			"page_size": map[string]interface{}{"type": "integer", "minimum": 1, "maximum": 100},
		}, "kind"),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		return service.ListTaskOptions(ctx, asmStringArg(args, "resource_id"), asm.TaskOptionFilter{
			Kind: asmStringArg(args, "kind"), Query: asmStringArg(args, "query"), ID: asmStringArg(args, "id"),
			Page: asmIntArg(args, "page"), PageSize: asmIntArg(args, "page_size"),
		})
	})

	register(mcp.Tool{
		Name: builtin.ToolASMCreateTemplate, ShortDescription: "Create ASM scan template or policy",
		Description: "Create a scan policy on the ARL upstream, or a scan template on the ScopeSentry upstream. Before custom creation you must call asm_get_task_profile and strictly use the template_create_options returned by the current provider; ARL must not use ScopeSentry's ports, concurrency, enabled_capabilities, or poc_ids — use port_scan_type/port_custom, port_parallelism, native capability toggles, and poc_selection/brute_selection instead. Prefer calling asm_list_task_options(kind=template_presets) first to get the four built-in preset tiers and pass only preset_id; built-in presets are fixed, auditable, and repeatedly calibratable, and overriding options at the same time is not allowed. ARL vulnerability sweeping selects all installed POCs in real time; a full scan also selects all installed brute-force plugins, and repeated calls repair configuration drift of same-named legacy policies. ScopeSentry custom templates only use available_template_capabilities; plugins installed but not enabled on the base template are auto-enabled, and arbitrary plugin command lines are still not accepted. If the upstream rejects a field, re-read the profile and correct the field; silently degrading by removing user-requested options is forbidden. On success a template_id is returned uniformly; ARL returns effective_policy and template_verified, ScopeSentry returns capability_summary and verification_token. XingRin has no native template creation yet.",
		InputSchema: resourceSchema(map[string]interface{}{
			"preset_id": map[string]interface{}{
				"type": "string", "enum": []string{"quick_discovery", "information_collection", "vulnerability_assessment", "full_scan"},
				"description": "Built-in scan preset; name may be omitted, and options/base_template_id must not be passed together with it",
			},
			"name":             map[string]interface{}{"type": "string", "minLength": 1, "maxLength": 150, "description": "Required for custom ARL policies or ScopeSentry templates; must be omitted when using preset_id"},
			"base_template_id": map[string]interface{}{"type": "string", "description": "ScopeSentry only: base template ID returned by templates; leave empty to clone default. ARL must not pass this"},
			"options": map[string]interface{}{
				"type": "object", "additionalProperties": false,
				"description": "Controlled union of platform-native template fields; strictly pass only fields the current ASM supports per asm_get_task_profile.template_create_options",
				"properties": map[string]interface{}{
					"enabled_capabilities": map[string]interface{}{
						"type": "array", "description": "ScopeSentry only: enable specific capabilities; ARL must use native boolean fields such as domain_brute, port_scan, service_detection, site_identify instead",
						"items": map[string]interface{}{"type": "string", "enum": []string{
							"subdomain_discovery", "subdomain_takeover", "port_scan", "service_fingerprint", "site_identify",
							"site_capture", "tls_probe", "url_scan", "web_crawler", "sensitive_scan", "directory_scan",
							"vulnerability_scan", "passive_scan", "asset_handle",
						}}, "uniqueItems": true,
					},
					"ports":        map[string]interface{}{"type": "string", "description": "ScopeSentry only: port expression, e.g. 1-65535. ARL must use port_scan_type=custom with port_custom"},
					"concurrency":  map[string]interface{}{"type": "integer", "minimum": 1, "maximum": 200, "description": "ScopeSentry only: port scan concurrency. ARL must use port_parallelism"},
					"site_capture": map[string]interface{}{"type": "boolean", "description": "ARL/ScopeSentry: whether to capture site screenshots"},
					"tls_probe":    map[string]interface{}{"type": "boolean", "description": "ScopeSentry only: whether to run TLS probing; the ARL equivalent is controlled by ssl_cert"},
					"poc_ids":      map[string]interface{}{"type": "array", "description": "ScopeSentry only: upstream POC IDs to select; ARL uses poc_selection=all to select all installed POCs", "maxItems": 500, "items": map[string]interface{}{"type": "string", "maxLength": 200}},

					"domain_brute":           map[string]interface{}{"type": "boolean", "description": "ARL only: enable subdomain brute force"},
					"domain_brute_type":      map[string]interface{}{"type": "string", "enum": []string{"test", "big"}, "description": "ARL only: subdomain wordlist tier"},
					"alt_dns":                map[string]interface{}{"type": "boolean", "description": "ARL only: intelligent DNS dictionary generation"},
					"arl_search":             map[string]interface{}{"type": "boolean", "description": "ARL only: ARL history query"},
					"dns_query_plugin":       map[string]interface{}{"type": "boolean", "description": "ARL only: domain query plugin"},
					"port_scan":              map[string]interface{}{"type": "boolean", "description": "ARL only: enable port scanning"},
					"port_scan_type":         map[string]interface{}{"type": "string", "enum": []string{"test", "top100", "top1000", "all", "custom"}, "description": "ARL only: port range tier; use custom with port_custom when specifying ports"},
					"port_custom":            map[string]interface{}{"type": "string", "maxLength": 500, "description": "ARL only: custom port expression; only digits, commas, hyphens, and whitespace allowed"},
					"exclude_ports":          map[string]interface{}{"type": "string", "maxLength": 500, "description": "ARL only: excluded port expression"},
					"host_timeout_type":      map[string]interface{}{"type": "string", "enum": []string{"default", "custom"}, "description": "ARL only: host timeout mode"},
					"host_timeout":           map[string]interface{}{"type": "integer", "minimum": 60, "maximum": 7200, "description": "ARL only: host timeout seconds"},
					"port_parallelism":       map[string]interface{}{"type": "integer", "minimum": 1, "maximum": 512, "description": "ARL only: port scan concurrency"},
					"port_min_rate":          map[string]interface{}{"type": "integer", "minimum": 1, "maximum": 10000, "description": "ARL only: port scan minimum packet rate"},
					"service_detection":      map[string]interface{}{"type": "boolean", "description": "ARL only: service detection"},
					"os_detection":           map[string]interface{}{"type": "boolean", "description": "ARL only: OS detection"},
					"ssl_cert":               map[string]interface{}{"type": "boolean", "description": "ARL only: SSL certificate collection"},
					"skip_scan_cdn_ip":       map[string]interface{}{"type": "boolean", "description": "ARL only: skip CDN IPs"},
					"site_identify":          map[string]interface{}{"type": "boolean", "description": "ARL only: site identification"},
					"search_engines":         map[string]interface{}{"type": "boolean", "description": "ARL only: search engine queries"},
					"site_spider":            map[string]interface{}{"type": "boolean", "description": "ARL only: site spider"},
					"nuclei_scan":            map[string]interface{}{"type": "boolean", "description": "ARL only: nuclei invocation"},
					"web_info_hunter":        map[string]interface{}{"type": "boolean", "description": "ARL only: WIH invocation"},
					"file_leak":              map[string]interface{}{"type": "boolean", "description": "ARL only: file leak detection"},
					"npoc_service_detection": map[string]interface{}{"type": "boolean", "description": "ARL only: NPoC service probing"},
					"scope_id":               map[string]interface{}{"type": "string", "description": "ARL only: associated asset scope ID"},
					"poc_selection":          map[string]interface{}{"type": "string", "enum": []string{"none", "all"}, "description": "ARL only: whether to select all installed POCs"},
					"brute_selection":        map[string]interface{}{"type": "string", "enum": []string{"none", "all"}, "description": "ARL only: whether to select all installed brute-force plugins"},
				},
			},
		}),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		options, _ := args["options"].(map[string]interface{})
		return service.CreateTemplate(ctx, asmStringArg(args, "resource_id"), asm.TemplateRequest{
			Name: asmStringArg(args, "name"), PresetID: asmStringArg(args, "preset_id"), BaseTemplateID: asmStringArg(args, "base_template_id"), Options: options,
		})
	})

	optionProperties := map[string]interface{}{}
	for _, name := range []string{"domain_brute", "port_scan", "service_detection", "service_brute", "os_detection", "site_identify", "site_capture", "file_leak", "search_engines", "site_spider", "arl_search", "alt_dns", "ssl_cert", "dns_query_plugin", "skip_scan_cdn_ip", "nuclei_scan", "findvhost", "web_info_hunter"} {
		optionProperties[name] = map[string]interface{}{"type": "boolean"}
	}
	for _, name := range []string{
		"subdomain_discovery", "subdomain_bruteforce", "subdomain_permutation", "subdomain_resolve", "port_scan_passive",
		"directory_scan", "url_fetch", "dalfox_scan", "all_nodes", "scheduled", "tls_probe",
	} {
		optionProperties[name] = map[string]interface{}{"type": "boolean"}
	}
	optionProperties["task_mode"] = map[string]interface{}{"type": "string", "enum": []string{"direct", "policy"}, "description": "ARL dispatch mode: direct=custom scan, policy=use an existing ARL policy template"}
	optionProperties["policy_id"] = map[string]interface{}{"type": "string", "description": "Required for ARL policy mode; policy template ID returned by asm_list_task_options(kind=policies)"}
	optionProperties["task_tag"] = map[string]interface{}{
		"type": "string", "enum": []string{"task", "risk_cruising"},
		"description": "Only available in ARL policy mode; must not be passed in direct mode",
	}
	optionProperties["result_set_id"] = map[string]interface{}{
		"type": "string", "description": "Only available in ARL policy risk cruising; must not be passed in direct mode",
	}
	optionProperties["domain_brute_type"] = map[string]interface{}{"type": "string", "enum": []string{"test", "big"}}
	optionProperties["port_scan_type"] = map[string]interface{}{"type": "string", "enum": []string{"test", "top100", "top1000", "all"}}
	optionProperties["engine_ids"] = map[string]interface{}{"type": "array", "items": map[string]interface{}{"type": "integer"}, "maxItems": 20}
	for _, name := range []string{"subdomain_wordlist", "directory_wordlist", "nuclei_severity", "nuclei_tags", "template_id", "ignore", "duplicates", "target_source", "cycle_type", "source_search"} {
		optionProperties[name] = map[string]interface{}{"type": "string"}
	}
	optionProperties["duplicates"] = map[string]interface{}{"type": "string", "enum": []string{"None", "subdomain"}}
	optionProperties["target_source"] = map[string]interface{}{"type": "string", "enum": []string{"general", "project", "asset", "RootDomain", "subdomain"}}
	optionProperties["cycle_type"] = map[string]interface{}{"type": "string", "enum": []string{"daily", "ndays", "nhours", "weekly", "monthly"}}
	for _, name := range []string{"fingerprint_libraries", "screenshot_sources", "nuclei_template_repos", "node_names", "project_ids"} {
		optionProperties[name] = map[string]interface{}{"type": "array", "items": map[string]interface{}{"type": "string"}}
	}
	optionProperties["template_verification_token"] = map[string]interface{}{"type": "string", "description": "verification_token returned by ScopeSentry template_detail; required when using template_id"}
	optionProperties["required_port_scope"] = map[string]interface{}{"type": "string", "enum": []string{"all", "top1000", "top100", "custom"}, "description": "ScopeSentry template port-scope assertion; pass all when the user requests all ports"}
	optionProperties["required_capabilities"] = map[string]interface{}{
		"type": "array", "description": "Capabilities explicitly requested by the user for ScopeSentry; should come from asm_get_task_profile.available_template_capabilities and each is verified against upstream template details before creation",
		"items": map[string]interface{}{"type": "string", "enum": []string{
			"subdomain_discovery", "subdomain_takeover", "port_scan", "service_fingerprint", "site_identify",
			"site_capture", "tls_probe", "url_scan", "web_crawler", "sensitive_scan", "directory_scan",
			"vulnerability_scan", "passive_scan", "asset_handle",
		}},
	}
	optionProperties["ports"] = map[string]interface{}{"type": "string", "description": "Comma-separated ports or port ranges, used where the adapter supports it"}
	for _, name := range []string{"top_ports", "directory_concurrency", "request_timeout", "crawl_depth", "hour", "minute", "day", "week"} {
		optionProperties[name] = map[string]interface{}{"type": "integer"}
	}
	optionProperties["hour"] = map[string]interface{}{"type": "integer", "minimum": 0, "maximum": 23}
	optionProperties["minute"] = map[string]interface{}{"type": "integer", "minimum": 0, "maximum": 59}
	optionProperties["day"] = map[string]interface{}{"type": "integer", "minimum": 1, "maximum": 31}
	optionProperties["week"] = map[string]interface{}{"type": "integer", "minimum": 0, "maximum": 6}
	optionProperties["source_limit"] = map[string]interface{}{"type": "integer", "minimum": 1, "maximum": 100000}
	optionProperties["source_filter"] = map[string]interface{}{"type": "object", "additionalProperties": map[string]interface{}{"type": "array"}}
	optionProperties["rate_limit"] = map[string]interface{}{"type": "integer", "minimum": 1, "maximum": 1000}
	optionProperties["concurrency"] = map[string]interface{}{"type": "integer", "minimum": 1, "maximum": 200}

	register(mcp.Tool{
		Name: builtin.ToolASMCreateTask, ShortDescription: "Dispatch a scan task to an ASM; the system waits in the background per the resource linkage policy — sleep and status polling loops are forbidden",
		Description: "Create an asset discovery task on the specified ASM. Call only when the user has explicitly authorized the target and requested a scan; if the current conversation is bound to a project, the target must satisfy the project test scope and exclusion boundaries. Call asm_get_task_profile first, then query the live options you need." + asmAgentContinuationMCPGuidance + "The agent_continuation in a successful response explains whether this task was bound, the current policy, and how to wait afterwards. ARL supports task_mode=direct for direct custom scans, or task_mode=policy with a policy_id fetched live from policies to use a policy template; configurations of the two modes must not be mixed. XingRin multi-target returns multiple remote subtasks — the history_records, local_task_ids, and remote_task_ids in a successful response are the complete persisted inventory, and local_task_id is kept only as a legacy compatibility field. For ScopeSentry with template_id, you must first query template_detail separately and pass back template_verification_token; pass required_port_scope=all when the user requests all ports, and list requested features item by item in required_capabilities. MCP validates before upstream creation; the effective_template in a successful response is the final configuration authority — never claim full-featured based on the task or template name alone.",
		InputSchema: resourceSchema(map[string]interface{}{
			"name":    map[string]interface{}{"type": "string", "description": "Task name"},
			"target":  map[string]interface{}{"type": "string", "description": "Authorized domains, IPs, or CIDRs; pass multiple targets in the space/newline format the ASM supports"},
			"options": map[string]interface{}{"type": "object", "properties": optionProperties, "additionalProperties": false},
		}, "target"),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		target := asmStringArg(args, "target")
		projectID := ""
		if db != nil {
			boundProjectID, scoped, scopeErr := agentAssetProjectScope(db, ctx)
			if scopeErr != nil {
				return nil, scopeErr
			}
			if scoped {
				projectID = boundProjectID
				if err := asm.ValidateProjectTargetScope(db, projectID, target); err != nil {
					return nil, err
				}
			}
		}
		options, _ := args["options"].(map[string]interface{})
		conversationID, ownerUserID := mcp.MCPConversationIDFromContext(ctx), ""
		if principal, ok := authctx.PrincipalFromContext(ctx); ok {
			ownerUserID = principal.UserID
		}
		return service.CreateTask(ctx, asmStringArg(args, "resource_id"), asm.TaskRequest{
			Name: asmStringArg(args, "name"), Target: target, Options: options,
			ProjectID: projectID, ConversationID: conversationID, OwnerUserID: ownerUserID,
		})
	})

	register(mcp.Tool{
		Name: builtin.ToolASMListTasks, ShortDescription: "List ASM tasks with pagination",
		Description: "Page through scan tasks on the specified ASM, filterable by task ID, name, target, and status. Use for user-initiated queries or locating results after a conversation is resumed; do not poll this tool in a loop right after task creation, and do not wait with sleep.",
		InputSchema: resourceSchema(map[string]interface{}{
			"task_id": map[string]interface{}{"type": "string"}, "name": map[string]interface{}{"type": "string"},
			"target": map[string]interface{}{"type": "string"}, "status": map[string]interface{}{"type": "string"},
			"page": map[string]interface{}{"type": "integer", "minimum": 1}, "page_size": map[string]interface{}{"type": "integer", "minimum": 1, "maximum": 100},
		}),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		return service.ListTasks(ctx, asmStringArg(args, "resource_id"), asm.TaskFilter{
			TaskID: asmStringArg(args, "task_id"), Name: asmStringArg(args, "name"), Target: asmStringArg(args, "target"), Status: asmStringArg(args, "status"),
			Page: asmIntArg(args, "page"), PageSize: asmIntArg(args, "page_size"),
		})
	})

	register(mcp.Tool{
		Name: builtin.ToolASMGetTask, ShortDescription: "Read ASM task details",
		Description: "Read scan status, statistics, and task options by CyberStrikeAI local task ID (asmtask_...) or provider remote task ID. Use for immediate progress queries explicitly requested by the user; do not call in a loop or wait with sleep right after creation — the background linkage resumes the originating conversation once results are localized.",
		InputSchema: resourceSchema(map[string]interface{}{"task_id": map[string]interface{}{"type": "string"}}, "task_id"),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		return service.GetTask(ctx, asmStringArg(args, "resource_id"), asmStringArg(args, "task_id"))
	})

	register(mcp.Tool{
		Name: builtin.ToolASMListAssets, ShortDescription: "List ASM discovery results with pagination",
		Description: "Page through ASM discovery results in the CyberStrikeAI local database by result type; task_id may be a local task ID (asmtask_...) or provider remote task ID. Full sync from upstream happens automatically after task completion; if a requested type is missing locally, the first call syncs that type first. task_id is required; call asm_get_task_profile first to read the provider-specific result_types.",
		InputSchema: resourceSchema(map[string]interface{}{
			"task_id":    map[string]interface{}{"type": "string"},
			"asset_type": map[string]interface{}{"type": "string", "enum": []string{"site", "domain", "ip", "cert", "service", "fileleak", "url", "vulnerability", "npoc_service", "cip", "nuclei_result", "stat_finger", "wih", "directory", "screenshot", "crawler", "sensitive", "takeover"}, "description": "Must use an ID supported by the current platform per asm_get_task_profile.result_types"},
			"query":      map[string]interface{}{"type": "string"},
			"page":       map[string]interface{}{"type": "integer", "minimum": 1}, "page_size": map[string]interface{}{"type": "integer", "minimum": 1, "maximum": 100},
		}, "task_id"),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		resourceID, taskID := asmStringArg(args, "resource_id"), asmStringArg(args, "task_id")
		result, err := service.ListAssets(ctx, resourceID, asm.AssetFilter{
			TaskID: taskID, Type: asmStringArg(args, "asset_type"), Query: asmStringArg(args, "query"),
			Page: asmIntArg(args, "page"), PageSize: asmIntArg(args, "page_size"),
		})
		if err != nil {
			return nil, err
		}
		view, ok := result.(asm.TaskResultsView)
		if !ok {
			return result, nil
		}
		conversationID := mcp.MCPConversationIDFromContext(ctx)
		consumption, consumeErr := service.MarkAgentTaskResultConsumed(conversationID, resourceID, taskID, builtin.ToolASMListAssets, view)
		if consumeErr != nil {
			if logger != nil {
				logger.Warn("Failed to record agent-initiated ASM result read", zap.String("conversation_id", conversationID), zap.String("task_id", taskID), zap.Error(consumeErr))
			}
		} else if consumption.Consumed {
			view.AgentContinuation = &consumption
		}
		return view, nil
	})

	register(mcp.Tool{
		Name: builtin.ToolASMStopTask, ShortDescription: "Stop ASM scan task",
		Description: "Stop the specified ASM scan task. This changes the remote task state; call only when the user explicitly requests stopping.",
		InputSchema: resourceSchema(map[string]interface{}{"task_id": map[string]interface{}{"type": "string"}}, "task_id"),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		return service.StopTask(ctx, asmStringArg(args, "resource_id"), asmStringArg(args, "task_id"))
	})

	register(mcp.Tool{
		Name: builtin.ToolASMManageTask, ShortDescription: "Manage ASM task; restart/resume waits in the background — sleep and polling loops are forbidden",
		Description: "Perform platform-supported restart, resume, delete, or result sync actions. restart/resume binds the current MCP conversation per the resource-level Agent linkage policy and the system waits in the background for result localization; do not call sleep or poll in a loop after success. sync_results pulls all supported result types in full from upstream and replaces the CyberStrikeAI local snapshot; other actions change the remote task state.",
		InputSchema: resourceSchema(map[string]interface{}{
			"action":  map[string]interface{}{"type": "string", "enum": []string{"restart", "resume", "delete", "sync_results"}},
			"task_id": map[string]interface{}{"type": "string"},
			"options": map[string]interface{}{
				"type": "object",
				"properties": map[string]interface{}{
					"delete_results": map[string]interface{}{"type": "boolean"},
					"scope_id":       map[string]interface{}{"type": "string"},
				},
				"additionalProperties": false,
			},
		}, "action", "task_id"),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		options, _ := args["options"].(map[string]interface{})
		conversationID, ownerUserID := mcp.MCPConversationIDFromContext(ctx), ""
		if principal, ok := authctx.PrincipalFromContext(ctx); ok {
			ownerUserID = principal.UserID
		}
		return service.ManageTask(ctx, asmStringArg(args, "resource_id"), asm.TaskManageRequest{
			Action: asmStringArg(args, "action"), TaskID: asmStringArg(args, "task_id"), Options: options,
			ConversationID: conversationID, OwnerUserID: ownerUserID,
		})
	})

	register(mcp.Tool{
		Name: builtin.ToolASMImportAssets, ShortDescription: "Batch-import ASM discovered assets into the unified asset library",
		Description: "Deduplicate and import completed or localized ASM task results (site/service/ip/domain) into the unified Asset Library, optionally generating a project asset collection for direct use by deep assessments or batch tasks. If the current conversation is bound to a project, they are filed under it automatically.",
		InputSchema: resourceSchema(map[string]interface{}{
			"task_id":           map[string]interface{}{"type": "string", "description": "Local task ID (asmtask_...) or remote task ID"},
			"project_id":        map[string]interface{}{"type": "string", "description": "Optional: owning project ID; project-bound conversations adopt the current project automatically"},
			"collection_name":   map[string]interface{}{"type": "string", "description": "Optional: name of the asset collection to also create in the project"},
			"create_collection": map[string]interface{}{"type": "boolean", "description": "Whether to automatically create the asset collection in the target project"},
			"asset_types": map[string]interface{}{
				"type": "array", "items": map[string]interface{}{"type": "string", "enum": []string{"site", "service", "ip", "domain", "npoc_service"}},
			},
		}, "task_id"),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		projectID := asmStringArg(args, "project_id")
		if db != nil {
			boundProjectID, scoped, err := agentAssetProjectScope(db, ctx)
			if err != nil {
				return nil, err
			}
			if scoped {
				if projectID != "" && projectID != boundProjectID {
					return nil, fmt.Errorf("Asset target project differs from the project bound to the current conversation")
				}
				projectID = boundProjectID
			}
		}
		owner, allowGlobal := "", false
		if principal, ok := authctx.PrincipalFromContext(ctx); ok {
			owner = principal.UserID
			allowGlobal = principal.ScopeFor("asset:write") == database.RBACScopeAll
		}
		createCol, _ := args["create_collection"].(bool)
		return service.ImportTaskAssets(ctx, asm.ImportTaskAssetsRequest{
			ResourceID:       asmStringArg(args, "resource_id"),
			TaskID:           asmStringArg(args, "task_id"),
			ProjectID:        projectID,
			CollectionName:   asmStringArg(args, "collection_name"),
			CreateCollection: createCol,
			AssetTypes:       asmStringSliceArg(args, "asset_types"),
			OwnerUserID:      owner,
			AllowGlobal:      allowGlobal,
		})
	})

	register(mcp.Tool{
		Name: builtin.ToolASMImportVulnerabilities, ShortDescription: "Deduplicate ASM-detected vulnerabilities into vulnerability management",
		Description: "Deduplicate vulnerability/Nuclei/subdomain-takeover risk records localized from ASM tasks by fingerprint into Vulnerability Management for later one-click retesting or as project deep-assessment reference. If the current conversation is bound to a project, they are filed under it automatically.",
		InputSchema: resourceSchema(map[string]interface{}{
			"task_id":           map[string]interface{}{"type": "string", "description": "Local task ID (asmtask_...) or remote task ID"},
			"project_id":        map[string]interface{}{"type": "string", "description": "Optional: owning project ID; project-bound conversations adopt the current project automatically"},
			"min_severity":      map[string]interface{}{"type": "string", "enum": []string{"info", "low", "medium", "high", "critical"}},
			"include_exposures": map[string]interface{}{"type": "boolean", "description": "Whether to also import sensitive file leaks and sensitive information exposures (fileleak/sensitive)"},
			"result_types": map[string]interface{}{
				"type": "array", "items": map[string]interface{}{"type": "string", "enum": []string{"vulnerability", "nuclei_result", "takeover", "fileleak", "sensitive"}},
			},
		}, "task_id"),
	}, func(ctx context.Context, args map[string]interface{}) (interface{}, error) {
		projectID := asmStringArg(args, "project_id")
		if db != nil {
			boundProjectID, scoped, err := agentAssetProjectScope(db, ctx)
			if err != nil {
				return nil, err
			}
			if scoped {
				if projectID != "" && projectID != boundProjectID {
					return nil, fmt.Errorf("Vulnerability target project differs from the project bound to the current conversation")
				}
				projectID = boundProjectID
			}
		}
		owner := ""
		if principal, ok := authctx.PrincipalFromContext(ctx); ok {
			owner = principal.UserID
		}
		includeExp, _ := args["include_exposures"].(bool)
		return service.ImportTaskVulnerabilities(ctx, asm.ImportTaskVulnerabilitiesRequest{
			ResourceID:       asmStringArg(args, "resource_id"),
			TaskID:           asmStringArg(args, "task_id"),
			ProjectID:        projectID,
			ConversationID:   mcp.MCPConversationIDFromContext(ctx),
			ResultTypes:      asmStringSliceArg(args, "result_types"),
			MinSeverity:      asmStringArg(args, "min_severity"),
			IncludeExposures: includeExp,
			OwnerUserID:      owner,
		})
	})
}

func asmStringArg(args map[string]interface{}, key string) string {
	if args == nil {
		return ""
	}
	value, exists := args[key]
	if !exists || value == nil {
		return ""
	}
	return strings.TrimSpace(fmt.Sprint(value))
}

func asmStringSliceArg(args map[string]interface{}, key string) []string {
	if args == nil {
		return nil
	}
	raw, exists := args[key]
	if !exists || raw == nil {
		return nil
	}
	switch typed := raw.(type) {
	case []string:
		return typed
	case []interface{}:
		out := make([]string, 0, len(typed))
		for _, item := range typed {
			if s := strings.TrimSpace(fmt.Sprint(item)); s != "" {
				out = append(out, s)
			}
		}
		return out
	default:
		return nil
	}
}

func asmIntArg(args map[string]interface{}, key string) int {
	value, exists := args[key]
	if !exists {
		return 0
	}
	switch number := value.(type) {
	case int:
		return number
	case int64:
		return int(number)
	case float64:
		return int(number)
	default:
		var parsed int
		_, _ = fmt.Sscanf(fmt.Sprint(value), "%d", &parsed)
		return parsed
	}
}
