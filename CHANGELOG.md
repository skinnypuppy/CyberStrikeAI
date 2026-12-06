# Changelog

## Unreleased · Pi 1.8.0 runtime and MCP Go SDK v1.9.0 upgrade

- **Pi SDK upgraded to `1.8.0`**: Uses the existing Worker interface with no code changes required; adds automatic retries for Google `MALFORMED_RESPONSE`, Bedrock `Too many tokens`, and gateway `upstream SSE stream failed` errors, preserves OpenAI-compatible Claude thinking signatures, Gemini 3+ URL-safe signatures, Groq optional-parameter and DeepSeek prefix-cache fixes, same-tick concurrent `prompt()` queuing, in-memory `SKILL.md` skill residency, and codemode `tools`/`console` variable-name fixes. The Go-side Worker readiness check converges on the `agentruntime.PiSDKVersion` constant.
- **MCP Go SDK upgraded to `v1.9.0`**: The external MCP client gains connection-leak / close-hang / malformed-tool panic / SSE parsing fixes, hardening such as HTTP cross-origin redirect restrictions and stdio frame-length and cache limits, plus surfacing of non-2xx JSON-RPC error bodies.
- **External MCP protocol version switch**: Adds an optional per-server `protocol` field, defaulting to `2025-11-25` which performs the `initialize` handshake first, avoiding the case where the new SDK probes `server/discover` and older servers (e.g. Python `mcp<1.9.4`) do not respond; set `2026-07-28` to enable the stateless new protocol on supporting servers.
- **Dependency security fixes (govulncheck reachable vulnerabilities cleared)**: `golang.org/x/net` `v0.53.0 → v0.60.0`, `golang.org/x/image` 2019 snapshot `→ v0.45.0`, `golang.org/x/text` `v0.37.0 → v0.42.0`, and `gorilla/websocket` upgraded to the upstream commit fixing the weak PRNG masked keys; frontend `dompurify` `3.4.18 → 3.5.1` (fixes the `SAFE_FOR_TEMPLATES` bypass) with the embedded frontend artifacts rebuilt. Due to the fixed `x/net` requirements, the minimum Go version rises to `1.26` (Docker build images updated to `golang:1.26-bookworm`).
- **Test fixes, repo-wide formatting, and CI quality gates**: Added frontend test fixtures providing local responses for deep-assessment `/ledger` and `/credentials` plus the page-header refresh selector; pre-TLS-handshake `read ECONNRESET` on macOS / newer Node now precisely recorded via the Undici `connectionError` event, fixing the missing IPv4 fallback; repo-wide Go files normalized with `gofmt`, and a new `ci-quality.yml` workflow runs full `gofmt`, `go vet`, `go test ./...`, `govulncheck`, and production-dependency `npm audit` gates.
- **Native subagent usage accounting, boundary tests, and build-cache pruning**: Integrates Pi `1.8.0` native `SessionManager.appendUsage` so subagent token consumption from `task` / `transfer_to_agent` delegations is written into the parent session's `usage` record (without polluting the LLM context, automatically rolled up into `session_metrics` and session statistics); adds unit tests for `internal/authctx` and `internal/audit`; adds an automatic retention policy for `runtime/pi/.builds` (keeping the 3 most recent ready builds while protecting recently active ones — compatible with one-click rollback while preventing unbounded cache growth).

## 2026-12-05 · v1.8.4 Full-chain external attack surface management (ASM) integration, deep assessment planner ledger upgrade, and one-click version rollback

