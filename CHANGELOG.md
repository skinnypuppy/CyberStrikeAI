# Changelog

## 2026-12-11 · v1.8.5 Global Security Governance, Encrypted Backup & Evidence Loop, Web Research, Project Credentials Vault & Pi 1.8.0 Upgrade

- **Pi SDK `1.8.0` & MCP Go SDK `v1.9.0` Upgrade + Streaming Resilience Fix**: Upgraded Pi SDK to `1.8.0`, MCP Go SDK to `v1.9.0` (per-external-MCP-server optional `protocol` version switch, default `2025-11-25` for legacy compatibility), completed Pi native tool bridging (`createReadTool`/`Write`/`Edit`/`Ls`/`Find`/`Grep`/`Bash` delegating host permissions & sandbox), sub-agent `appendUsage` native usage aggregation, explicit `DONE` compatibility for streaming text missing finish reason, shutdown JSONL truncation diagnostics & `.builds` cache auto-eviction.
- **Unified HTTP / LLM Evidence Store, Provenance Metadata & Plugin Ingestion Loop**: Added `internal/evidence` (AES-256-GCM at-rest encryption + SHA-256 verification + auth header sanitization + vulnerability binding + replayer + report export), uniformly covering `http_request`, `http-framework-test`, `web_fetch` & model diagnostics; added `provenance` source metadata (distinguishing direct packet capture, tool output parsing, external import & truncation/sanitization status) and `POST /api/evidence/import` unified ingestion endpoint, so browser extensions & Burp Suite plugin can write captured traffic directly into the same evidence ledger.
- **Unified Target Scope Gate Across All Entry Points + Go Host Runtime Rate Limiting**: Added `internal/project.TargetScopeGuard` (default hard-block `exclude`/`deny` blacklists, project settings page optionally enables `strict_targets` whitelist strict mode), covering all entry points: regular chat, Pi multi-agent, deep assessments, workflows, batch tasks, robots, builtin/external MCP, Pi local `execute` & manual replayer; added cross-session shared `NoiseGovernor` (per-host token-bucket RPS, concurrency caps & `429`/`503` `Retry-After` cooldown backoff), making `quiet/balanced/aggressive` profiles actually effective on Go host HTTP requests.
- **Encrypted Instance Backup/Restore & `data/secret.key` Isolation**: Added offline-consistent snapshot backup & offline restore (`-restore-backup`), mandatory dedicated-passphrase encryption (`Argon2id` + chunked streaming `AES-256-GCM`, output `.csai-backup`); exports never bundle plaintext `data/secret.key`, only record SHA-256 fingerprint & on restore preserve host's existing `secret.key` with consistency verification.
- **Global Project Encrypted Credentials Vault, External MCP Trust Baseline, Capability Health Checks & Unified Review**: Promoted encrypted test credentials from deep assessments to a project-wide shared service (`/api/projects/:id/credentials` + `project_credentials` tool + project settings UI, supports usage whitelists, TTL, strict target-scope matching & one-click revocation); added external MCP tool description & schema normalization SHA-256 trust baseline & drift detection (`/api/external-mcp/:name/trust` & `approve`); added cross-entry capability & boundary health checks (`GET /api/config/operations/health` + settings page display) plus per-session unified review timeline (`GET /api/evidence/review`, aggregates tool executions, HITL approvals, HTTP evidence & vulnerability findings).
- **Optional Task Containers, Approval Script Snapshots & Global Web Research**: Added optional per-task sandbox via non-root read-only Docker containers (fail-fast no silent fallback to host, with explicit Go host builtin network tool vs external MCP isolation boundaries), HITL approval entrypoint script snapshot binding, global web search (`web_search`) & public page fetch (`web_fetch`), plus permanent project data/workspace deletion; `artex.yaml` catalog plugin now tracks community-maintained `BaaRai/ARTEX` (`ghcr.io/baarai/artex:0.7.1`).
- **Dependency Security, HTTPS & Stability Hardening**: Zeroed `govulncheck` reachable vulnerabilities (upgraded `x/net`, `x/image`, `x/text`, `gorilla/websocket`, `dompurify`, Go baseline to `1.26`); fixed Go 1.26 HTTP/2 state under same-port HTTP→HTTPS reuse, request header timeouts, cross-page dashboard stats, model test error surfacing, in-place upgrade stale frontend asset cleanup, pre-TLS `ECONNRESET` IPv4 fallback & CI quality gate (`ci-quality.yml`).

