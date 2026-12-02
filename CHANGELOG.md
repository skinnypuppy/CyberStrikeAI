# Changelog

## 2026-12-02 · v1.8.3 容器化部署、Pi 1.7 运行时升级、插件平台与图谱/验收增强

- **Docker / Docker Compose 双档位容器部署与 GHCR 多架构发布**：新增多阶段 `Dockerfile`（默认 `slim` 轻量版与 `--target kali` 全量安全工具增强版）、`docker-compose.yml`、`.env.example` 与容器启动/健康检查脚本，支持 `linux/amd64` 与 `linux/arm64` 自动构建推送 GHCR；通过配置目录挂载与符号链接规避单文件 bind-mount 原子写 `EBUSY`，镜像升级时自动同步 `config.yaml` 版本号；新增 `CYBERSTRIKE_CONTAINER` 容器模式识别与 `CYBERSTRIKE_HTTP` 环境变量开关，拦截容器内源码重编译并在「更新状态」页给出镜像升级指引。
- **Pi 1.7.0 运行时升级、热进程池与网络韧性增强**：升级 Pi SDK 至 `1.7.0`（`undici` `8.12.4`），统一技能加载至原生 `loadSkills`，移除旧 LLM 客户端冗余路径并支持宿主工具返回原生图片块与 QuickJS-WASI `codemode` 批量编排；引入严格取消隔离的 Pi Worker 热进程池复用，升级宿主文件/编辑/`glob`/`grep` 流式边界与图片读取回执；修复分片后量子 TLS `ClientHello`、握手 `ECONNRESET`、过期 Fake-IP DNS 与失效本地代理导致的模型连接失败，新增 IPv4 / TLS 1.2 / 直连回退。
- **深度测评交互式 DAG 图谱、成果溯源与验收自动关联加固**：恢复并升级深度测评探索图与项目资产关系交互式有向无环图（DAG），支持已记录漏洞/发现的链路溯源与关联成果聚焦；修复零意图规划空转、未关联声明目标提取与经典对话沉淀资产同步至项目范围；`Plan-Execute` 编排器轮次预算对齐 `max_iterations` 并在触顶时保留阶段产出；支持 Agent 生命周期内自动绑定验收证据，并将 `GET /deep-assessments/:id/acceptance` 与阶段报告改为纯只读，无模型关键词匹配降级为「待人工复核」，自动关联拒绝失败回执、扩大窗口至 100 条事实并补充 30 秒限流与取消保护。
- **插件能力平台（Plugin Hub）**：新增插件能力平台与市场目录管理（默认精选保留 ARTEX，支持自定义新增、删除与恢复目录项），提供嵌入式 WebUI 端口/主机代理、统一受控 LLM 网关、驱动修复指引、故障诊断、一键移交 CSAI Agent 排障及 Docker 不可用时的异常容器插件卸载能力。
- **系统设置、一键更新分支切换与前端性能治理**：控制台支持新建与删除模型通道，增加视觉模型与知识库 GUI 快捷配置入口；「一键更新」支持拉取远端分支列表并选择/切换目标分支；全局透传 `GET` 请求 `AbortSignal`，消除历史长会话全量加载卡顿、轮询活锁与跨页切换 HTTP 阻塞，并在聊天工作台顶部恢复活跃任务状态栏。

## 2026-12-01 · English Translation — Final Fixes & Completion

Final cleanup pass on the English translation track (`i18n/english-translation`):

- **Fixed page crashes:** added missing `roleDescription` import to the platform-rbac page (caused a `ReferenceError` that crashed the whole page); passed `t` as a prop to `GraphPreview` in the workflows detail drawer (module-level component lacked access to i18n); added missing `nodeTypeLabel` import from workflows helpers (caused a build-time crash in the workflow form).
- **Replaced remaining hardcoded frontend strings:** info-collect preset buttons, example labels, page description, empty-state hints, and project placeholder now use `t()` with translated fallback keys (e.g. `infoCollect.preset.*`, `infoCollect.example.*`); added `rbac.roleDeleted`, `rbac.userDeleted`, `rbac.assignmentDeleted`, `rbac.yes`, `rbac.no`, `rbac.passwordMinLength` across all four locale files.
- **Corrected locale data:** `zh-CN.roleNames` values were set to English; restored Chinese values; fixed `ru-RU`/`ar-SA` builtin system-role names to proper Russian/Arabic; added `rbac.yes`/`rbac.no`.
- **Rebuilt** the `web/static/app` frontend bundles and verified build success.

### Known remaining hardcoded Chinese (backend-authored data; requires backend-side work, out of scope for this frontend pass)

- MCP tool descriptions (e.g. C2 tool descriptions like “获取 C2 事件”) come from backend API responses; frontend `t()` cannot translate server-generated data.
- System settings category names (e.g. “Agent 工作区”, “工具输出缓存”) and audit-log messages (e.g. “登录成功”) are backend-authored.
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