- **Full-platform ASM integration with Semi Design workbench**: Unified management of the `ARL 2.6.3` (Lighthouse), `XingRin v1.5.8`, and `ScopeSentry v1.9.3` surveying platforms with encrypted credential hosting, connection testing, one-click calibration via four built-in preset policy tiers, ScopeSentry template verification tokens, and controlled engine parameter orchestration; a visually consistent `ASM Scan` workbench under `Asset Management` plus a quick setup entry in system settings.
- **Zero-silo global data flow and closed-loop retesting**: After ASM scan tasks complete, full site/IP/service/vulnerability snapshots and authorized page screenshots are pulled back into local SQLite and automatically merged into the unified `assets` and `vulnerabilities` tables (expandable `provider_detail` request/response evidence, deterministic fingerprint idempotent deduplication, automatic creation/reuse of project asset collections), driving global vulnerability dashboard stats, asset scan coverage, asset risk levels, and robot new-vulnerability alerts in real time; establishes the bidirectional link "asset-library selection pushed to ASM Scan → deep assessment / one-click vulnerability retest" with unified readable source labels.
- **Pi Agent runtime native continuations and 13 built-in ASM MCP tools**: Implements a framework-free session serial continuation queue for the Pi Runtime (`after_turn` millisecond wake-up) and immediate injection at active session safe points (`next_checkpoint` -> `Steer`), preserving full HITL approval interception and frontend conversation live-stream broadcast; adds 13 `asm_*` built-in MCP tools with fine-grained RBAC authorization linked to recon/intel role prompts.
- **Deep assessment planner ledger, AI case consolidation, hot tuning, and scope guard**: Upgrades the deep assessment planner ledger, task-level test credential secure hosting, AI vulnerability case auto-consolidation (Case Consolidation), runtime hot-tuning drawer, model failure failover, and strict target scope guardrails.
- **Plugin platform expansion and one-click version rollback**: The capability hub ships with the built-in `Full-Chain-Sentinel` catalog plugin (one-click install/enter with host LLM channel reuse) and an improved install-plan review drawer; "System Settings · Update Status" supports one-click rollback to the previous installed version, while restoring AI workflow draft generation, queue schedule editing, and conversation sidebar Markdown export.

## 2026-12-02 · v1.8.3 Containerized deployment, Pi 1.7 runtime upgrade, plugin platform and graph/acceptance enhancements

- **Docker / Docker Compose two-tier container deployment with GHCR multi-arch publishing**: Added multi-stage `Dockerfile` (default `slim` lightweight and `--target kali` full security tool enhanced version), `docker-compose.yml`, `.env.example`, and container startup/health check scripts, supporting automatic build and push to GHCR for `linux/amd64` and `linux/arm64`; avoids single-file bind-mount atomic write `EBUSY` through config directory mounting and symlink rules; automatically syncs `config.yaml` version number on image upgrade; added `CYBERSTRIKE_CONTAINER` container mode identification and `CYBERSTRIKE_HTTP` environment variable switch, intercepts source code recompilation inside containers and provides image upgrade guidance on the "Update Status" page.
- **Pi 1.7.0 runtime upgrade, hot process pool and network resilience enhancements**: Upgraded Pi SDK to `1.7.0` (`undici` `8.12.4`), unified skill loading to native `loadSkills`, removed redundant old LLM client paths and supports host tools returning native image blocks and QuickJS-WASI `codemode` batch orchestration; introduced strictly cancel-isolated Pi Worker hot process pool reuse, upgraded host file/edit/`glob`/`grep` streaming boundaries and image read receipts; fixed model connection failures caused by post-shard quantum TLS `ClientHello`, handshake `ECONNRESET`, expired Fake-IP DNS and invalid local proxy; added IPv4 / TLS 1.2 / direct connect fallback.
- **Deep assessment interactive DAG graph, result traceability and acceptance auto-correlation hardening**: Restored and upgraded deep assessment exploration graph and project asset relationship interactive directed acyclic graph (DAG), supports link traceability for recorded vulnerabilities/discoveries and related result focus; fixed zero-intent planning idle spin, unassociated declared goal extraction and classic conversation-accumulated assets syncing to project scope; `Plan-Execute` orchestrator round budget aligns with `max_iterations` and retains stage output when hitting top; supports Agent lifecycle auto-binding acceptance evidence, and changed `GET /deep-assessments/:id/acceptance` and stage reports to pure read-only, no model keyword match fallback to "pending manual review", auto-correlated rejected failure receipts, expanded window to 100 facts and added 30 second rate limiting and cancel protection.
- **Plugin capability platform (Plugin Hub)**: Added plugin capability platform and market catalog management (default curated retains ARTEX, supports custom add, delete and restore catalog items), provides embedded WebUI port/host proxy, unified controlled LLM gateway, driver repair guidance, fault diagnosis, one-click handoff to CSAI Agent troubleshooting, and exception container plugin uninstall capability when Docker is unavailable.
- **System settings, one-click update branch switching and frontend performance governance**: Console supports creating and deleting model channels, adds visual model and knowledge base GUI shortcut configuration entry; "One-click update" supports fetching remote branch list and selecting/switching target branch; globally passes `GET` request `AbortSignal`, eliminates historical long session full load stutter, polling livelock and cross-page switching HTTP blocking, and restores active task status bar at the top of the chat workbench.