## 2026-12-05 · v1.8.4 External Attack Surface Mapping (ASM) Full-Chain Integration, Deep Assessment Planning Ledger Upgrade & One-Click Version Rollback

- **External Attack Surface Mapping (ASM) Full-Platform Integration & Semi Design Workbench**: Unified management of `ARL 2.6.3` (Beacon), `XingRin v1.5.8` (StarRing) & `ScopeSentry v1.9.3` mapping platforms, supports encrypted credential hosting, connection testing, four built-in preset strategy one-click calibrations, ScopeSentry template validation token & controlled engine parameter orchestration; provides `ASM Scan` workbench under `Asset Management` with site-wide visual consistency & system settings quick-config entry.
- **Zero-Island Global Data Flow & Closed-Loop Retest**: After ASM scan completes, automatically pulls full site/IP/service/vuln snapshots & auth-page screenshots back to local SQLite, and by default auto-merges into unified `assets` & `vulnerabilities` tables (supports expanding `provider_detail` request/response evidence packets, deterministic fingerprint idempotent dedup, auto create/reuse project asset collections), real-time drives global vuln dashboard stats, asset scan coverage, asset risk levels & robot new-vuln alerts; connects "asset library checkbox → push to ASM scan → deep assessment / vuln one-click retest" bidirectional links & unified readable source labels.
- **Pi Agent Native Resume & 13 Built-in ASM MCP Tools**: For Pi Runtime implemented framework-decoupled session serial resume queue (`after_turn` ms-level wake) & active session safety-point immediate injection (`next_checkpoint` → `Steer`), preserving full HITL human-approval interception & frontend chat real-time streaming; added 13 fine-grained RBAC-auth'd `asm_*` built-in MCP tools linked to recon/intel role prompts.
- **Deep Assessment Planning Ledger, AI Case Consolidation, Hot Parameter Tuning & Scope Guardrails**: Upgraded deep assessment planning ledger (Planner Ledger), task-level test credential secure hosting, AI vulnerability case auto-consolidation (Case Consolidation), runtime hot-parameter tuning drawer, model failure auto-failover & strict target scope guardrails.
- **Plugin Capability Platform Expansion & One-Click Version Rollback**: Capability Hub now bundles `Full-Chain-Sentinel` catalog plugin (supports one-click install/enter & reuse host LLM channel) & optimized install plan review drawer; "System Settings · Update Status" supports one-click rollback to previous installed version, while restoring AI workflow draft generation, queue scheduled editing & session sidebar Markdown export.

## 2026-12-02 · v1.8.3 Containerized Deployment, Pi 1.7 Runtime Upgrade, Plugin Platform & Graph/Acceptance Enhancements

- **Docker / Docker Compose Dual-Track Container Deployment & GHCR Multi-Arch Release**: Added multi-stage `Dockerfile` (default `slim` lightweight & `--target kali` full security tooling variant), `docker-compose.yml`, `.env.example` & container startup/healthcheck scripts, supports `linux/amd64` & `linux/arm64` auto build & push to GHCR; via config dir bind-mount & symlinks avoids single-file bind-mount atomic write `EBUSY`, image upgrades auto-sync `config.yaml` version; added `CYBERSTRIKE_CONTAINER` container-mode detection & `CYBERSTRIKE_HTTP` env switch, intercepts in-container source recompile & shows image upgrade guidance on "Update Status" page.
- **Pi 1.7.0 Runtime Upgrade, Hot Process Pool & Network Resilience Enhancements**: Upgraded Pi SDK to `1.7.0` (`undici` `8.12.4`), unified skill loading via native `loadSkills`, removed legacy LLM client redundant paths & added host tool native image block returns + QuickJS-WASI `codemode` batch orchestration; introduced strict-cancel-isolated Pi Worker hot process pool reuse, upgraded host file/edit/`glob`/`grep` streaming boundaries & image read receipts; fixed post-sharding quantum TLS `ClientHello`, handshake `ECONNRESET`, stale Fake-IP DNS & defunct local proxy causing model connection failures, added IPv4 / TLS 1.2 / direct connect fallbacks.
- **Deep Assessment Interactive DAG Graph, Finding Provenance & Acceptance Auto-Linking Hardening**: Restored & upgraded deep assessment exploration graph & project asset relationship interactive DAG, supports recorded vuln/finding link provenance & associated result focus; fixed zero-intent planning idle, unassociated declared target extraction & classic chat沉淀 asset sync to project scope; `Plan-Execute` orchestrator round budget aligned to `max_iterations` & preserves phase output on cap; supports agent-lifecycle auto-binding acceptance evidence, and `GET /deep-assessments/:id/acceptance` & phase reports now pure read-only, no model keyword matching fallback to "pending manual review", auto-link rejects failed receipts, expanded window to 100 facts & added 30s rate limit with cancellation protection.
- **Plugin Capability Platform (Plugin Hub)**: Added plugin capability platform & marketplace catalog management (default curated ARTEX retained, supports custom add/delete/restore catalog items), provides embedded WebUI port/host proxy, unified controlled LLM gateway, driver remediation guidance, fault diagnostics, one-click handoff to CSAI Agent for troubleshooting & Docker-unavailable exceptional container plugin uninstall capability.
- **System Settings, One-Click Update Branch Switch & Frontend Performance Governance**: Console supports create/delete model channels, adds vision model & knowledge base GUI quick-config entries; "One-Click Update" supports fetching remote branch list & selecting/switching target branch; global `GET` request `AbortSignal` passthrough, eliminates historical long-session full-load jank, polling livelock & cross-page HTTP blocking; restores active task status bar at top of chat workbench.