## 2026-12-02 · i18n Completion — Go Tool Descriptions, Storage Categories & Disabled Knowledge Messages

Final backend-side English translation pass on the `i18n/english-translation` track:

- **Translated all MCP tool descriptions:** `batch_task_mcp.go` (12 batch queue tools), `vision/tool.go` (analyze_image), `knowledge/tool.go` (risk types, search, taxonomy), `vulnerability_tools.go` (record/list/get/update), `asset_tools.go` (create/get/query/update/delete/complete-scan), `app.go` (WebShell exec/list_dir/read/write/list/add/update/delete/test), `execution_control_tools.go` (get/wait/cancel execution), `c2_tools.go` (listener/session/task/manage/payload/event/profile/file), `project_fact_tools.go` (upsert/get/list/search/deprecate/restore), `deep_assessment_goals.go` (set_constraints/set_goals). All `Description`, `ShortDescription`, and property `description` fields now in English; ~100 Chinese strings removed from Go sources.
- **Translated storage category labels & hints:** `internal/storage/category.go` — 8 categories (Agent workspace, Tool output spill, Conversation artifacts, Plan task boards, C2 artifacts, Chat uploads, Workflow checkpoints, Diagnostic logs) now return English labels/hints via the settings API.
- **Translated disabled knowledge-base messages:** 14 hardcoded "知识库功能未启用，请前往系统设置启用知识检索功能" messages in `internal/app/app.go` knowledge routes now return "Knowledge base not enabled. Go to system settings to enable knowledge retrieval."
- **Translated RBAC system role names:** `internal/database/rbac.go` built-in roles (Administrator, Operator, Auditor, Viewer) now use English names/descriptions.
- **Rebuilt** Go server binary (`go build ./cmd/server/`) and `web/static/app` frontend bundles; verified clean build with 3142 modules.

## 2026-12-02 · Docker Fix Branches — ARTEX iframe proxy & plugin embed stability

Fixes on `fix/plugin-docker-iframe-proxy` and `fix/artex-docker-iframe`:

- **ARTEX iframe proxy:** Switched Plugin Hub catalog entry from the original ARTEX image to BaaRai/ARTEX (`ghcr.io/baarai/artex:latest`, v0.7.1). Added `ARTEX_ALLOW_UNISOLATED` for the agent isolation self-test. The Open App button now enables for `running` state (not just `healthy`), so externally managed containers can be embedded.
- **Plugin embed flow:** `webTarget()` accepts any non-removed state (falls back to default route/entryPath/bearer when `spec()` validation fails). `SavePluginWebOrigin` accepts healthy OR running installs. `reconcileInstance()` preserves endpoint/port on restart unless `desired_state == running`. Embed session endpoint returns 201 instead of 503.
- **Docker readiness:** Raised compose health-check timeout 15s → 600s in `runner/docker.go` to accommodate slow cold starts.
- **Container correction:** If an ARTEX container fails or is stuck, remove it entirely (`docker rm -f <container>`) before letting CyberStrike recreate it; do not attempt to start over an existing stopped container. The plugin network (`csai-p-<install-id>_default`) may need to be pruned (`docker network prune`) if port/bind conflicts persist.


## 2026-12-01 · English Translation — Final Fixes & Completion

Final cleanup pass on the English translation track (`i18n/english-translation`):

- **Fixed page crashes:** added missing `roleDescription` import to the platform-rbac page (caused a `ReferenceError` that crashed the whole page); passed `t` as a prop to `GraphPreview` in the workflows detail drawer (module-level component lacked access to i18n); added missing `nodeTypeLabel` import from workflows helpers (caused a build-time crash in the workflow form).
- **Replaced remaining hardcoded frontend strings:** info-collect preset buttons, example labels, page description, empty-state hints, and project placeholder now use `t()` with translated fallback keys (e.g. `infoCollect.preset.*`, `infoCollect.example.*`); added `rbac.roleDeleted`, `rbac.userDeleted`, `rbac.assignmentDeleted`, `rbac.yes`, `rbac.no`, `rbac.passwordMinLength` across all four locale files.
- **Corrected locale data:** `zh-CN.roleNames` values were set to English; restored Chinese values; fixed `ru-RU`/`ar-SA` builtin system-role names to proper Russian/Arabic; added `rbac.yes`/`rbac.no`.
- **Rebuilt** the `web/static/app` frontend bundles and verified build success.

### Known remaining hardcoded Chinese (backend-authored data; requires backend-side work, out of scope for this frontend pass)

- User-created skill/agent markdown bodies and custom role YAML descriptions are backend-authored by design.

## 2026-11-29 · English Translation (Complete)

Full English localization of the web console, from the first translation work through completion:

- **2026-10-16 — Documentation:** translated the four remaining guides to English and aligned the bilingual navigation (`docs/en-US` / `docs/zh-CN`).
- **2026-11-27 — Full English frontend translation:** completed `en-US.json` (0 Chinese values) and added ~950 keys to `en-US`/`zh-CN`; converted hardcoded Chinese literals across every page module to `t()` calls per `CONTRACT.md`; added a module-level `latestT` so non-React helpers (HTTP errors, `confirmAction`, CSV/YAML validators) resolve locale-aware text; all 89 changed source files pass the esbuild bundle check.
- **2026-11-27 — Docs & screenshots:** replaced the workbench preview screenshots with new English UI images and added the "English translation complete" bullet to the README key highlights.
- **2026-11-29 — Role metadata & stability fixes:** built-in role names/descriptions are now translated (English, with zh-CN keeping the original), so the chat role selector and roles-management table have no leftover Chinese; the app no longer renders until i18n resources finish loading (removes the first-paint FOUC flicker); the role editor drawer is marked `translate="no"` so browser auto-translation cannot corrupt functional data (AI prompts, role identifiers); fixed the API docs page going blank because `TryPanel` was missing `useT()`, and translated the "Clear result" button.
- Rebuilt the `web/static/app` frontend bundles and translated this changelog to English.

## 2026-11-27 · v1.8.2 Global Security Baseline Fusion & Deep Assessment Enhancements