## 2026-11-27 · v1.8.2 Global Security Foundation Fusion & Deep Assessment Enhancements

- **Global Untrusted Data Isolation & Attack Surface Convergence**: Added `internal/promptguard` random 16-byte (32-char hex) Nonce envelope (`[[CSAI_DATA nonce=... field=...]]`), auto-neutralizes target-controllable marker stems & supports optional tool receipt isolation (`multi_agent.runtime.prompt_guard_tool_results`); added `internal/surfaceingest` structured parsing of `nmap`, `nuclei`, `httpx`, `ffuf` outputs, strips URL credentials, filters excluded scope & idempotent dedup ingestion across regular MCP & deep assessments via `Claim(executionID)`.
- **Deterministic Vulnerability Fingerprint Dedup & Five-Dimensional Adversarial Review**: `record_vulnerability`, state transitions, one-click retest & deep assessment independent review all share same deterministic three-axis fingerprint (normalized location + vuln mechanism class + parameter/component anchor, merged by `project_id` / `assessment_id` / `conversation_id` scope retaining `force_distinct_reason` explicit split) with five-dim quality validation (reachability, preconditions, reproducibility, authorization scope, real impact, distinguishing control-effective block vs mechanism-not-established), vuln detail drawer shows structured review fields in sync.
- **Project-Level Structured Constraints, Scan Noise Profiles & Experience Accumulation**: Project `scope_json` extended with structured `constraints` (`allow` / `deny`) & `noise_profile` (`off` / `quiet` / `balanced` / `aggressive`), provides concrete rate/concurrency params & `429`/`503` `Retry-After` backoff guidance for common scanners; added receipt-evidence-based project-level experience library (`off` / `shadow` / `inject` three-state toggle, rules auto-retire on failure, `inject` mode safely injects via `CSAI_DATA` envelope).
- **Offline Security Taxonomy Standard & Pi Prompt Cache Prefix Split**: Bundled offline `lookup_security_taxonomy` tool (packages OWASP WSTG v4.2, core CWE & MITRE ATT&CK technique summaries with source license attribution); Pi runtime supports compact sorted skill index & `prompt_cache_prefix_split` static role prefix / dynamic context split.
- **Deep Assessment Target Decomposition, Coverage Ledger & Segmented Graceful Wrap-Up**: Added pre-planning `set_goals` / `set_constraints` control session (intercepts process pseudo-goals, dissolves pointer goals, weak model parse failure auto single-retry & smooth fallback, supports task-level noise profile override); added persistent coverage ledger & planning notes tools (`record_coverage`, `assessment_coverage_ledger`, `assessment_plan_notes`), identifies four coverage gap classes & blocks premature closure of uncovered mandatory risk categories at `AcceptanceGate` (legacy no-goal tasks fully compatible); Pi execution pre-exhaustion provides read-only graceful wrap-up round (`WrapupPrompt`), server `BeforeTool` synchronously blocks new scans & external commands during wrap-up.

## 2026-11-19 · Full Frontend Migration to React + Semi Design