- **Global untrusted-data isolation & scan-surface convergence:** added `internal/promptguard` random 16-byte (32-hex) Nonce envelopes (`[[CSAI_DATA nonce=... field=...]]`) that auto-neutralize target-controllable marker stems and support optional tool-receipt isolation (`multi_agent.runtime.prompt_guard_tool_results`); added `internal/surfaceingest` to structurally parse `nmap`, `nuclei`, `httpx`, `ffuf` output, strip URL credentials, filter excluded scope, and idempotently dedupe into the DB via `Claim(executionID)` across both regular MCP and deep assessments.
- **Deterministic vulnerability fingerprint dedup & five-dimension adversarial review:** `record_vulnerability`, status transitions, one-click retest, and deep-assessment independent review share the same deterministic three-axis fingerprint (normalized location + vulnerability mechanism class + parameter/component anchor, merged by `project_id`/`assessment_id`/`conversation_id` scope with explicit `force_distinct_reason` splits) and five-dimension quality checks (reachability, preconditions, reproducibility, authorized scope, real impact — distinguishing effective control interception from mechanism-not-established); the vulnerability detail drawer shows the structured review fields.
- **Project-level structured constraints, scan-noise profiles & experience retention:** project `scope_json` extends structured `constraints` (`allow`/`deny`) and `noise_profile` (`off`/`quiet`/`balanced`/`aggressive`), providing concrete rate/concurrency parameters and `429`/`503` `Retry-After` backoff guidance for common scanners; added a receipt-evidence-based project-level experience library (`off`/`shadow`/`inject` tri-state, auto-withdraw/eliminate on rule failure, safely injected via the `CSAI_DATA` envelope in `inject` mode).
- **Offline security taxonomy & Pi prompt-cache prefix split:** built-in offline `lookup_security_taxonomy` tool (bundles OWASP WSTG v4.2, core CWE, and MITRE ATT&CK technique summaries with source-license notes); the Pi runtime supports a compact sorted skill index and `prompt_cache_prefix_split` static role prefix / dynamic context split.
- **Deep-assessment goal decomposition, coverage ledger & graceful segmented wrap-up:** added pre-planning `set_goals`/`set_constraints` control sessions (intercept process pseudo-goals, resolve referential targets, auto single-retry and smooth fallback on weak-model parse failure, support task-level noise-profile override); added persistent coverage-ledger and plan-notes tools (`record_coverage`, `assessment_coverage_ledger`, `assessment_plan_notes`) that identify four coverage-gap types and block premature closure of uncovered must-test risk classes at the acceptance gate (`AcceptanceGate`) — fully compatible with historical no-goal tasks; the Pi runtime provides a read-only graceful wrap-up round before segment exhaustion (`WrapupPrompt`), with server-side `BeforeTool` intercepting new scans and external commands during wrap-up.

## 2026-11-19 · Frontend Migration to React + Semi Design

- The web UI was rewritten as a Vite-built React 19 single-page app, with components unified on Semi Design; pages route by `#/<page id>`, and deep links (conversations, vulnerabilities, projects, assessments, settings sections, MCP execution, HITL approvals) remain shareable.
- The server no longer renders business templates: `GET /` returns `web/static/app/index.html` directly, `/api-docs` 302-redirects to `/#/api-docs`, and the API docs became an in-app OpenAPI browser (with online testing).
- Reuses the existing REST endpoints, the `cyberstrike-auth` session token, the `cyberstrike-theme` theme preference, and the `web/static/i18n` entries; adds `src/lib/http.js` to unify token injection, errors, and SSE parsing, and `components/ui.jsx` to unify page skeletons, tables, metric cards, Markdown/JSON views, and drawers.
- All 30 business pages + API docs are implemented as React components, covering streaming chat replies with inline approvals, the deep-assessment graph and acceptance, assets/vulnerabilities/projects/tasks/workflows, WebShell and C2, MCP and HITL, knowledge and skills, roles and platform permissions, and system settings.
- Added `internal/app/spa_test.go` to validate build artifacts and entry routes; CI adds `frontend-build.yml`, `self-update.yml`'s frontend regression switches to build validation, and the old-template-dependent `task-ui.yml` and browser fixture tests are removed.

## 2026-11-15 · Deep Assessment Workbench & Full Chain

- The exploration graph adds two views (main chain / execution log), cross-page references, and paginated navigation of original upstream/downstream; archives are grouped by real branch, re-referencing restarts the cooldown count, vulnerabilities and manual leads stay visible, and old archive links remain readable.
- Details show a run overview by default: planning/acceptance stages, active intents, tool activity, Pi native session state, queue size, recent progress, and next wakeup; the body is not rebuilt when nothing changed, preserving targeted-supplement drafts and reading position.
- Added per-intent pause, resume, priority, and targeted supplements. Execution context is cancelled independently; after a supplement is persisted it is sent only to the target session via Pi native steer; a manual pause is not overridden by whole-task continuation or the planner.
- Assessment reports now include the associated vulnerabilities readable by the current account, all independent review records, saved receipt excerpts, and source links; existing batch-task behavior is unchanged.

## 2026-11-15 · Deep Assessment Start & Whole-Task Pause

- Start/resume uniformly continue the original Pi session; pause simultaneously cancels this assessment's planning and execution steps, clears auto-retry schedules, and prevents late retries and the background recovery queue from overriding a manual pause.
- Fixed normal cancellation being always recorded as "result unknown": after resource cleanup or on manual start, execution receipts are auto-reconciled by the terminal state of the same task, step, session, and tool. Cancelled calls are kept as error receipts and not counted as success evidence; calls unconfirmed by the remote or without a reliable receipt still require reconciliation.
- The list and details keep start/pause entries; pending-reconciliation states can directly view the relevant steps and receipts; the overview shows actual state and restart-recovery settings, avoiding mistaking a historical route for one that is running. Original batch-task behavior is unchanged.

## 2026-11-15 · Large-Scale Exploration Chain & Node Reading Fixes

- Fixed circular references arranging an entire group of nodes into a single column; the layout only avoids back-edge level computation, original nodes, edges, and evidence stay intact, and large same-level node sets use a compact arrangement.
- Added locatable graph thumbnail navigation and relationship coloring; selecting a node outside the canvas or too small zooms to a readable scale, and auto-refresh preserves the user's view.
- Moved multiple target asset links into a collapsible area in the detail body to avoid the fixed action area squeezing the body; switching between the dual graphs no longer inherits an empty detail pane.

## 2026-11-15 · Deep Assessment Graph Reading Experience

- Tidied spacing of task titles, graph toolbar, and search; fixed the asset search focus border being clipped and controls crowding, and added an empty-asset hint.
- Enlarged the node detail pane, supporting drag-resize and in-page expanded reading; content is organized by summary, execution notes, receipts, and sources, preserving scroll position and expanded state on refresh.
- Asset nodes use field-style details, keeping the original record plus intent, evidence, and vulnerability jumps; original batch-task logic is unchanged.

## 2026-11-15 · Deep Assessment Workspace & Archiving

- Assessment details became a full workspace in the main content area, preserving deep links, vulnerability back-links, and list filters; the graph canvas is enlarged, node details are collapsible, and zoom position is preserved across refresh and view switches.
- Row-end actions provide start/resume, pause, details, and archive; archiving keeps evidence and associations, is filterable and restorable, and restore does not auto-execute.
- Running or result-unknown tasks cannot be archived, and archived tasks do not participate in auto-recovery; original batch-task logic is unchanged.

## 2026-11-15 · Simplified New Deep Assessment

- The allowed scope is now "Additional restrictions & exclusions (optional)", and acceptance criteria are also marked optional, with short descriptions and examples.
- When both are left blank the full target is used; explicitly filled content stays independent; saving drafts and original batch-task behavior are unchanged.

## 2026-11-15 · Deep Assessment Deep-Link Fixes

- Periodic refresh preserves expanded independent review records and exploration-graph source references, so back-links don't disappear while reading.
- After session expiry and re-login, assessment deep-link positioning and the current account's new-assessment entry are restored; batch-task logic is unchanged.

## 2026-11-15 · Deep Assessment Dual Graphs & Intent Queue

- Reuses the existing asset library to build a shared asset graph, associating assessment assets, service endpoints, and first-execution snapshots; the exploration graph adds facts, vulnerabilities, and source relationships.
- Steps are extended into a persistent intent queue supporting asset anchoring, priority, dependencies, and status filtering; each planning/acceptance round uses a new Pi native session, and workers continue to use native recovery and compaction.
- Facts, vulnerabilities, and asset changes trigger re-planning by persistent version, rejecting stale plans and completion conclusions; new changes can wake waiting tasks, and manual pauses stay paused.
- Assessment vulnerability registration binds the original receipt of this intent; independent review comes from another intent, appends records, and syncs vulnerability status; old vulnerability links and original batch-task behavior are preserved.

## 2026-11-14 · Deep Assessment Vulnerability Linking

- Registered vulnerabilities auto-bind to the source assessment and step; vulnerability management groups by assessment name, supports assessment-name search and assessment-ID filtering; batch-task ID, queue, and grouping semantics are unchanged.
- Assessment details add an associated-vulnerabilities entry; vulnerability details can jump back to the specific step and reproduction evidence, supporting cross-page and refresh positioning.
- Backfilled trusted source associations for existing records, validating vulnerability and assessment permissions separately; deleting an assessment keeps the vulnerability and source snapshot.