- Web UI rewritten as Vite-built React 19 SPA, components unified on Semi Design; pages routed by `#/<page id>`, deep links (sessions, vulns, projects, assessments, settings sections, MCP executions, HITL approvals) remain shareable.
- Server no longer renders business templates: `GET /` returns `web/static/app/index.html` directly, `/api-docs` 302 to `/#/api-docs`, API docs now in-app OpenAPI browser (with live try-out).
- Reuses existing REST endpoints, `cyberstrike-auth` session tokens, `cyberstrike-theme` theme prefs & `web/static/i18n` locale entries; added `src/lib/http.js` unified token/error/SSE injection, `components/ui.jsx` unified page skeleton, tables, metric cards, Markdown/JSON views & drawers.
- 30 business pages + API docs all implemented as React components, covering chat streaming replies & inline approvals, deep assessment graphs & acceptance, assets/vulns/projects/tasks/workflows, WebShell & C2, MCP & HITL, knowledge & skills, roles & platform perms, system settings.
- Added `internal/app/spa_test.go` validating build artifacts & entry routes; CI added `frontend-build.yml`, `self-update.yml` frontend regression changed to build validation, removed legacy-template-dependent `task-ui.yml` & browser fixture tests.

## 2026-11-15 · Deep Assessment Workbench & Full Chain

- Exploration graph adds main chain / execution record dual views, cross-page references & original upstream/downstream paginated navigation; archives grouped by real branch, re-reference recalculates cooldown rounds, vulns & manual clues stay visible, old archive links stay readable.
- Details default shows run overview: planning/acceptance phases, active intents, tool activity, Pi native session state, queue counts, recent progress & next wake; no rebuild when unchanged, preserves directed supplementary drafts & read position.
- Adds per-intent pause, resume, priority & directed supplement. Independent cancel execution context, supplement persisted then via Pi native steer sent only to target session; manual pause not overridden by task-level resume or planner bypass.
- Assessment report completes with current-account-readable linked vulns, all independent review records, saved receipt excerpts & source links; original batch task behavior unchanged.

## 2026-11-15 · Deep Assessment Start/Resume & Full Task Pause

- Start/Resume unified to continue original Pi session; pause simultaneously cancels this assessment's planning & execution steps, clears auto-retry schedules, blocks late retries & background resume queue overriding manual pause.
- Fixed normal cancel incorrectly always recorded as unknown result: after resource cleanup or manual start, auto-reconcile by same task/step/session/tool terminal-state receipts. Cancelled calls retained as error receipts, not counted as successful evidence; remote-unconfirmed & no-reliable-receipt calls still require reconciliation.
- List & detail retain start/pause entries, pending-reconciliation state directly viewable with related steps & receipts; overview shows actual status & restart recovery settings, avoids misinterpreting historical path as currently executing. Original batch tasks unchanged.

## 2026-11-15 · Large-Scale Exploration Chain & Node Reading Fixes

- Fixed circular references collapsing entire node groups into single column; layout only avoids back-edge level computation, original nodes/edges/evidence preserved, same-level large node counts use compact layout.
- Added locatable graph minimap nav & relationship coloring; off-canvas or too-small node selection zooms to readable scale, auto-refresh preserves user view.
- Moved multi-target asset links into detail body collapsible section, avoids fixed action area squeezing body; switching dual-graph no longer inherits blank detail panel.

## 2026-11-15 · Deep Assessment Graph Reading Experience

- Tidied task title, graph toolbar & search spacing, fixed asset search focus border clipping & control crowding, added empty asset hint.
- Expanded node detail panel, supports drag-resize & in-page expand read; content organized by summary, execution notes, receipts & sources, refresh preserves scroll position & expand state.
- Asset nodes use field-style details, preserves original records & intent/evidence/vuln jump links; original batch task logic unchanged.

## 2026-11-15 · Deep Assessment Workspace & Archive

- Assessment detail becomes full workbench in main content area, retains deep links, vuln return & list filtering; expands graph canvas, supports collapse node details, preserves zoom position after refresh & view switches.
- Row-end provides start/resume, pause, detail & archive actions; archive preserves evidence & associations, filterable & restorable, restore doesn't auto-execute.
- Running or unknown-result tasks cannot be archived, archived tasks excluded from auto-recovery; original batch task logic unchanged.

## 2026-11-15 · Simplified New Deep Assessment Creation

- Changed allowed scope to "Additional Restrictions & Exclusions (optional)", acceptance criteria also marked optional, provides brief description & examples.
- Both empty falls back to full objective, explicitly filled content stays independent; save draft & original batch task behavior unchanged.

## 2026-11-15 · Deep Assessment Association Navigation Production Fixes