## 2026-11-14 · Continuous Exploration & Graph Memory

- Deep assessments removed the task time, cumulative token, planning rounds, total steps, and cumulative segment-count limits; usage stats and manual pause/stop are kept. Old budget-exhausted records are migrated to paused and can be resumed directly.
- Added an interactive exploration graph persisting steps, observations, execution receipts, manual leads, and Pi native compaction summaries; cold history is collapsed by reference, active dependencies re-expand, and original text is searchable by node.
- When there is no new progress, state is saved and re-evaluated on a timer, continuing after transient model-failure backoff; existing task management is unchanged.

## 2026-11-14 · Deep Assessment UI Unification

- Moved the deep-assessment entry below the conversation; the main page uses full-row lists, and details, new, and budget adjustment are unified as right-side drawers.
- Supports closing the current drawer via mask click, Esc, and the close button, preserving original batch-task behavior.

## 2026-11-14 · Standalone Deep Assessment

- Added a standalone deep-assessment section with a default 48-hour task window, persistent plans, evidence receipts, segmented continuation, model-failure backoff, and restart recovery; existing batch-task management is unchanged.
- Reuses Pi native sessions, compaction, Skills, tool search, structured tools, and lifecycle interfaces; when a tool result is unknown it waits for reconciliation, and stage end and budget exhaustion are not reported as completion.
- Added isolated recovery tests, a real Pi SDK mock-model integration, and standalone-page browser regression. The 48-hour effect on real targets is pending acceptance; see [Deep Assessment](docs/zh-CN/deep-assessments.md).

## 2026-11-14 · Restore Batch Task Management

- Restored the batch queue, creation window, and detail actions per v1.8.0, reverting the target-task and subsequent unified list/layout changes.
- Kept the deep-assessment removal and PR #383 close status; no existing tasks, sessions, or historical data are deleted, and other modules' fixes are not reverted.

## 2026-11-13 · Task Management

- Removed the deep-assessment module; closed upstream PR #383, keeping the general authorization and asset-ownership fixes.
- Task management adds target tasks: persistent plans and dependencies, full Pi Agent steps, bounded concurrency, result-triggered re-planning, in-task process search, independent acceptance, pause/resume, and supplementary direction.
- Kept the batch queue; target tasks are created as drafts, with interrupted/blocked/budget-exhausted and completed states shown separately.

## Unreleased

- Current task management restores batch-queue logic; see `docs/zh-CN/task-management.md`.

### Added

- Personal-edition context optimization uniformly adopts #399's Pi auto policy, clearing #367's leftover summary, message, and tool-output budget overrides and auxiliary-request adaptation. DeepSeek input savings, local service window detection, and existing channel config compatibility continue to be handled by the auto policy.

- The default Agent runtime migrated to Pi 1.5.2: the Go tool gateway continues to handle roles, approvals, monitoring, and evidence; chat and sub-agents connect to Pi. Adds a Node Worker published by source fingerprint, a streaming protocol, session recovery, and native tool search. Deployment requires Node.js >=22.19; the Eino kernel, model adapters, bridge, and all dependencies were removed, and the runtime only supports Pi.
- Workflows switched to native DAG with versioned checkpoints, and the knowledge base switched to its own documents, chunking, embedding, and retrieval components. Old Eino Workflow checkpoints cannot be restored directly by the new version; complete or export old tasks before upgrading, see [Pi Migration Notes](docs/zh-CN/pi-runtime.md).
- The personal repo is officially named `Sycun/CyberStrikeAI`, with the original upstream contribution fork changed to `Sycun/CyberStrikeAI-upstream-fork`. Added design-research docs for task intake, stage reporting, and proactive requests (not yet shipped as product features).