- Scheduled refresh preserves already-expanded independent review records & exploration graph source references, prevents return links disappearing during reading.
- Re-login after session expiry restores assessment deep link positioning & current account's new entry; batch task logic unchanged.

## 2026-11-15 · Deep Assessment Dual Graph & Intent Queue

- Reuses existing asset library for shared asset graph, links assessment assets, service endpoints & first-execution snapshots; exploration graph adds fact, vuln & source relationships.
- Steps extended to persistent intent queue, supports asset anchoring, priority, dependencies & status filtering; planning/acceptance each round uses new Pi native session, workers continue native resume & compression.
- Facts, vulns & asset changes trigger re-planning by persistent version, rejects stale plans & concluded findings; new changes can wake waiting tasks, manual pause stays paused.
- Assessment vuln registration binds this intent's original receipt, independent review from another intent, appends record & syncs vuln status; preserves old vuln links & original batch task behavior.

## 2026-11-14 · Deep Assessment Vulnerability Association

- Registered vulns auto-bind source assessment & step, vuln management grouped by assessment name, supports assessment name search & assessment ID filter; batch task ID, queue & grouping semantics unchanged.
- Assessment detail adds linked vuln entry; vuln detail jumps back to specific step & reproduction evidence, supports cross-page & refresh positioning.
- Backfills trusted source associations for existing records, validates vuln & assessment perms separately; deleting assessment preserves vulns & source snapshots.

## 2026-11-14 · Continuous Exploration & Graph Memory

- Deep assessment adds task time, cumulative tokens, planning rounds, total steps & cumulative segment caps; preserves usage stats & manual pause/stop. Old budget exhaustion records migrated to pause, directly continuable.
- Added interactive exploration graph, persists steps, observations, execution receipts, manual clues & Pi native compression summaries; cold history folded by reference, active dependencies re-expanded, supports node-based original text retrieval.
- Auto-saves state & periodic re-evaluation when no new progress, temporary model failure backoff then resume; existing task management unchanged.

## 2026-11-14 · Deep Assessment UI Unification

- Moved deep assessment entry below chat, main page uses full-row list, detail/create/budget adjustment unified as right-side drawers.
- Supports click overlay, Esc & close button to exit current drawer, preserves original batch task behavior.

## 2026-11-14 · Standalone Deep Assessment

- Added standalone deep assessment section, default 48-hour task window, persistent plans, evidence receipts, segmented resume, model failure backoff & restart recovery; existing batch task management unchanged.
- Reuses Pi native sessions, compression, Skills, tool search, structured tools & lifecycle interfaces; tool result unknown awaits reconciliation, phase end & budget exhaustion not reported as complete.
- Added isolation recovery tests, real Pi SDK mock model integration & standalone page browser regression. 48-hour real-target effectiveness pending acceptance, see [Deep Assessments](docs/zh-CN/deep-assessments.md).

## 2026-11-14 · Restore Batch Task Management

- Restored per v1.8.0: batch queue, create window & detail actions, removed target task & subsequent unified list/layout overhaul.
- Preserved deep assessment removal & PR #383 closed state; no deletion of existing tasks, sessions or historical data, no rollback of other module fixes.

## 2026-11-13 · Task Management

- Removed deep assessment module; closed upstream PR #383, retained generic auth & asset ownership fixes.
- Task management adds target task: persistent plans & dependencies, full Pi Agent steps, limited concurrency, result-triggered re-planning, in-task process retrieval, independent acceptance, pause/resume & supplementary direction.
- Preserves batch queue; target task created as draft, interrupted/blocked/budget-exhausted/completed shown separately.

## Unreleased

- Current task management restores batch queue logic, see `docs/zh-CN/task-management.md`.

### Added

- Personal context optimization unified on #399 Pi auto strategy, cleaned up #367 legacy summary/message/tool output budget overrides & helper request adapters. DeepSeek input savings, local service window detection & existing channel config compatibility continue handled by auto strategy.

- Default Agent runtime migrated to Pi 1.5.2: Go tool gateway continues handling roles, approvals, monitoring & evidence; chat & sub-agents connect to Pi. Added source-fingerprint-released Node Worker, streaming protocol, session recovery & native tool retrieval. Deployment requires Node.js >=22.19; removed Eino kernel, model adapters, bridging & all deps, runtime supports Pi only.

- Workflow switched to native DAG & versioned checkpoints, knowledge base switched to own docs/chunking/embedding/retrieval components. Old Eino Workflow checkpoints not directly recoverable by new version, complete or export old tasks before upgrade, see [Pi Migration Guide](docs/zh-CN/pi-runtime.md).

- Personal repo officially renamed to `Sycun/CyberStrikeAI`, original upstream contrib fork renamed to `Sycun/CyberStrikeAI-upstream-fork`. Added task intake, phase reporting & proactive clarification design research doc (not yet shipped as product feature).

- AI channels support custom HTTP headers, env vars & session ID placeholders; saved auth headers safely usable for connection tests, isolated audit identity from main channel request headers, custom headers don't follow cross-origin redirects.

- System settings adds proxy submenu, provides fixed egress, proxy pools, min switch interval & credential masking; config injected only into subsequent HTTP tool processes, doesn't affect Kali other tools or model APIs. `http-framework-test` adds optional proxy pool: supports static/structured proxy lists & vendor APIs, sticky/round-robin strategies, vendor failure static fallback, failure cooldown & bounded switching; only auto-replays GET/HEAD/OPTIONS, respects 429 Retry-After, switch failure returns response or error without falling back to direct connect. Includes bilingual guides & local HTTP/HTTPS/SOCKS5 regression tests (#357).

- Supports configuring single-agent, multi-agent, workflow & async task execution timeout via `agent.task_timeout_minutes`: unset defaults to 600 min, `0` = unlimited, negative = refuse load; resume preserves re-timer behavior, per-tool timeout still independent.

- Vuln list per-item download button adds format picker modal, supports Markdown & Word (.docx), Word download reuses vuln read perm & includes only selected vulns (#365).

- Added single-agent & multi-agent async chat APIs: returns task receipt on accept, client disconnect doesn't stop execution; supports per-user idempotent submit, persistent state & result query, explicit cancel & service restart interrupted state. Sync interface stays compatible.

- Startup auto-checks all project management tables against unified latest SQLite schema, creates missing tables, adds missing columns, no per-field migration list maintenance; preserves existing data & extra tables/columns, schema backfill failure rolls back & blocks startup. HITL & notification tables folded into unified init, historical vuln FK migration preserves extra columns/indexes/triggers & dependent records.

### Fixed

- Fixed WebShell bulk health check stuck in "checking" due to request build exception; uses connection's own ID to read saved credentials, restores button on check failure & continues processing other connections.

- Fixed audit Agent request failure against compat gateways lacking `thinking` field; supports independent compat profile, identifies default behavior by model & endpoint.

- Fixed known-official-OpenAI-models-supporting-`none` still using server default reasoning after reasoning disabled (#366): sends & retains explicit disable param by provider/endpoint/model, covers Planner & forced tool selection; preserves DeepSeek & third-party compat gateway behavior, clearly notes tools requiring Responses have calling restrictions.

- Prevents built-in admin lockout: refuses disable built-in `admin` or remove its system admin role, on failure preserves original profile/perms/session; UI disables corresponding actions in sync.

- Fixed asset management intel collection failing FOFA query by requesting unsupported `province` return field, unified to `region`; compat legacy form/API field aliases, preserves imported asset province, corrects intel field preset to `asn/org`.

- Fixed single-agent, multi-agent, role workflow & batch tasks misclassifying downstream call timeout as whole-task timeout: only task-context own deadline expiry marks task timeout, downstream failures preserve original diagnosis; total limit & existing retry strategy unchanged.

- C2 Profile & WebShell delete non-existent returns 404, DB failure returns generic 500 message, no longer exposes SQL errors; vuln & batch task list no-match returns `[]` uniformly, added HTTP contract regression tests.

- Fixed multi-user editing intercept rules with stale draft overwriting others' changes: same version only one save succeeds, conflict preserves draft & prompts refresh; API save must carry read-time ETag/If-Match.

- Fixed platform role update/delete logging out all users: only revokes sessions of affected role members; name, description & equivalent permission set updates keep sessions valid.

- Fixed Russian & other long copy overflowing dashboard status cards, risk badges & queue labels; sidebar & risk names full wrap, layout adapts to card available width.

- Self-update now strictly validates recovery record, State, commit & binary pairing before rewriting files; rejects missing/duplicate/contradictory evidence, preserves recoverable state.

- Editing stopped external MCP no longer accidentally starts connection; start/stop, config edit & app restart maintain consistent start/stop state.

- Login password visibility button changed to in-field eye icon, unified input dimensions, supports keyboard focus, 44px touch target, CJK/English/Russian accessible labels & light/dark themes.