- AI channels support custom HTTP request headers, environment variables, and session-ID placeholders; saved auth headers can be safely used for connection tests, independent audit identity isolates main-channel request headers, and custom headers do not follow cross-origin redirects.
- System settings add a proxy submenu providing a fixed egress, proxy pool, minimum switch interval, and credential redaction; config is injected only into subsequent HTTP tool processes, not affecting other Kali tools or model APIs. `http-framework-test` adds an optional proxy pool: supports static/structured proxy lists and provider interfaces, sticky/round-robin strategies, provider-failure static fallback, failure cooldown, and bounded switching; only auto-replays GET/HEAD/OPTIONS, honors 429 Retry-After, and on switch failure returns the response or error without falling back to direct. Includes bilingual guides and local HTTP/HTTPS/SOCKS5 regression tests (#357).

- Supports configuring per-agent, multi-agent, workflow, and async-task execution timeouts via `agent.task_timeout_minutes`: defaults to 600 minutes when unset, `0` means unlimited, and negative values are rejected at load; continuation preserves re-timing behavior, and single-tool timeouts still apply independently.

- The single-download button in the vulnerability list adds a format-picker dialog supporting Markdown and Word (.docx); Word download reuses vulnerability read permission and includes only the selected vulnerability (#365).

- Added single-agent and multi-agent async conversation APIs: returns a task receipt on acceptance, client disconnect does not stop execution; supports per-user idempotent submission, persistent state and result query, explicit cancellation, and interrupted-state after service restart. Sync interfaces remain compatible.

- At startup, all project-management tables are auto-checked against the unified latest SQLite definition, creating missing tables and adding missing columns without maintaining a per-field migration list; existing data and extra tables/columns are preserved, and a structure-patch failure rolls back and blocks startup. HITL and notification tables are included in unified initialization, and the historical vulnerability foreign-key migration preserves extra columns, indexes, triggers, and dependent records.

### Fixed

- Fixed WebShell bulk liveness probing getting stuck at "probing" due to a request-construction exception; uses the connection's own ID to read saved credentials, and restores the button after a probe failure and continues processing other connections.

- Fixed the audit Agent failing to request non-thinking-field-compatible gateways; supports an independent compatible profile and identifies default behavior by model and address.

- Fixed official OpenAI models known to support `none` still using server-default reasoning after reasoning was turned off (#366): sends and preserves the explicit-off parameter by provider, endpoint, and model, covering the Planner and forced tool selection; preserves DeepSeek and third-party compatible-gateway behavior, and clearly notes the tool-calling limitation requiring Responses.

- Prevents built-in admin lockout: refuses to disable the built-in `admin` or remove its system-admin role, preserving the original profile, permissions, and session on failure; the UI disables the corresponding actions in sync.

- Fixed asset-management information collection failing queries because FOFA's default request returns an unsupported `province` field, unifying on `region`; compatible with old form/API field aliases, preserves imported assets' province, and fixes the intel field preset to `asn/org`.

- Fixed single-agent, multi-agent, role-workflow, and batch tasks misjudging a lower-level call timeout as a whole-task timeout: only the task context's own deadline expiring marks the task as timed out, and lower-level failures keep the original diagnostic; total time limits and existing retry strategies are unchanged.

- C2 Profile and WebShell deleting non-existent objects now uniformly return 404, and database failures on delete return a generic 500 message instead of exposing SQL errors; vulnerability and batch-task lists return `[]` when there are no matching records, with added HTTP contract regression validation.

- Fixed old drafts overwriting others' changes when multiple people edit call-interception rules: only one save succeeds per version, conflicts keep the draft and prompt to refresh; API saves must carry the ETag/If-Match from read time.

- Fixed platform role update/delete logging out all users: only sessions of members of the affected role are revoked; name, description, and equivalent-permission-set updates keep sessions valid.

- Fixed long text in languages like Russian overflowing dashboard status cards, risk badges, and queue labels; the sidebar and risk names wrap fully, and the layout adapts to the card's available width.

- Self-update recovery now strictly validates recovery records, State, commit, and binary pairing before rewriting files; rejects missing, duplicate, or contradictory evidence, preserving a recoverable scene.
- Editing a stopped external MCP no longer accidentally starts the connection; start/stop, config editing, and app restart keep a consistent start/stop state.

- The login password show/hide button changed to an eye icon inside the input, unifying input width/height, supporting keyboard focus, a 44px touch area, Chinese/English/Russian accessibility labels, and light/dark themes.