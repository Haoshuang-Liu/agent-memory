# 个人会话后端回归测试 · 2026-12-14

本轮 858 项，853 项通过，5 项跳过，0 项失败。共 63 个测试文件，User 模块 24 项。在线模型仅用测试替身验证调用边界。

复测命令为 `TMPDIR=/private/tmp pnpm test`。

| 模块 | 用例 | 通过 | 跳过 | 失败 |
|---|---:|---:|---:|---:|
| agent | 99 | 99 | 0 | 0 |
| demo | 153 | 153 | 0 | 0 |
| domain | 79 | 79 | 0 | 0 |
| extraction | 56 | 55 | 1 | 0 |
| integration | 11 | 11 | 0 | 0 |
| profile | 50 | 49 | 1 | 0 |
| providers | 51 | 50 | 1 | 0 |
| retrieval | 159 | 159 | 0 | 0 |
| scripts | 1 | 0 | 1 | 0 |
| storage | 134 | 134 | 0 | 0 |
| update | 41 | 40 | 1 | 0 |
| user | 24 | 24 | 0 | 0 |

## user


### tests/user/backend.test.ts

- 通过 · 个人会话保存完整轮次，指令可重放，刷新后解密，只读和其他账号不可写入或串读
- 通过 · 偏好分析在返回后完成，原文来自用户，模型回复和笔记不参与候选生成
- 通过 · 加密持久化与版本控制，禁止指定其他主体或未授权企业
- 通过 · 只读主体不能写入，系统主体不能读取个人记录
- 通过 · 无模型时完成规则建议与跨会话记忆，不伪造在线回答
- 通过 · 模型分析并发时不会覆盖已提交的变更
- 通过 · 模型只提供有原文依据的候选，异常或伪造回退，临时偏好不调用模型
- 通过 · 通过实际本机工作台 HTTP 服务完成建议、确认和读取，不依赖企业模型
- 通过 · 首轮只推荐，逐个确认后才写入，临时或否定语句不形成建议

### tests/user/home.test.ts

- 通过 · 个人工作台默认收起企业面板，支持手动展开
- 通过 · 新员工首问出现确认按钮，确认后画像更新且无需 LLM

### tests/user/personal.test.ts

- 通过 · learns repeated questions but respects temporary and removed topics
- 通过 · personal demo applies new focus and archives a checklist
- 通过 · personal demo derives roles without labels and leaves cold start blank
- 通过 · personal demo handles explicit updates and temporary instructions
- 通过 · personal demo keeps work personal and tracks completion
- 通过 · personal demo ranks the same company differently, keeping evidence aligned
- 通过 · 升级旧样例时保留追加的个人提问并更新样例摘录
- 通过 · 按账号续聊 仅从当前会话追问，重载后继续并转待办
- 通过 · 按账号续聊 载入所有样例，保留发言顺序，按日期倒序且新员工为空
- 通过 · 用户摘要 combines role, repeated discussions and preferences without writing a new entry
- 通过 · 用户摘要 does not learn from assistant statements
- 通过 · 用户摘要 refreshes from current memory and does not infer preferences from a job title
- 通过 · 财务与交易历史绑定各自的企业档案

## agent


### tests/agent/cli.test.ts

- 通过 · checks trusted CLI authorization before inbox bytes and runs valid import and read-only query
- 通过 · runs governed CLI profile and synthesis commands with pre-authorization, outbound denial and zero formal writes

### tests/agent/embedding-config.test.ts

- 通过 · trusted embedding provider configuration fails closed for missing cloud configuration and allows an independent vector generation label
- 通过 · trusted embedding provider configuration keeps the existing private provider configuration path
- 通过 · trusted embedding provider configuration never creates a cloud provider or sends a request when outbound is disabled
- 通过 · trusted embedding provider configuration preserves the legacy private-Qwen path when only old local environment fields remain
- 通过 · trusted embedding provider configuration rejects ambiguous host and cloud environment configuration before any cloud request
- 通过 · trusted embedding provider configuration requires explicit trusted DashScope selection when cloud environment variables are present without a private provider
- 通过 · trusted embedding provider configuration selects DashScope only when the trusted host explicitly selects it

### tests/agent/final-review-remediation.test.ts

- 通过 · binds research recovery to the exact ordered citation mapping and rejects read-only recovery
- 通过 · keeps ordinary research questions auxiliary during Extraction while accepting trusted human feedback

### tests/agent/http-security.test.ts

- 通过 · workbench HTTP request guard accepts a same-origin browser GET without Origin when Fetch Metadata says same-origin
- 通过 · workbench HTTP request guard accepts an exact local origin, host, JSON request and session token
- 通过 · workbench HTTP request guard rejects a GET without Origin when Fetch Metadata is cross-site
- 通过 · workbench HTTP request guard rejects a GET without Origin when Fetch Metadata is same-site
- 通过 · workbench HTTP request guard rejects a GET without Origin when Fetch Metadata is undefined
- 通过 · workbench HTTP request guard rejects missing Origin on a write before business handling
- 通过 · workbench HTTP request guard rejects missing token
- 通过 · workbench HTTP request guard rejects non-JSON write requests
- 通过 · workbench HTTP request guard rejects null Origin before business handling
- 通过 · workbench HTTP request guard rejects wrong Host before business handling
- 通过 · workbench HTTP request guard rejects wrong Origin before business handling
- 通过 · workbench HTTP request guard rejects wrong token

### tests/agent/http-server.test.ts

- 通过 · local workbench HTTP server aborts the request signal and returns 504 when a route exceeds its deadline
- 通过 · local workbench HTTP server accepts browser same-origin GET metadata without an Origin header
- 通过 · local workbench HTTP server blocks foreign origins before dispatching application handlers
- 通过 · local workbench HTTP server does not expose runtime or file details in internal failures
- 通过 · local workbench HTTP server limits concurrent route handlers
- 通过 · local workbench HTTP server listens on loopback and returns a fresh same-origin session token
- 通过 · local workbench HTTP server preserves 413 for oversized session bootstrap requests
- 通过 · local workbench HTTP server propagates a browser disconnect to the route AbortSignal
- 通过 · local workbench HTTP server rejects a GET without Origin or same-origin Fetch Metadata
- 通过 · local workbench HTTP server rejects malformed JSON and oversized bodies before dispatch
- 通过 · local workbench HTTP server reports missing bearer authorization as HTTP 403 and FORBIDDEN consistently
- 通过 · local workbench HTTP server responds safely to an exception-throwing absolute request URL

### tests/agent/pi-deepseek-chat.test.ts

- 通过 · uses a Pi session without executable tools and keeps the DeepSeek key in the provider boundary

### tests/agent/profile-synthesis.test.ts

- 通过 · Agent Profile / Synthesis request contract boundaries accepts valid current and historical requests and rejects caller-supplied privilege or runtime fields
- 通过 · AgentRuntime CompanyProfile integration (real Storage + Retrieval + Profile) generates current and historical as_of profiles with 0 model calls, allowModelOutbound=false, and strict zero formal writes
- 通过 · AgentRuntime CompanyProfile integration (real Storage + Retrieval + Profile) handles empty company profile gaps, enforces entrance order (User -> Auth -> Input -> Closed), and preserves Retrieval PARTIAL/ERROR verbatim
- 通过 · AgentRuntime CompanySynthesis integration (governed outbound + citation integrity + zero writes) enforces outbound policy, missing provider, schema finite retry, and PARTIAL/ERROR/NO_MATCH preservation
- 通过 · AgentRuntime CompanySynthesis integration (governed outbound + citation integrity + zero writes) generates current and historical as_of synthesis, blocks cross-company/wrong-version/unknown citations, never enters Extraction/Update/Writer, and makes zero formal writes
- 通过 · PR #15 review remediation: result identity, error passthrough, auth isolation, closed precedence, and failure observability passes through FORBIDDEN, error.message, and retryable verbatim (T04-T05), isolates AuthContext from mutation (T06), and enforces closed precedence (T07)
- 通过 · PR #15 review remediation: result identity, error passthrough, auth isolation, closed precedence, and failure observability rejects mismatched company_id, as_of, or request_id on OK and PARTIAL results (M-01, T01-T03) and records validated as_of on failures (m-01)

### tests/agent/query-workflow.test.ts

- 通过 · answers an as_of question from the published historical Memory version and its old source
- 通过 · answers through real Read Retrieval with a source citation bound to Memory version
- 通过 · does not turn a saved research question into independent source evidence after Memory invalidation
- 通过 · injects real Writer status observations from the selected current and historical versions
- 通过 · keeps each Memory local S1 marker in a distinct request citation namespace

### tests/agent/review-remediation.test.ts

- 通过 · allows different companies to make decisions concurrently
- 通过 · does not ADD when a queued publication recovery false
- 通过 · does not ADD when a queued publication recovery true
- 通过 · keeps independent same-company matters separate while serializing decisions
- 通过 · releases the company decision gate after Update model failure
- 通过 · reports published Memory as receipt-pending and stops later candidates when event lookup fails
- 通过 · scopes generated commit IDs by trusted company and actor
- 通过 · serializes same-company decisions across requests before either can ADD twice

### tests/agent/runtime.test.ts

- 通过 · does not approve an independent risk without a trusted StateApprover
- 通过 · does not call the Update model when an explicit old target is missing
- 通过 · does not extract an unparsed PDF with no usable chunks
- 通过 · does not publish a fact sourced only from an assistant Context message
- 通过 · fails closed when model use is denied or no provider is configured
- 通过 · gates authorization and outbound policy before source IO or model calls
- 通过 · keeps a valid candidate and extraction failure together in a partial batch report
- 通过 · keeps the exact commit payload after an uncertain publication and resumes it after restart
- 通过 · processes two candidates serially so the second comparison sees the first publication
- 通过 · publishes an independently sourced risk only with trusted admission
- 通过 · rejects another company source before invoking the extraction model
- 通过 · reretrieves and reproposes after a confirmed version conflict
- 通过 · retains a published Memory identity when embedding indexing is pending
- 通过 · updates a trusted business subject across reporting periods through real comparison
- 通过 · uses real source, extraction, retrieval, update and writer for ADD

### tests/agent/source-fallback.test.ts

- 通过 · reports document FTS binding loss rather than claiming a complete absence
- 通过 · uses verified original Document evidence only after Memory NO_MATCH

### tests/agent/workbench-host-config.test.ts

- 通过 · trusted workbench host config defaults model outbound off and derives the permitted company list from trusted config
- 通过 · trusted workbench host config rejects request-shaped secrets and malformed trust configuration

### tests/agent/workbench-read-integration.test.ts

- 通过 · uses real AgentRuntime for an authorized profile read with outbound disabled

### tests/agent/workbench-workflows.test.ts

- 通过 · trusted Agent workbench routes does not guess a first-turn company when its text matches no trusted directory entry
- 通过 · trusted Agent workbench routes keeps an unqualified follow-up bound to its current trusted company
- 通过 · trusted Agent workbench routes maps a valid query to AgentRuntime without exposing trusted AuthContext in the request
- 通过 · trusted Agent workbench routes preserves explicit business filters through the HTTP route
- 通过 · trusted Agent workbench routes rejects an unauthorized company before any runtime call
- 通过 · trusted Agent workbench routes rejects an unresolved or ambiguous first-turn company without calling AgentRuntime
- 通过 · trusted Agent workbench routes rejects company event and source reads before Runtime for unauthorized companies
- 通过 · trusted Agent workbench routes rejects duplicate Memory detail query parameters: ?as_of=2025-06-01T00%3A00%3A00.000Z&as_of=2026-06-01T00%3A00%3A00.000Z
- 通过 · trusted Agent workbench routes rejects duplicate Memory detail query parameters: ?version=1&version=2
- 通过 · trusted Agent workbench routes rejects duplicate as_of query parameters on the events route
- 通过 · trusted Agent workbench routes rejects duplicate as_of query parameters on the profile route
- 通过 · trusted Agent workbench routes rejects duplicate as_of query parameters on the sources route
- 通过 · trusted Agent workbench routes rejects mentioning two companies in a bound session before AgentRuntime
- 通过 · trusted Agent workbench routes rejects multi-company first-turn requests until citation namespaces are available
- 通过 · trusted Agent workbench routes rejects switching company in a bound session before AgentRuntime
- 通过 · trusted Agent workbench routes requires trusted read capability for the company directory
- 通过 · trusted Agent workbench routes resolves a new session for company B from the trusted directory
- 通过 · trusted Agent workbench routes resolves exactly one company from the trusted directory for a first turn
- 通过 · trusted Agent workbench routes returns INVALID_INPUT for malformed encoded company or Memory path segments
- 通过 · trusted Agent workbench routes routes a valid Memory path to the trusted inspection service
- 通过 · trusted Agent workbench routes routes company history and source catalog reads with the requested cutoff
- 通过 · trusted Agent workbench routes routes trusted source resolution through AgentRuntime
- 通过 · trusted Agent workbench routes uses only the server authorized company and never accepts browser AuthContext

## demo


### tests/demo/http-workbench-services.test.ts

- 通过 · HTTP WorkbenchServices binds a new-session B result to B in the trusted directory
- 通过 · HTTP WorkbenchServices binds first-turn result identity to the trusted company directory
- 通过 · HTTP WorkbenchServices does not invoke synthesis on automatic page load and only posts after an explicit request
- 通过 · HTTP WorkbenchServices keeps PARTIAL formal Profile memories aligned with source_memories while exposing all verified historical snapshots for filters
- 通过 · HTTP WorkbenchServices loads a company-scoped Memory version from the backend and preserves its event chain
- 通过 · HTTP WorkbenchServices loads the trusted backend profile and builds a real read-only profile view
- 通过 · HTTP WorkbenchServices maps HTTP 401 to the correct workbench status
- 通过 · HTTP WorkbenchServices maps HTTP 415 to the correct workbench status
- 通过 · HTTP WorkbenchServices maps real source catalog entries and rejects cross-company source rows
- 通过 · HTTP WorkbenchServices never reports manual edits or verification as successful
- 通过 · HTTP WorkbenchServices obtains a same-origin token and maps research status and citations
- 通过 · HTTP WorkbenchServices preserves PARTIAL and NO_MATCH retrieval metadata on an Agent turn without converting it to OK
- 通过 · HTTP WorkbenchServices preserves PARTIAL event history when exporting a valid Profile response
- 通过 · HTTP WorkbenchServices preserves PARTIAL research status, underlying NO_MATCH retrieval status, and source-only citation identity
- 通过 · HTTP WorkbenchServices preserves an outbound-denied Agent turn as FORBIDDEN instead of a successful answer
- 通过 · HTTP WorkbenchServices preserves official Profile information gaps as limitations in the mapped view and export
- 通过 · HTTP WorkbenchServices preserves structured HTTP authorization errors for the company search result
- 通过 · HTTP WorkbenchServices rejects a Memory detail whose selected version conflicts with the verified event snapshot
- 通过 · HTTP WorkbenchServices rejects a malformed HTTP research response: OK with error
- 通过 · HTTP WorkbenchServices rejects a malformed HTTP research response: duplicate citation IDs
- 通过 · HTTP WorkbenchServices rejects a malformed HTTP research response: long-term answer with partial retrieval
- 通过 · HTTP WorkbenchServices rejects a malformed HTTP research response: mismatched nested error status
- 通过 · HTTP WorkbenchServices rejects a malformed HTTP research response: non-positive Memory version
- 通过 · HTTP WorkbenchServices rejects a malformed HTTP research response: source evidence answer with successful retrieval
- 通过 · HTTP WorkbenchServices rejects a malformed HTTP research response: unbound answer marker
- 通过 · HTTP WorkbenchServices rejects a malformed HTTP research response: unknown SourceRef discriminator
- 通过 · HTTP WorkbenchServices rejects a malformed HTTP research response: unknown answer kind
- 通过 · HTTP WorkbenchServices rejects a malformed HTTP research response: unknown status
- 通过 · HTTP WorkbenchServices rejects a malformed HTTP research response: wrong company
- 通过 · HTTP WorkbenchServices rejects a resolved source whose evidence bytes or availability time differ from the verified catalog
- 通过 · HTTP WorkbenchServices rejects future events and source segments beyond the requested historical cutoff
- 通过 · HTTP WorkbenchServices rejects multi-company turns in the adapter before HTTP dispatch
- 通过 · HTTP WorkbenchServices requires a unique trusted company name on a first turn and avoids the Agent request when none matches

### tests/demo/interaction.test.ts

- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions aborts hung POST upload and hung GET poll request on per-request timeout and applies polling backoff
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions attaches optional company_id to FormData only when a company is selected
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions auto-captures new research info into an immutable pending version with inline diff in right panel
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions cancels in-flight Demo updating trace AND pending Agent request when switching company under latest mode (R4-01)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions clears source filter, selected source, and anchor highlight across as_of, session, Agent company switch, and startChat (PR19 Major-01)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions clears stale recalled memories when final result explicitly returns empty recall arrays (R4-04)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions completes Turn 1 inline diff cleanly even when Turn 2 is sent while Turn 1 is still in updating stage (M-01)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions disables input during upload and aborts in-flight fetch on unmount
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions downloads actual Markdown bytes with version, source anchors, gaps and synthetic labels
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions drives production Agent stages solely via onStage without demo timer overwrite and tolerates partial stage payloads (Round-3 Major-02)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions dynamically reveals concrete recalled memories during generation, collapsible -/+ diff without approval button, and collapses earlier turns
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions enforces timeout and unmount abort even when response headers arrive but body res.json() stalls on /api/pdf/markdown
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions fetches /api/pdf/markdown when cache_hit omits inline markdown and supports user cancel during upload (N-03)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions filters sources by document vs context with accurate counts, renders context trust banner, and shows clean empty state without leaking documents
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions governs context trust strictly by structural role, separates available_at from published_at under as_of, and rejects unknown source_kind (PR19 Major-02, Major-03, Minor-01)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions guards async memory detail lookups against out-of-order responses and prevents rejected runAgentTurn from locking input (Major-04, Major-05)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions handles HTTP 400, JSON/HTML 413, JSON/HTML 429, and non-JSON 502 proxy errors gracefully
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions handles a single conversation turn involving MULTIPLE companies and auto-opens right panel with switcher pills
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions highlights invalidated rumor status (INVALIDATE) in chat instead of stateless RAG fallback
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions immediately clears stale latest-cutoff data while async historical as_of bundle is loading (Blocker-01)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions invalidates in-flight latest-cutoff detail AND Agent requests when switching to historical as_of (Round-3 Blocker-01)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions locks composer during handleStartChatForCompany, drives production onStage, and appends interleaved turns without overwrite (R4-03)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions opens Enterprise Memory Library as a 6-company card wall, drills into detail with inline synthesis (no separate tab), and returns back
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions polls a 202 background job through processing to completed and fetches decoupled Markdown via /api/pdf/markdown
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions preserves PARTIAL profile data alongside warning banner instead of collapsing to empty state (Major-03)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions preserves new turn busy lock when an earlier stale turn ignoring AbortSignal resolves late (R4-02)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions preserves profile when synthesis rejects, shows warning in empty fallback, propagates PARTIAL in startChat & manual edit (Round-3 Major-03)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions prevents out-of-order handleStartChatForCompany from stealing panel focus from the newer session (Major-04)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions rejects [S01] / frontmatter in MemoryDetailDrawer, blocks editing invalidated memories, and displays synthetic source labels (N-01, N-02, M-06)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions renders FLAG_DISPUTE and INVALIDATE accurately in TurnMemoryTraceCard via injected WorkbenchServices (M-02, M-03)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions renders home screen with pinned right memory panel in clean empty state and supports manual collapse/expand
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions resets tracking_status when switching edit_intent away from status_change in MemoryDetailDrawer (Round-3 Major-01)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions reuses existing dataset Markdown immediately when an already-indexed PDF is uploaded
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions sets inert/aria-hidden on hidden mobile sidebar and manages focus on open/close (N-04)
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions shows company card load failures instead of presenting an empty company directory
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions shows detail read failure outside the drawer and clears the unverified record
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions single-flights synthesis and ignores a response after the selected historical context changes
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions stops polling on missing job_id, expired 404, failed job, unknown status, or poll timeout
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions supports manual immutable editing in MemoryDetailDrawer and preserves v1 historical evidence
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions surfaces live chat capture under 对话来源 and resets incompatible source filter on repeated anchor jumps
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions switches global as_of historical cutoff and replays historical memory states in focused library
- 通过 · Minimalist Chat-first + Focused Enterprise Memory Library V1.3 interactions switches right panel to 星澜光电装备 with inline 6th-category synthesis inside 印象 (no standalone 综合 tab)

### tests/demo/memory-library-filter.test.ts

- 通过 · deterministic Memory library filters matches normalized keywords and status against the selected snapshot without changing company scope
- 通过 · deterministic Memory library filters shows invalidated records only when lifecycle filters include them

### tests/demo/pr24-rectification.test.ts

- 通过 · PR #24 Round-1 Rectification Regression Suite binds follow_up_focus citations strictly from explicit basis_memories and never guesses by index (Major 3)
- 通过 · PR #24 Round-1 Rectification Regression Suite blocks historical v2 prose smuggling citing v1, enforces changed_at <= generated_at, and rejects empty basis_memories (Blocker 1)
- 通过 · PR #24 Round-1 Rectification Regression Suite displays data_incomplete risk warning in Right Panel even when status=OK and partialWarning is absent (Major 6)
- 通过 · PR #24 Round-1 Rectification Regression Suite handles overlapping terms, regex metacharacters, XSS payloads, and conflicting tones deterministically (Minor 5)
- 通过 · PR #24 Round-1 Rectification Regression Suite invalidates curated_syntheses across auto-ADD, auto-UPDATE, manual edit, and manual verification (Major 2)
- 通过 · PR #24 Round-1 Rectification Regression Suite preserves closed semantic statuses (已完成 / 已化解 / 已终止) in prose mode (Minor 2)
- 通过 · PR #24 Round-1 Rectification Regression Suite rejects invalidated basis memories at load time and falls back cleanly at runtime (Major 1)
- 通过 · PR #24 Round-1 Rectification Regression Suite rejects single-stage chains, prevents dense-graph duplicate risk chains, and separates isolated vs otherConnected counts (Major 4, Minor 1)
- 通过 · PR #24 Round-1 Rectification Regression Suite renders adjacent stage connector ONLY when real edge connects those adjacent stages, distinguishes cross-topic edge count, supports keyboard Enter, and falls back on empty graph
- 通过 · PR #24 Round-1 Rectification Regression Suite resets memSearch on session switcher company change with proper ARIA and exposes invalidated filter in Right Panel (Minor 3, Minor 4)
- 通过 · PR #24 Round-1 Rectification Regression Suite rolls back multi-version memories to <= as_of instead of dropping them (Major 5)

### tests/demo/search.test.ts

- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries conforms all synthetic snapshots to V1.3 temporal formats, category/type pairs, and [Sn] rules (M-06, N-02, N-05)
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries detects multiple companies in a single turn and recalls memories across both
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries enforces as_of cutoff on both document-level and segment-level source resolution (M-05)
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries enforces expected_version, evidence-backed verification, non-corroborate subtype, and edit validation (M-04, N-02)
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries excludes invalidated memories from current profile and replays historical states via as_of
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries never classifies risk_status=null as closed in 6th-category synthesis (Major-01)
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries preserves partial results and explicit error warnings in multi-company & PARTIAL retrieval (Major-03)
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries prevents ALL future info leaks in 6th-category synthesis across Xuyang, Qinghe, and Xinglan historical cutoffs (B-01)
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries prevents closed risk false-flagging, isolates invalidated rumor without MEM-001 collision, and returns EVT-004
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries provides 6 distinct synthetic BSE-style companies and all 41 frozen V1.3 topics
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries rejects invalid report_period with INVALID_INPUT instead of silent NO_MATCH (M-03, M-06)
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries returns explicit memory_gap instead of stateless RAG document fallback when topic has no memory
- 通过 · V1.3 DemoMemoryClient contract alignment & pure Long-Term Memory boundaries separates generated_at from historical as_of and safely escapes exported Markdown (N-08, N-09)
- 通过 · synthetic presentation data (backwards-compatible facade) matches natural-language example questions without matching unrelated topics
- 通过 · synthetic presentation data (backwards-compatible facade) resolves every historical and current evidence anchor to a synthetic source
- 通过 · synthetic presentation data (backwards-compatible facade) retains explicit topic and verification constraints even when no results remain

### tests/demo/simulation-loader.test.ts

- 通过 · Local-only simulation JSON loader & strict V1.3 contract validation blocks future after_snapshot leakage in DemoMemoryClient.listMemoryEvents even on tampered in-memory datasets
- 通过 · Local-only simulation JSON loader & strict V1.3 contract validation enforces 【虚构材料】 prefix in Library UI and Markdown export for synthetic companies even with spoofed real source_note (Blocker-1)
- 通过 · Local-only simulation JSON loader & strict V1.3 contract validation never lets free-text synthetic_note bypass synthetic or unknown provenance labeling (Blocker-1)
- 通过 · Local-only simulation JSON loader & strict V1.3 contract validation rejects unsupported schema_version, illegal frozen enums, broken refs, and temporal/version inconsistencies (Major-2)
- 通过 · Local-only simulation JSON loader & strict V1.3 contract validation validates V1.3 frozen schema, enforces newest-first versions, and preserves board_tag intact
- 通过 · Local-only simulation JSON loader & strict V1.3 contract validation validates curated_syntheses latest-only policy, enforces changed_at <= generated_at, and invalidates on live mutation

### tests/demo/visualizations.test.ts

- 通过 · V1.3 pure visualization metrics and temporal isolation builds layered provenance trace graph honoring invalidated exclusion, synthesis boundary, and as_of
- 通过 · V1.3 pure visualization metrics and temporal isolation clamps tall popover vertically & horizontally inside viewport bounds (Minor-03)
- 通过 · V1.3 pure visualization metrics and temporal isolation computes Phase 2 heatmap matrix, 41-topic puzzle grid, and evolution swimlanes strictly under as_of
- 通过 · V1.3 pure visualization metrics and temporal isolation computes multi-company wall metrics safely including empty-directory fallback
- 通过 · V1.3 pure visualization metrics and temporal isolation computes source trust layering and live memory map hit highlights strictly under as_of
- 通过 · V1.3 pure visualization metrics and temporal isolation enforces exact (memory_id, version) matching for 6th-category synthesis citations (Major-02)
- 通过 · V1.3 pure visualization metrics and temporal isolation excludes data_incomplete (PARTIAL) companies from formal coverage averages in wall & matrix metrics (Major-01)
- 通过 · V1.3 pure visualization metrics and temporal isolation handles large-scale 41-memory / 20-source / 60-event SVG layout stress deterministically
- 通过 · V1.3 pure visualization metrics and temporal isolation keeps verification breakdown strictly orthogonal to active risks and invalidated count
- 通过 · V1.3 pure visualization metrics and temporal isolation orders timeline chronologically and defends against post-as_of event leakage
- 通过 · V1.3 pure visualization metrics and temporal isolation resolves related memory chips strictly within as_of-visible candidates
- 通过 · Workbench visualization UI interactions aggregates same-day batch evolution events into ONE milestone per calendar date with <= as_of isolation
- 通过 · Workbench visualization UI interactions builds Attention Spotlight and Bilateral Company Topic Relation Map strictly under as_of
- 通过 · Workbench visualization UI interactions classifies missing synthesis memory_id citations as reason === "unavailable" without wiring edges
- 通过 · Workbench visualization UI interactions clusters real related_memory_ids into <= as_of Core Causal Chains ordered from foundation to impact to outcome
- 通过 · Workbench visualization UI interactions cross-filters Level 2 profile cards from the overview card including invalidated archive shortcut
- 通过 · Workbench visualization UI interactions displays data_incomplete independently of risk_count and separates PARTIAL companies in UI (Major-01, Minor-01)
- 通过 · Workbench visualization UI interactions enforces orthogonal verification, risk, tracking, and lifecycle semantics in Executive Brief, Dossier badges, and Milestone Tracks (Major-1)
- 通过 · Workbench visualization UI interactions groups batch same-day events into single date milestones on EvolutionTimelineRail and syncs day-strip + list filter
- 通过 · Workbench visualization UI interactions handles production read-only mode with null synthesis cleanly inside ProvenanceTraceGraph
- 通过 · Workbench visualization UI interactions keeps tracking_status=null out of closed archive, labels AI synthesis follow-ups, and filters eventPresetCacheRef at historical as_of (Round-2 Minors & Cache)
- 通过 · Workbench visualization UI interactions links Level 1 matrix row hover to company card wall, integrates Level 2 dossier/topic map, and collapses synthesis on chart tabs
- 通过 · Workbench visualization UI interactions renders 4th tab ProvenanceTraceGraph with scope/invalidated toggles and drawer related-memory jumps
- 通过 · Workbench visualization UI interactions renders Phase 2 full-library visualizations: heatmap drill-down, donut ring, 41-topic puzzle, evolution swimlanes, and sources trust bar
- 通过 · Workbench visualization UI interactions renders horizontal evolution timeline synced with diff pane and respects historical as_of cutoff
- 通过 · Workbench visualization UI interactions renders reference-style Executive Brief, horizontal AsOf timeline bar, key milestone stage track, and default-collapsed archive
- 通过 · Workbench visualization UI interactions resets evolution actionFilter when switching companies (Minor-02) and supports keyboard focus tooltips with aria-describedby (Minor-03)
- 通过 · Workbench visualization UI interactions shows live memory constellation in Right Panel activity, reuses charts across right tabs, and renders drawer micro-chain
- 通过 · Workbench visualization UI interactions strictly hides future as_of presets, titles, and descriptions in historical replay across Library and Right Panel (Blocker-2)
- 通过 · Workbench visualization UI interactions supports ARIA grid/tablist keyboard navigation, reduced-motion scroll, and right panel actionFilter reset (Minor-7)
- 通过 · Workbench visualization UI interactions supports Level 1 overview strip quick filters and card mini coverage bars
- 通过 · Workbench visualization UI interactions supports keyboard focus tooltips & Enter activation on LiveMemoryActivityVisual write-track SVG nodes
- 通过 · Workbench visualization UI interactions surfaces stale synthesis citations without false linking in ProvenanceTraceGraph UI (Major-02)
- 通过 · Workbench visualization UI interactions transparently surfaces mixed valid + invalidated synthesis citations in UI & tooltip without wiring invalidated edge (Major-03)

### tests/demo/vite-isolation.test.ts

- 通过 · Production read-only mode & dev-only local loader isolation (Major-3) completely eliminates DemoMemoryClient and demo-data.ts from read-only production builds (Round-2 Major-2)
- 通过 · Production read-only mode & dev-only local loader isolation (Major-3) enforces loopback-only access, server-only env vars, realpath containment, and clear error status
- 通过 · Production read-only mode & dev-only local loader isolation (Major-3) only registers localSimulationDevPlugin in serve + demo mode (never local read-only or build)
- 通过 · Production read-only mode & dev-only local loader isolation (Major-3) requires explicit mode for production builds and never silently falls back to Demo

### tests/demo/workbench-capability-gating.test.ts

- 通过 · production workbench capability gating disables the memory library when the backend does not expose its views
- 通过 · production workbench capability gating hides Memory editing in the production read-only drawer
- 通过 · production workbench capability gating marks local production chat as read-only and hides unsupported uploads
- 通过 · production workbench capability gating shows source evidence distinctly from versioned long-term memory citations
- 通过 · production workbench capability gating shows the bound enterprise and how to switch contexts in a new session

## domain


### tests/domain/boundaries.test.ts

- 通过 · cross-module contract boundaries, no IO or business implementations compares mixed business date precision as intervals rather than lexical strings
- 通过 · cross-module contract boundaries, no IO or business implementations covers every confirmed topic under its category/type mapping
- 通过 · cross-module contract boundaries, no IO or business implementations does not treat syntax checks as source/related-ID database authorization checks
- 通过 · cross-module contract boundaries, no IO or business implementations rejects error/no-match confusion and failed update retrieval
- 通过 · cross-module contract boundaries, no IO or business implementations rejects foreign-company history and evidence before passing material to Update
- 通过 · cross-module contract boundaries, no IO or business implementations rejects invalid times, duplicate report periods, obsolete fields and malformed sources
- 通过 · cross-module contract boundaries, no IO or business implementations requires exact event version chains and retains historical source metadata
- 通过 · cross-module contract boundaries, no IO or business implementations validates draft status_change using a supplied synthetic policy only
- 通过 · cross-module contract boundaries, no IO or business implementations whitelists query fields, company identity and approved filter values

### tests/domain/frozen-v13.test.ts

- 通过 · frozen V1.3 default exports accepts risk identified only on independent risk
- 通过 · frozen V1.3 default exports accepts risk not_substantiated only on independent risk
- 通过 · frozen V1.3 default exports accepts risk resolved only on independent risk
- 通过 · frozen V1.3 default exports accepts risk under_review only on independent risk
- 通过 · frozen V1.3 default exports accepts tracking completed only with applicable category and observation date
- 通过 · frozen V1.3 default exports accepts tracking in_progress only with applicable category and observation date
- 通过 · frozen V1.3 default exports accepts tracking monitoring only with applicable category and observation date
- 通过 · frozen V1.3 default exports accepts tracking pending only with applicable category and observation date
- 通过 · frozen V1.3 default exports accepts tracking terminated only with applicable category and observation date
- 通过 · frozen V1.3 default exports accepts tracking unknown only with applicable category and observation date
- 通过 · frozen V1.3 default exports accepts tracking waiting only with applicable category and observation date
- 通过 · frozen V1.3 default exports exports version 1.3.0 and all 41 approved topics
- 通过 · frozen V1.3 default exports retains explicit pending mode and rejects unapproved state values
- 通过 · frozen V1.3 default exports uses the formal policy in every default factory and export: business_operation_followup
- 通过 · frozen V1.3 default exports uses the formal policy in every default factory and export: commitment_rectification
- 通过 · frozen V1.3 default exports uses the formal policy in every default factory and export: financial_accounting_followup
- 通过 · frozen V1.3 default exports uses the formal policy in every default factory and export: legal_compliance_followup
- 通过 · frozen V1.3 default exports uses the formal policy in every default factory and export: major_project_followup
- 通过 · frozen V1.3 default exports uses the formal policy in every default factory and export: other_tracking
- 通过 · frozen V1.3 default exports uses the formal policy in every default factory and export: regulatory_attention

### tests/domain/review-round2.test.ts

- 通过 · second review regressions (schema only) does not report extraction failures or missing sources as complete success
- 通过 · second review regressions (schema only) keeps complete zero-match retrieval diagnostics
- 通过 · second review regressions (schema only) keeps unapproved suggestions disabled and requires evidence in both proposal parents
- 通过 · second review regressions (schema only) permits evidenced candidate observations without promoting them to metadata
- 通过 · second review regressions (schema only) rejects empty null observations rather than treating them as state clearing instructions
- 通过 · second review regressions (schema only) rejects inconsistent index counts, stale success and partial atomic results
- 通过 · second review regressions (schema only) rejects out-of-range or noncanonical source markers
- 通过 · second review regressions (schema only) rejects soft conflicts, duplicate layers and absent undefined conditions
- 通过 · second review regressions (schema only) rejects successful ingestion with failed/pending parsing
- 通过 · second review regressions (schema only) represents replayed SKIP without a version and only published commits as PARTIAL
- 通过 · second review regressions (schema only) requires exact provenance, preserves explicit conditions and rejects category/type conflicts
- 通过 · second review regressions (schema only) safeParse never throws for malformed errors null
- 通过 · second review regressions (schema only) safeParse never throws for malformed errors {"code":"BOGUS","message":"synthetic failure","retryable":true}
- 通过 · second review regressions (schema only) safeParse never throws for malformed errors {"code":"INTERNAL_ERROR","message":"","retryable":true}
- 通过 · second review regressions (schema only) safeParse never throws for malformed errors {"code":"INTERNAL_ERROR","message":"synthetic failure","retryable":"yes"}
- 通过 · second review regressions (schema only) safeParse never throws for malformed errors {}
- 通过 · second review regressions (schema only) validates explicit input conditions before building filters
- 通过 · second review regressions (schema only) validates source completion and forbids failure data in ERROR envelopes
- 通过 · second review regressions (schema only) validates source markers in snapshots and hits without changing historical maps

### tests/domain/v13.test.ts

- 通过 · V1.3 schemas (not module integration) accepts sourced topic-level candidates without claims
- 通过 · V1.3 schemas (not module integration) accepts the confirmed category-specific topic and type combinations
- 通过 · V1.3 schemas (not module integration) distinguishes version conflicts and idempotent retries
- 通过 · V1.3 schemas (not module integration) events contain a complete after snapshot and exact prior version pointer
- 通过 · V1.3 schemas (not module integration) keeps pending policy available as an explicit restricted mode
- 通过 · V1.3 schemas (not module integration) rejects inapplicable/invalid fields {"effective_from":"2025-02-30"}
- 通过 · V1.3 schemas (not module integration) rejects inapplicable/invalid fields {"event_time":"2025-01"}
- 通过 · V1.3 schemas (not module integration) rejects inapplicable/invalid fields {"report_periods":["bad"]}
- 通过 · V1.3 schemas (not module integration) rejects inapplicable/invalid fields {"risk_status":"resolved"}
- 通过 · V1.3 schemas (not module integration) rejects inapplicable/invalid fields {"tracking_status":"completed"}
- 通过 · V1.3 schemas (not module integration) rejects invalid candidate structure/combinations {"claims":[]}
- 通过 · V1.3 schemas (not module integration) rejects invalid candidate structure/combinations {"evidence_quote":"old field"}
- 通过 · V1.3 schemas (not module integration) rejects invalid candidate structure/combinations {"memory_category":"company_synthesis"}
- 通过 · V1.3 schemas (not module integration) rejects invalid candidate structure/combinations {"memory_category":"major_event"}
- 通过 · V1.3 schemas (not module integration) rejects invalid candidate structure/combinations {"memory_type":"event"}
- 通过 · V1.3 schemas (not module integration) rejects invalid candidate structure/combinations {"source_refs":[]}
- 通过 · V1.3 schemas (not module integration) rejects invalid candidate structure/combinations {"source_refs":[{"type":"document_chunk","document_id":"doc_001"}]}
- 通过 · V1.3 schemas (not module integration) rejects invalid candidate structure/combinations {"title":""}
- 通过 · V1.3 schemas (not module integration) rejects invalid candidate structure/combinations {"topic_key":"profitability"}
- 通过 · V1.3 schemas (not module integration) rejects user persistence and proposal/company mismatch at the boundary
- 通过 · V1.3 schemas (not module integration) requires candidate field body
- 通过 · V1.3 schemas (not module integration) requires candidate field candidate_id
- 通过 · V1.3 schemas (not module integration) requires candidate field company_id
- 通过 · V1.3 schemas (not module integration) requires candidate field memory_category
- 通过 · V1.3 schemas (not module integration) requires candidate field memory_type
- 通过 · V1.3 schemas (not module integration) requires candidate field source_refs
- 通过 · V1.3 schemas (not module integration) requires candidate field title
- 通过 · V1.3 schemas (not module integration) requires candidate field topic_key
- 通过 · V1.3 schemas (not module integration) requires internally consistent snapshots
- 通过 · V1.3 schemas (not module integration) synthesis output is derived and cannot be committed as a memory
- 通过 · V1.3 schemas (not module integration) validates five actions with strict subtype/target/version pairing

## extraction


### tests/extraction/extraction-live.test.ts

- 跳过 · explicit live LLM extraction smoke test extracts schema-valid synthetic candidates through real SourceStorage and live chat API

### tests/extraction/extractor.test.ts

- 通过 · DefaultMemoryExtraction port catches omitted requested sources, unrequested sources, and invalid resolveSources envelopes (B1)
- 通过 · DefaultMemoryExtraction port creates OpenAI-compatible provider from DEEPSEEK env vars and returns null when unset
- 通过 · DefaultMemoryExtraction port deduplicates repeated input source_refs before calling storage and preserves tracking status_suggestions on dedup
- 通过 · DefaultMemoryExtraction port deterministically rejects candidates backed solely by unbacked assistant replies when context trust is supplied (B4)
- 通过 · DefaultMemoryExtraction port does not let a clean but empty retry erase a validated partial candidate
- 通过 · DefaultMemoryExtraction port enforces entrance gate order: INVALID_INPUT(header) -> UNSUPPORTED_SUBJECT -> FORBIDDEN -> INVALID_INPUT(body)
- 通过 · DefaultMemoryExtraction port keeps an early validated candidate when later partial and clean retries omit it
- 通过 · DefaultMemoryExtraction port parses .env files safely with UTF-8 BOM, comments, quotes, and export prefix
- 通过 · DefaultMemoryExtraction port preserves valid partial candidates if retry fails and classifies non-standard provider errors as model stage (M2)
- 通过 · DefaultMemoryExtraction port propagates FORBIDDEN/INVALID_INPUT from storage and handles storage exceptions cleanly
- 通过 · DefaultMemoryExtraction port rejects a user Context citation with source_type=synthetic_conversation from the compatibility resolver
- 通过 · DefaultMemoryExtraction port rejects a user Context citation with source_type=undefined from the compatibility resolver
- 通过 · DefaultMemoryExtraction port rejects a user Context citation with source_type=unknown from the compatibility resolver
- 通过 · DefaultMemoryExtraction port rejects cross-company evidence returned by storage and maps provider unavailability
- 通过 · DefaultMemoryExtraction port rejects natural-language work_time, missing status_as_of, and accepts D01 unknown tracking_status (M3)
- 通过 · DefaultMemoryExtraction port rejects non-HTTP(S) or credential-bearing chat provider endpoints
- 通过 · DefaultMemoryExtraction port retries with feedback on invalid JSON and succeeds on retry
- 通过 · DefaultMemoryExtraction port returns ERROR/MODEL_UNAVAILABLE when chatProvider is null
- 通过 · DefaultMemoryExtraction port returns OK with empty candidates on noise-only input (tc_005)
- 通过 · DefaultMemoryExtraction port returns PARTIAL with valid candidates and failures when one candidate remains invalid after retry
- 通过 · DefaultMemoryExtraction port runs multi-batch extraction and merges same-topic financial candidates with reindexed [Sn]
- 通过 · Extraction adapter (strict & candidate-level isolation) isolates invalid sibling candidates in batch mode while keeping valid ones
- 通过 · Extraction adapter (strict & candidate-level isolation) keeps distinct major events with the same topic_key separate (tc_002)
- 通过 · Extraction adapter (strict & candidate-level isolation) maps tracking_kind, status_suggestions, [S1] markers, and sorts report_periods (tc_003)
- 通过 · Extraction adapter (strict & candidate-level isolation) rejects hallucinated source_refs, out-of-range [Sn], and unauthorized system fields
- 通过 · Extraction prompt and batching loads the formal extraction_v1.1.md prompt with [Sn] and AI-context rules
- 通过 · Extraction prompt and batching partitions evidences deterministically without dropping oversized chunks
- 通过 · Extraction prompt and batching sanitizes multiline section headers and neutralizes closing fence tags inside source text (M1)
- 通过 · Extraction prompt and batching separates document and context sources and injects retry feedback
- 通过 · Extraction prompt and batching validates all embedded JSON samples in prompts/extraction_v1.1.md through raw schema and full Extraction Adapter
- 通过 · Intra-batch deduplication and [Sn] reindexing distinguishes major_event with identical local [S1] but different source identity
- 通过 · Intra-batch deduplication and [Sn] reindexing distinguishes review_record with identical local [S1] but different source identity
- 通过 · Intra-batch deduplication and [Sn] reindexing distinguishes tracking_issue with identical local [S1] but different source identity
- 通过 · Intra-batch deduplication and [Sn] reindexing does not assert continuous profile validity across an unsupported time gap
- 通过 · Intra-batch deduplication and [Sn] reindexing does not merge two distinct same-chunk events with identical generic title, and keeps conflicting tracking_status separate (B2)
- 通过 · Intra-batch deduplication and [Sn] reindexing keeps open-ended effective_to unbounded and preserves subject_key when merging profile memories (M4)
- 通过 · Intra-batch deduplication and [Sn] reindexing merges same-topic financial candidates across chunks and reindexes [Sn]
- 通过 · Intra-batch deduplication and [Sn] reindexing preserves both [S1] and [S2] markers when merging subsumed or equal bodies (B3)
- 通过 · Intra-batch deduplication and [Sn] reindexing retains signs, decimals, units, ranges, negation and distinct events with their own citations
- 通过 · Intra-batch deduplication and [Sn] reindexing rewrites [Sn] markers in a single pass without swap collisions and ignores leading-zero [S01] (m3)

### tests/extraction/storage-integration.test.ts

- 通过 · MemoryExtraction + real SourceStorage integration does not accept an unbacked assistant message as independent evidence
- 通过 · MemoryExtraction + real SourceStorage integration enforces real recursive availability, company isolation, missing backing and depth limits
- 通过 · MemoryExtraction + real SourceStorage integration exposes verified backing document to extraction while keeping assistant citation auxiliary
- 通过 · MemoryExtraction + real SourceStorage integration fails closed before Prompt when backing adapter returns duplicate
- 通过 · MemoryExtraction + real SourceStorage integration fails closed before Prompt when backing adapter returns forbidden
- 通过 · MemoryExtraction + real SourceStorage integration fails closed before Prompt when backing adapter returns malformed
- 通过 · MemoryExtraction + real SourceStorage integration fails closed before Prompt when backing adapter returns throw
- 通过 · MemoryExtraction + real SourceStorage integration fails closed before Prompt when backing adapter returns wrong-company
- 通过 · MemoryExtraction + real SourceStorage integration fails closed before Prompt when backing adapter returns wrong-ref
- 通过 · MemoryExtraction + real SourceStorage integration fails closed before Prompt when backing adapter returns wrong-request
- 通过 · MemoryExtraction + real SourceStorage integration prevents cross-company source leakage and handles partial missing source_refs faithfully
- 通过 · MemoryExtraction + real SourceStorage integration rejects a cyclic Context backing graph inside the real Storage read gate
- 通过 · MemoryExtraction + real SourceStorage integration rejects an invalid initial Context trust record set: document-instead-of-context
- 通过 · MemoryExtraction + real SourceStorage integration rejects an invalid initial Context trust record set: duplicate-context
- 通过 · MemoryExtraction + real SourceStorage integration resolves real ingested document chunks and appended context messages end-to-end

## integration


### tests/integration/four-module.test.ts

- 通过 · adds an independent risk with a real link to an existing regulatory matter
- 通过 · recovers a partially invalid extraction retry against real Storage before committing
- 通过 · rejects unsupported assistant and synthetic context facts without creating a Memory
- 通过 · retains conflicting financial evidence and keeps assistant context out of formal citations
- 通过 · runs real document, extraction, retrieval, update, writer and read for cold start and a second independent matter

### tests/integration/workbench-http.test.ts

- 通过 · connects a first-turn browser query to real versioned Memory and preserves history, citations, and read-only behavior
- 通过 · preserves a formal Retrieval PARTIAL error through real AgentRuntime, HTTP, and adapter
- 通过 · preserves real AgentRuntime outbound-gate and missing-model errors through HTTP and the adapter
- 通过 · returns source fallback as evidence while preserving its underlying NO_MATCH retrieval status
- 通过 · serves company event history and verified source catalog through real Storage, AgentRuntime, and HTTP

### tests/integration/workbench-vite-proxy.test.ts

- 通过 · proxies browser same-origin requests to the configured Agent port without inventing GET Origin or forwarding PDF

## profile


### tests/profile/hardening.test.ts

- 通过 · accepts one matching historical snapshot for each hit
- 通过 · allows one verified SourceRef to cover multiple memories
- 通过 · deterministically reports coverage and gaps for all 41 frozen topics
- 通过 · does not call the model when a partial result has no traceable memory
- 通过 · does not call the synthesis model when the complete-scope count is inconsistent
- 通过 · enforces the trusted retry hard cap
- 通过 · injects deterministic verification, tracking, and unresolved-risk limitations before Synthesis
- 通过 · isolates source MREF markers in query, Memory title, and body before assigning citation keys
- 通过 · passes only fully traceable memories to partial Synthesis
- 通过 · places trusted partial-scope diagnostics in the prompt before model invocation
- 通过 · rejects a citation inventory that contains a Memory unused by every paragraph
- 通过 · rejects a hit published after the historical cutoff
- 通过 · rejects an oversized complete model input before any provider call
- 通过 · rejects direct or colliding Memory citation text: 原文包含 MREF_1 且不作为引用。
- 通过 · rejects direct or colliding Memory citation text: 根据 mem_FAKE@v9，公司存在问题。
- 通过 · rejects direct or colliding Memory citation text: 根据 mem_profile@v9，公司存在问题。
- 通过 · rejects direct or colliding Memory citation text: 根据合法的 mem_profile@v1，存在未声明引用。
- 通过 · rejects free-form synthesis facts that are not bound to a paragraph citation key
- 通过 · rejects inconsistent complete-scope envelope: OK candidate_count differs from unique hits
- 通过 · rejects inconsistent complete-scope envelope: PARTIAL candidate_count is smaller than returned hits
- 通过 · rejects inconsistent complete-scope envelope: inactive hit appears in the active complete scope
- 通过 · rejects inconsistent historical envelope: cross-company history
- 通过 · rejects inconsistent historical envelope: duplicate history identity
- 通过 · rejects inconsistent historical envelope: future history
- 通过 · rejects inconsistent historical envelope: history body differs from hit
- 通过 · rejects inconsistent historical envelope: missing matching history
- 通过 · rejects inconsistent source evidence: cross-company evidence
- 通过 · rejects inconsistent source evidence: duplicate evidence
- 通过 · rejects inconsistent source evidence: future evidence
- 通过 · rejects inconsistent source evidence: missing evidence in an OK result
- 通过 · rejects inconsistent source evidence: unrelated extra evidence
- 通过 · rejects invalid paragraph citation binding: future Memory citation
- 通过 · rejects invalid paragraph citation binding: unknown paragraph citation key
- 通过 · rejects numeric-leading explicit Memory ID/version text
- 通过 · retains untraceable formal memories in a partial Profile with an explicit gap

### tests/profile/profile.test.ts

- 通过 · DefaultCompanyProfile.generateCompanySynthesis enforces synthesis entrance gate order, handles PARTIAL with/without hits, request_id mismatch, duplicate/multi-version hits, and generic provider errors
- 通过 · DefaultCompanyProfile.generateCompanySynthesis rejects cross-company hits from retrieval and maps provider exceptions to MODEL_UNAVAILABLE
- 通过 · DefaultCompanyProfile.generateCompanySynthesis retries with sanitized feedback when LLM hallucinates cited_memory_refs and succeeds on retry
- 通过 · DefaultCompanyProfile.generateCompanySynthesis returns NO_MATCH when company has zero formal memories and MODEL_UNAVAILABLE when provider is unset
- 通过 · DefaultCompanyProfile.getCompanyProfile enforces entrance gate order: INVALID_INPUT(header) -> UNSUPPORTED_SUBJECT -> FORBIDDEN -> INVALID_INPUT(body)
- 通过 · DefaultCompanyProfile.getCompanyProfile renders deterministic profile.md for empty company, mixed verified/disputed/invalidated memories, and PARTIAL retrieval
- 通过 · DefaultCompanyProfile.getCompanyProfile sanitizes multiline titles and demotes embedded headings in profile.md, and binds companyNames per company_id (m1, M5)
- 通过 · Synthesis prompt, injection defense, and adapter validation loads prompts/synthesis_v1.0.md with core synthesis boundaries
- 通过 · Synthesis prompt, injection defense, and adapter validation rejects hallucinated memory_id, wrong version, wrong topic, and undefined system fields
- 通过 · Synthesis prompt, injection defense, and adapter validation sanitizes multiline metadata and neutralizes closing fence tags in query and memory body
- 通过 · Synthesis prompt, injection defense, and adapter validation validates the embedded JSON sample in prompts/synthesis_v1.0.md against rawSynthesisResultSchema and adapter rules

### tests/profile/storage-integration.test.ts

- 通过 · CompanyProfile + real SourceStorage + real RetrievalService integration (T17–T21) fails closed without invoking the model when an authoritative source file is corrupted
- 通过 · CompanyProfile + real SourceStorage + real RetrievalService integration (T17–T21) generates deterministic profile.md and Category-6 synthesis with strict zero-write invariant (T17, T18, T20, T21)
- 通过 · CompanyProfile + real SourceStorage + real RetrievalService integration (T17–T21) respects historical as_of cutoff without leaking future versions or later memories (T19)

### tests/profile/synthesis-live.test.ts

- 跳过 · explicit live LLM Category-6 synthesis smoke test generates schema-valid Category-6 synthesis from real SourceStorage and RetrievalService with zero formal writes

## providers


### tests/providers/dashscope-embedding.test.ts

- 通过 · DashScope text-embedding-v4 provider maps provider errors and malformed responses to MODEL_UNAVAILABLE without exposing response content
- 通过 · DashScope text-embedding-v4 provider rejects a duplicate index response
- 通过 · DashScope text-embedding-v4 provider rejects a missing API key, unsupported model binding and unsupported dimension
- 通过 · DashScope text-embedding-v4 provider rejects a missing index response
- 通过 · DashScope text-embedding-v4 provider rejects a wrong dimensions response
- 通过 · DashScope text-embedding-v4 provider rejects a zero vector response
- 通过 · DashScope text-embedding-v4 provider rejects more than ten inputs and rejects redirects without following them
- 通过 · DashScope text-embedding-v4 provider rejects unapproved endpoint http://dashscope.aliyuncs.com/compatible-mode/v1/embeddings before making a request
- 通过 · DashScope text-embedding-v4 provider rejects unapproved endpoint https://dashscope.aliyuncs.com/compatible-mode/v1/embeddings?redirect=https://example.com before making a request
- 通过 · DashScope text-embedding-v4 provider rejects unapproved endpoint https://dashscope.aliyuncs.com/other before making a request
- 通过 · DashScope text-embedding-v4 provider rejects unapproved endpoint https://example.com/compatible-mode/v1/embeddings before making a request
- 通过 · DashScope text-embedding-v4 provider rejects unapproved endpoint https://user:password@dashscope.aliyuncs.com/compatible-mode/v1/embeddings before making a request
- 通过 · DashScope text-embedding-v4 provider sends the pinned model, input, dimensions and API key and restores vector order

### tests/providers/llm-chat.test.ts

- 通过 · Dotenv parser and env merging does not let explicit undefined env keys overwrite .env values and ignores directories safely
- 通过 · Dotenv parser and env merging handles UTF-8 BOM, quoted values with trailing comments, export tabs, and prototype keys safely
- 通过 · OpenAICompatibleChatProvider endpoint, timeout, and fetch behavior completes 200 OK JSON responses and enforces redirect: error
- 通过 · OpenAICompatibleChatProvider endpoint, timeout, and fetch behavior maps HTTP 401 non-retryable, HTTP 429/500 retryable, and cancels error response bodies
- 通过 · OpenAICompatibleChatProvider endpoint, timeout, and fetch behavior marks redirect rejection as non-retryable and rejects oversized or malformed responses
- 通过 · OpenAICompatibleChatProvider endpoint, timeout, and fetch behavior preserves query parameters in normalizeChatCompletionsEndpoint
- 通过 · OpenAICompatibleChatProvider endpoint, timeout, and fetch behavior validates endpoint protocol, private HTTP boundary, credentials, hash, and timeoutMs

### tests/providers/qwen-http.test.ts

- 通过 · private HTTP Qwen embedding adapter accepts private IP literal 10.0.0.1 without network access
- 通过 · private HTTP Qwen embedding adapter accepts private IP literal 127.0.0.1 without network access
- 通过 · private HTTP Qwen embedding adapter accepts private IP literal 172.16.0.1 without network access
- 通过 · private HTTP Qwen embedding adapter accepts private IP literal 192.168.0.1 without network access
- 通过 · private HTTP Qwen embedding adapter accepts private IP literal [::1] without network access
- 通过 · private HTTP Qwen embedding adapter accepts private IP literal [fc00::1] without network access
- 通过 · private HTTP Qwen embedding adapter accepts private IP literal [fdff:ffff::1] without network access
- 通过 · private HTTP Qwen embedding adapter probes once and restores response index order without sending document instructions
- 通过 · private HTTP Qwen embedding adapter rejects duplicate index
- 通过 · private HTTP Qwen embedding adapter rejects missing index
- 通过 · private HTTP Qwen embedding adapter rejects non-finite vector
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint 8.8.8.8 without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint [2001:db8::1] without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint [2606:4700:4700::1111] without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint [::ffff:127.0.0.1] without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint [fc::1] without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint [fd::1] without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint [fe80::1] without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint embedding without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint localhost without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint model.home.arpa without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint model.internal without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint model.lan without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint model.local without network access
- 通过 · private HTTP Qwen embedding adapter rejects non-whitelisted endpoint model.localhost without network access
- 通过 · private HTTP Qwen embedding adapter rejects timeout and redirects without following them
- 通过 · private HTTP Qwen embedding adapter rejects wrong dimensions
- 通过 · private HTTP Qwen embedding adapter rejects wrong model
- 通过 · private HTTP Qwen embedding adapter rejects zero vector
- 通过 · private HTTP Qwen embedding adapter uses a direct local connection independently of global fetch dispatchers

### tests/providers/qwen-live.test.ts

- 跳过 · explicit live Qwen embedding smoke test persists a real model response bound to the published Memory

## retrieval


### tests/retrieval/filter-builder.test.ts

- 通过 · RetrievalFilterBuilder defaults all current Read scopes to active and preserves business list order
- 通过 · RetrievalFilterBuilder defaults current focused Read to active with rule provenance
- 通过 · RetrievalFilterBuilder does not apply active to historical reads
- 通过 · RetrievalFilterBuilder enforces minimal header, User, authorization, then complete schema
- 通过 · RetrievalFilterBuilder keeps business conditions and infers topics only as soft preferences
- 通过 · RetrievalFilterBuilder parses explicit controlled syntax and preserves date precision
- 通过 · RetrievalFilterBuilder rejects ambiguous or invalid explicit restriction as_of:2024
- 通过 · RetrievalFilterBuilder rejects ambiguous or invalid explicit restriction 不要现金流
- 通过 · RetrievalFilterBuilder rejects ambiguous or invalid explicit restriction 主题:
- 通过 · RetrievalFilterBuilder rejects ambiguous or invalid explicit restriction 主题:不存在
- 通过 · RetrievalFilterBuilder rejects ambiguous or invalid explicit restriction 事件起:2024-02-30
- 通过 · RetrievalFilterBuilder rejects ambiguous or invalid explicit restriction 仅限现金流和其他
- 通过 · RetrievalFilterBuilder rejects ambiguous or invalid explicit restriction 报告期:明年
- 通过 · RetrievalFilterBuilder rejects ambiguous or invalid explicit restriction 状态:完成
- 通过 · RetrievalFilterBuilder rejects conflicting explicit restrictions and discards incompatible inferred hints
- 通过 · RetrievalFilterBuilder uses Update candidate topic as a soft hint without lifecycle restriction
- 通过 · finite grammar rejects partial explicit restrictions keeps structured date and multi-status values intact
- 通过 · finite grammar rejects partial explicit restrictions rejects unsupported restriction before consuming any positive fragment: 2024-02-01发生的重大事件
- 通过 · finite grammar rejects partial explicit restrictions rejects unsupported restriction before consuming any positive fragment: 2024-02发生的重大事件
- 通过 · finite grammar rejects partial explicit restrictions rejects unsupported restriction before consuming any positive fragment: 2024/02/01发生的重大事件
- 通过 · finite grammar rejects partial explicit restrictions rejects unsupported restriction before consuming any positive fragment: 2024年度以前现金流
- 通过 · finite grammar rejects partial explicit restrictions rejects unsupported restriction before consuming any positive fragment: 2024年度以来现金流
- 通过 · finite grammar rejects partial explicit restrictions rejects unsupported restriction before consuming any positive fragment: 2024年度及以后现金流
- 通过 · finite grammar rejects partial explicit restrictions rejects unsupported restriction before consuming any positive fragment: 2025h1现金流
- 通过 · finite grammar rejects partial explicit restrictions rejects unsupported restriction before consuming any positive fragment: 2025q1营业收入
- 通过 · finite grammar rejects partial explicit restrictions rejects unsupported restriction before consuming any positive fragment: 只看已验证、待核验记录
- 通过 · finite grammar rejects partial explicit restrictions rejects unsupported restriction before consuming any positive fragment: 只看已验证以及待核验记录
- 通过 · finite grammar rejects partial explicit restrictions rejects unsupported restriction before consuming any positive fragment: 只看已验证或待核验记录
- 通过 · natural explicit restrictions does not harden ordinary topics, numbers or preferences in 优先已验证的现金流
- 通过 · natural explicit restrictions does not harden ordinary topics, numbers or preferences in 最好看2024年度现金流
- 通过 · natural explicit restrictions does not harden ordinary topics, numbers or preferences in 有2024个客户的现金流
- 通过 · natural explicit restrictions does not harden ordinary topics, numbers or preferences in 未来现金流
- 通过 · natural explicit restrictions does not harden ordinary topics, numbers or preferences in 现金流
- 通过 · natural explicit restrictions does not harden ordinary topics, numbers or preferences in 非常关注现金流
- 通过 · natural explicit restrictions preserves exclusion of disputed records without interpreting other negations as positive restrictions
- 通过 · natural explicit restrictions preserves lifecycle restriction 仅限有效记忆
- 通过 · natural explicit restrictions preserves lifecycle restriction 只看已失效
- 通过 · natural explicit restrictions preserves lifecycle restriction 只看已失效的记忆
- 通过 · natural explicit restrictions preserves lifecycle restriction 失效记忆
- 通过 · natural explicit restrictions preserves report period in 2024H1现金流
- 通过 · natural explicit restrictions preserves report period in 2024上半年现金流
- 通过 · natural explicit restrictions preserves report period in 2024年下半年现金流
- 通过 · natural explicit restrictions preserves report period in 2024年度现金流
- 通过 · natural explicit restrictions preserves report period in 2025Q1营业收入
- 通过 · natural explicit restrictions preserves verification restriction 仅限已核实记忆
- 通过 · natural explicit restrictions preserves verification restriction 只看已验证的现金流
- 通过 · natural explicit restrictions rejects natural conditions conflicting with business or controlled conditions
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 2023年到2025年度现金流
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 2023至2025年度现金流
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 2024H1至2025H2现金流
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 2024年度和2025年度现金流
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 2025Q5营业收入
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 2025年现金流
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 2025年第一季度现金流
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 不包括未核实记录
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 不看已验证记忆
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 不要已失效记忆
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 不需要2024年度现金流
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 不需要已验证记忆
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 优先现金流，2024年度现金流
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 优先现金流，不包括争议记录
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 优先现金流，不需要已验证记忆
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 无需已验证记忆
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 核验通过的现金流
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 没有已验证记忆
- 通过 · natural explicit restrictions rejects unsupported or ambiguous restriction 避免已失效记忆

### tests/retrieval/history.test.ts

- 通过 · chooses the higher version when two publications share one millisecond
- 通过 · does not call a configured query Provider for historical snapshots
- 通过 · excludes another company before historical ranking and leaves files, indexes and events unchanged
- 通过 · filters before Top-K, pins both exact IDs and never reports lexical counts as BM25
- 通过 · keeps exact historical IDs but does not invent scores for a metadata-only query
- 通过 · keeps historical selection and evidence coherent while a Writer waits on the same gate
- 通过 · marks evidence unavailable at the cutoff instead of exposing its later content
- 通过 · never includes an evidence reference added after the historical cutoff
- 通过 · refuses unaudited legacy publication times and enforces the trusted read permission
- 通过 · rejects a source reattached to another company and a broken historical chain
- 通过 · rejects cross-Memory publication-clock regression for historical search
- 通过 · reports a missing source as PARTIAL but a damaged original as ERROR
- 通过 · returns original Document and Context evidence in historical marker order without reading current indexes
- 通过 · selects V1, V2 and V3 by publication time, then applies historical state and period filters

### tests/retrieval/hybrid.test.ts

- 通过 · does not AND multiple exclusive topic labels into a fabricated pure-metadata rank
- 通过 · does not interpret authority disappearing during model IO as NO_MATCH
- 通过 · does not invent a ranking for period-only queries but retains a trusted exact ID
- 通过 · filters before either Top-K, isolates companies and only embeds the query
- 通过 · holds the same serial gate while awaiting query embedding and a Writer queues
- 通过 · keeps real vector results on FTS failure and errors when both routes fail
- 通过 · keeps valid vector hits but reports partial coverage when another candidate index is missing
- 通过 · normalizes a real query response before known-vector inner products
- 通过 · preserves all trusted exact IDs beyond Top-K and leaves authority unchanged
- 通过 · preserves ordinary natural-query encoding and rejects a controlled clause absent from the filter
- 通过 · recalls only the filtered cash-flow period using FTS when the Provider is unavailable
- 通过 · refuses model binding mismatch {"dimensions":3}
- 通过 · refuses model binding mismatch {"revision":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"}
- 通过 · refuses model binding mismatch {"runtime":"different"}
- 通过 · refuses retained V1 indexes after V2 publication, including historical recall
- 通过 · rejects a legal substituted unit vector and distinguishes integrity from missing or binding mismatch
- 通过 · rejects historical borrowing and respects read authorization
- 通过 · reports Provider unavailable as partial FTS, never complete no match
- 通过 · reports empty candidates only after complete authority verification and preserves errors
- 通过 · retains free prose beside controlled conditions for both recall routes without re-embedding Memories

### tests/retrieval/metadata.test.ts

- 通过 · applies explicit natural-language report periods to real Memory candidates
- 通过 · does not turn damaged authority into an empty candidate set
- 通过 · enforces company/auth/User gates and parameterized conditions, without applying soft preferences
- 通过 · filters report sets and event precision intervals with real SQLite
- 通过 · preserves maximum-year, cross-year and leap-day half-open intervals in real SQLite
- 通过 · rejects cross-Memory clock regression for historical selection without changing Writer
- 通过 · selects real historical versions before lifecycle filters without changing history
- 通过 · shares the Storage serial barrier with concurrent publication and preserves SQL snapshots
- 通过 · skips genuinely not-yet-created memories at as_of without hiding earlier matches
- 通过 · uses whitelist parameterized SQL and checks the existing B-tree plan

### tests/retrieval/ranking.test.ts

- 通过 · exactSearch accepts Storage-valid near-unit Float32 vectors and computes bounded cosine
- 通过 · exactSearch ranks real inner products descending with ASCII identity tie breaks
- 通过 · exactSearch rejects invalid candidate [ +0, +0 ]
- 通过 · exactSearch rejects invalid candidate [ 1 ]
- 通过 · exactSearch rejects invalid candidate [ 2, +0 ]
- 通过 · exactSearch rejects invalid candidate [ Infinity, +0 ]
- 通过 · exactSearch rejects invalid candidate [ NaN, +0 ]
- 通过 · exactSearch rejects invalid candidate []
- 通过 · exactSearch rejects invalid query [ +0, +0 ] even without candidates
- 通过 · exactSearch rejects invalid query [ 2, +0 ] even without candidates
- 通过 · exactSearch rejects invalid query [ Infinity, +0 ] even without candidates
- 通过 · exactSearch rejects invalid query [ NaN, +0 ] even without candidates
- 通过 · exactSearch rejects invalid query [] even without candidates
- 通过 · exactSearch returns no hits for valid query without candidates
- 通过 · reciprocalRankFusion counts duplicates once per branch while preserving real first rank and versions
- 通过 · reciprocalRankFusion rejects invalid k -1
- 通过 · reciprocalRankFusion rejects invalid k 0
- 通过 · reciprocalRankFusion rejects invalid k Infinity
- 通过 · reciprocalRankFusion rejects invalid k NaN
- 通过 · reciprocalRankFusion uses ASCII identity ordering for ties and handles empty branches
- 通过 · reciprocalRankFusion uses rank contributions rather than incompatible raw scores

### tests/retrieval/service.test.ts

- 通过 · does not compare an Update candidate whose evidence is unavailable at the cutoff
- 通过 · does not omit a zero-weight cross-topic old Memory when Update returns OK
- 通过 · does not report complete Update coverage if historical lexical matching cannot run
- 通过 · does not return ADD-eligible NO_MATCH when an explicit Update target is absent at cutoff
- 通过 · enforces current active default even for a hand-built valid Read filter
- 通过 · gives Update a real old Memory at as_of without excluding invalidated records or writing a proposal
- 通过 · keeps active hard default when a hand-built filter has a soft invalidated preference
- 通过 · keeps disputed old Memory eligible for Update comparison
- 通过 · keeps exact hits and reports only requested IDs excluded by company or conditions
- 通过 · maps current one-route and two-route failures without declaring absence
- 通过 · never discloses a real foreign-company Memory through exact ID lookup
- 通过 · orders User, authorization and Candidate validation on Update
- 通过 · permits Update NO_MATCH only after a complete authority check finds no old Memory
- 通过 · preserves FORBIDDEN for a Candidate citing another company source
- 通过 · preserves FORBIDDEN on current metadata and historical semantic source reads
- 通过 · preserves full profile and synthesis reads and checks trusted conditions
- 通过 · rejects a Read whose complete Memory scope changed between Storage gates
- 通过 · rejects a single-topic full listing whose trusted structured scope contains another topic
- 通过 · rejects a transient ranked Memory absent from the initial authorized candidate set
- 通过 · retains an old Memory despite a lexical miss instead of implying absence
- 通过 · returns ERROR when source authority is damaged instead of PARTIAL evidence
- 通过 · returns a real Document Chunk through the formal Read evidence envelope
- 通过 · returns complete NO_MATCH before first publication and preserves later history
- 通过 · returns full authorized metadata scope without Top-K or fabricated scores
- 通过 · routes as_of to historical body and source, and does not treat a current invalidation as past state
- 通过 · routes finite full-list wording to all filtered current and historical snapshots
- 通过 · uses historical lexical recall for a related cross-topic old Memory
- 通过 · validates both public ports and distinguishes User, forbidden and invalid input

## scripts


### tests/scripts/run-live-model-smoke.test.ts

- 跳过 · Windows live model smoke launcher returns the child pnpm exit code and restores caller environment on success and failure

## storage


### tests/storage/database.test.ts

- 通过 · real SQLite foundation, not Writer integration creates a reusable on-disk schema with FK, JSON, FTS and representative indexes
- 通过 · real SQLite foundation, not Writer integration does not silently adopt an unmanaged pre-existing database
- 通过 · real SQLite foundation, not Writer integration enforces basic identity, metadata combinations and event version constraints
- 通过 · real SQLite foundation, not Writer integration keeps all 41 frozen topics and five object types compatible with the SQL projection
- 通过 · real SQLite foundation, not Writer integration rolls back failed migrations and rejects checksum drift and unknown versions
- 通过 · real SQLite foundation, not Writer integration upgrades 006 without blessing legacy indexes or changing authoritative history

### tests/storage/index-ports.test.ts

- 通过 · Storage index ports and publication completion converts PARTIAL to replayed OK after reopening with a provider, without new history
- 通过 · Storage index ports and publication completion derives OK only after current FTS and vector readiness without rewriting the Writer receipt
- 通过 · Storage index ports and publication completion distinguishes empty, FTS-only, partial and model-unavailable rebuilds
- 通过 · Storage index ports and publication completion does not change historical as_of snapshots when indexes complete at a later controlled time
- 通过 · Storage index ports and publication completion enforces subject, company, capability and schema order with zero index writes
- 通过 · Storage index ports and publication completion isolates vectors across private-to-cloud and cloud-generation switches, then rebuilds without formal writes
- 通过 · Storage index ports and publication completion keeps old operation replay PARTIAL after v2 instead of borrowing the current index
- 通过 · Storage index ports and publication completion keeps publication intact across an FTS schema fault and recovers the same operation
- 通过 · Storage index ports and publication completion keeps scopes independent and refuses to repair a damaged authoritative Memory from its old index
- 通过 · Storage index ports and publication completion never calls the model for SKIP
- 通过 · Storage index ports and publication completion preserves completed FTS counts when the vector transaction fails, then recovers idempotently
- 通过 · Storage index ports and publication completion rebuilds missing indexes without changing Markdown, versions, publication times or history
- 通过 · Storage index ports and publication completion retains damaged sources and unknown files without indexing them as verified content
- 通过 · Storage index ports and publication completion returns ERROR rather than a usable partial result for an orphan-only company rebuild
- 通过 · Storage index ports and publication completion synchronizes parsed document chunks on ingest and replay without changing the parsing receipt
- 通过 · Storage index ports and publication completion withholds both V1 and V2 indexes after real V2 publication with synchronization failures

### tests/storage/index-text.test.ts

- 通过 · versioned index encoding changes lexical identity with dictionary content
- 通过 · versioned index encoding indexes only normalized title, topic label and body
- 通过 · versioned index encoding matches company alias ABC科技股份有限公司 across body and query casing
- 通过 · versioned index encoding matches company alias Acme Holdings across body and query casing
- 通过 · versioned index encoding matches company alias 示例机器人股份有限公司 across body and query casing
- 通过 · versioned index encoding normalizes real vectors and rejects malformed or non-unit persisted data
- 通过 · versioned index encoding shares Chinese dictionary tokenization and safely quotes MATCH input

### tests/storage/indexes.test.ts

- 通过 · authorized FTS ranking adapter explains unavailable vector bindings without returning unverified vectors
- 通过 · authorized FTS ranking adapter propagates FTS SQL failures rather than reporting missing candidate indexes
- 通过 · authorized FTS ranking adapter rejects mismatched authority and never borrows a current row for historical candidates
- 通过 · authorized FTS ranking adapter returns actual SQLite scores within verified candidate rows using company aliases
- 通过 · version-bound SQLite index manager builds document FTS and vectors from verified chunk identity
- 通过 · version-bound SQLite index manager builds real FTS/vector bindings and reuses a fully ready current index
- 通过 · version-bound SQLite index manager checks real rebuild counts and excludes unexplained cross-company derived rows
- 通过 · version-bound SQLite index manager counts completed Document FTS separately from a failed vector transaction
- 通过 · version-bound SQLite index manager invalidates indexes when model revision or company dictionary changes
- 通过 · version-bound SQLite index manager keeps FTS usable when no model is configured and reports embeddings unavailable
- 通过 · version-bound SQLite index manager rebinds unchanged input to a new version but never lets the old binding borrow it
- 通过 · version-bound SQLite index manager regenerates a corrupted persisted vector instead of accepting its hash fields
- 通过 · version-bound SQLite index manager rejects a vector with mismatched content_hash
- 通过 · version-bound SQLite index manager rejects a vector with mismatched embedding_dim
- 通过 · version-bound SQLite index manager rejects a vector with mismatched input_hash
- 通过 · version-bound SQLite index manager rejects a vector with mismatched memory_version
- 通过 · version-bound SQLite index manager rejects a vector with mismatched model_revision
- 通过 · version-bound SQLite index manager rejects a vector with mismatched runtime_config
- 通过 · version-bound SQLite index manager rejects legal unit BLOB substitution and regenerates chunk
- 通过 · version-bound SQLite index manager rejects legal unit BLOB substitution and regenerates memory
- 通过 · version-bound SQLite index manager rejects retained V1 after V2 publication and failed synchronization
- 通过 · version-bound SQLite index manager rejects swapped chunk vectors and unsigned legacy rows
- 通过 · version-bound SQLite index manager rejects swapped memory vectors and unsigned legacy rows
- 通过 · version-bound SQLite index manager repairs missing, duplicate and polluted FTS rows without touching authority
- 通过 · version-bound SQLite index manager reports and retains Memory and Chunk vector cross-company bindings in all scope
- 通过 · version-bound SQLite index manager reports and retains Memory and Chunk vector cross-company bindings in embeddings scope
- 通过 · version-bound SQLite index manager rolls back chunk vector replacement during INSERT and rebuilds after fault removal
- 通过 · version-bound SQLite index manager rolls back memory vector replacement during INSERT and rebuilds after fault removal
- 通过 · version-bound SQLite index manager stops on real shared FTS corruption instead of repairing other companies implicitly

### tests/storage/markdown.test.ts

- 通过 · Memory Markdown codec reads CRLF frontmatter without stripping body bytes
- 通过 · Memory Markdown codec rejects missing frontmatter, bad metadata and invalid source markers
- 通过 · Memory Markdown codec rejects unsafe or ambiguous YAML title: !!js/function "function(){}"
- 通过 · Memory Markdown codec rejects unsafe or ambiguous YAML title: !custom title
- 通过 · Memory Markdown codec rejects unsafe or ambiguous YAML title: &a title subject_key: *a
- 通过 · Memory Markdown codec rejects unsafe or ambiguous YAML title: [broken
- 通过 · Memory Markdown codec rejects unsafe or ambiguous YAML title: first title: second
- 通过 · Memory Markdown codec round trips metadata, dates, whitespace, CRLF body and full-file hash

### tests/storage/paths.test.ts

- 通过 · storage path boundaries maps validated company and memory IDs deterministically
- 通过 · storage path boundaries rejects symlink/junction traversal including the supplied root

### tests/storage/sources.test.ts

- 通过 · real source storage ports appends stable messages, and old operation replay never overwrites later content
- 通过 · real source storage ports checks real context evidence refs, session binding, duplicates and missing parsers
- 通过 · real source storage ports deduplicates company bytes across operation IDs and filenames without changing metadata or times
- 通过 · real source storage ports detects chunk ID swaps even when ordered concatenation is unchanged
- 通过 · real source storage ports distinguishes partial/missing, cross-company references and damaged files
- 通过 · real source storage ports does not classify corrupted persisted metadata as invalid caller input
- 通过 · real source storage ports ingests real bytes and resolves evidence, with stable replay and conflict checks
- 通过 · real source storage ports preserves binary originals without fake chunks
- 通过 · real source storage ports recovers interrupted file materialization on reopen, then replays the original operation
- 通过 · real source storage ports refuses document and context receipt replay after file corrupt
- 通过 · real source storage ports refuses document and context receipt replay after file delete
- 通过 · real source storage ports rejects a Context receipt redirected away from the explicitly requested context
- 通过 · real source storage ports rejects a document receipt redirected to another valid same-company source
- 通过 · real source storage ports rejects context and company case aliases portably and keeps original evidence readable
- 通过 · real source storage ports rejects replay after chunk_content
- 通过 · real source storage ports rejects replay after chunk_delete
- 通过 · real source storage ports rejects replay after chunk_order
- 通过 · real source storage ports rejects replay after parsed_delete
- 通过 · real source storage ports rejects unowned targets and validates messages on replay even with a matching updated file hash
- 通过 · real source storage ports rejects unsupported/unauthorized subjects, unsafe paths and mismatched hashes
- 通过 · real source storage ports reuses pending and failed parsing rather than reparsing a filename alias
- 通过 · real source storage ports upgrades a v002 database and verifies legacy chunks before hash backfill
- 通过 · real source storage ports uses system availability time to hide later context messages at a historical cutoff

### tests/storage/workbench-reads.test.ts

- 通过 · Storage-owned workbench reads fails closed for historical events whose publication timestamp is unaudited
- 通过 · Storage-owned workbench reads fails closed for historical events with a publication clock regression or missing snapshot
- 通过 · Storage-owned workbench reads lists published event history only through the requested cutoff
- 通过 · Storage-owned workbench reads lists verified document and context sources without crossing company authorization
- 通过 · Storage-owned workbench reads marks the verified source catalog PARTIAL when a visible document is not parsed

### tests/storage/writer.test.ts

- 通过 · formal Memory publication and history admits an independent risk only with explicit trusted approval
- 通过 · formal Memory publication and history allocates publication time after delayed asynchronous preparation
- 通过 · formal Memory publication and history allows tied millisecond publication times and orders them by the version chain
- 通过 · formal Memory publication and history binds SKIP receipt to actual SKIP, published state, and absence of an event
- 通过 · formal Memory publication and history binds replay to actor and evidence as well as the snapshot body
- 通过 · formal Memory publication and history cannot inherit verified onto changed content merely by omitting suggestions
- 通过 · formal Memory publication and history cannot keep resolved risk on new material without reconfirmation
- 通过 · formal Memory publication and history does not backdate ADD across failed preparation and restart recovery
- 通过 · formal Memory publication and history does not backdate UPDATE across failed preparation and restart recovery
- 通过 · formal Memory publication and history does not bypass independent-risk admission by reclassifying an existing Memory
- 通过 · formal Memory publication and history does not expose delayed approval at an earlier historical cutoff
- 通过 · formal Memory publication and history does not recover a new risk when its recorded admission approval is removed
- 通过 · formal Memory publication and history does not recover a verified content update when the recorded reconfirmation is removed
- 通过 · formal Memory publication and history does not replay a successful Memory receipt after its evidence file is destroyed
- 通过 · formal Memory publication and history fails closed for old unpublished operations rather than reusing their old times
- 通过 · formal Memory publication and history maintains versions, precise history, stale-version conflicts and old replay
- 通过 · formal Memory publication and history preserves published legacy snapshots but refuses unprovable legacy as_of timing
- 通过 · formal Memory publication and history publishes real ADD and replays without new events
- 通过 · formal Memory publication and history re-times only an unpublished candidate after final rename but before SQL commit fails
- 通过 · formal Memory publication and history records SKIP without a Memory or Event
- 通过 · formal Memory publication and history records dispute and invalidation as separate formal version events
- 通过 · formal Memory publication and history recovers ADD after rename succeeds then the next candidate fails before rename
- 通过 · formal Memory publication and history recovers UPDATE after rename succeeds then the next candidate fails before rename
- 通过 · formal Memory publication and history recovers a committed event after failed file materialization
- 通过 · formal Memory publication and history recovers an interrupted UPDATE and retains both before and after snapshots
- 通过 · formal Memory publication and history rejects a pending intent containing business fields omitted from the actual proposal
- 通过 · formal Memory publication and history rejects cross-company sources and associations and preserves no-match semantics
- 通过 · formal Memory publication and history rejects source swaps even when only part of the body changes, but supports append
- 通过 · formal Memory publication and history rejects unauthorized subjects, unavailable evidence, incomplete retrieval and unapproved status
- 通过 · formal Memory publication and history reports damaged current files and missing snapshots
- 通过 · formal Memory publication and history requires a real risk/tracking change or a later observation for status_change
- 通过 · formal Memory publication and history requires both prior and conflicting evidence in FLAG_DISPUTE
- 通过 · formal Memory publication and history retains verified without substantive changes but requires explicit reconfirmation when facts change
- 通过 · formal Memory publication and history serializes competing version proposals so exactly one succeeds
- 通过 · formal Memory publication and history still rejects unknown target bytes after repeated ADD publication failures
- 通过 · formal Memory publication and history still rejects unknown target bytes after repeated UPDATE publication failures
- 通过 · formal Memory publication and history uses only the injected trusted approver and provides real evidence
- 通过 · formal Memory publication and history withholds publication on clock rollback without synthesizing a future timestamp

## update


### tests/update/storage-integration.test.ts

- 通过 · DefaultMemoryUpdate -> real SourceStorage.commitMemory end-to-end integration commits ADD -> SKIP -> corroborate -> refine -> evolve -> correct -> FLAG_DISPUTE -> INVALIDATE cleanly
- 通过 · DefaultMemoryUpdate -> real SourceStorage.commitMemory end-to-end integration commits Extraction-shaped risk ADD (no risk_status in candidate) with identified risk_status, UPDATE/correct status_as_of, and SKIP on invalidated hit
- 通过 · DefaultMemoryUpdate -> real SourceStorage.commitMemory end-to-end integration commits tracking_issue status_change and cross-type independent risk ADD + related link + risk_status progression

### tests/update/update-live.test.ts

- 跳过 · explicit live LLM update smoke test runs live DeepSeek update decisions (cold-start ADD, evolve UPDATE, unresolved, cross-type risk ADD) and commits to real SourceStorage

### tests/update/updater.test.ts

- 通过 · DefaultMemoryUpdate — code review regressions (B1-B2, M1-M5, N1-N5) B1: scopes evidence_refs per action/target to prevent cross-hit source pollution and ghost [Sn] slots
- 通过 · DefaultMemoryUpdate — code review regressions (B1-B2, M1-M5, N1-N5) B2: treats non-benign diagnostics.fallback_steps (e.g. ["fts"]) as degraded and blocks blind ADD
- 通过 · DefaultMemoryUpdate — code review regressions (B1-B2, M1-M5, N1-N5) M1: isolates empty-message provider errors and non-string responses as MODEL_UNAVAILABLE without throwing ZodError
- 通过 · DefaultMemoryUpdate — code review regressions (B1-B2, M1-M5, N1-N5) M2: neutralizes fence closing tags inside candidate/hit titles, status reason, and evidence section
- 通过 · DefaultMemoryUpdate — code review regressions (B1-B2, M1-M5, N1-N5) M3: handles company_profile effective interval evolution, correct clearing, major_event event_time, and review_record work_time ISO normalization
- 通过 · DefaultMemoryUpdate — code review regressions (B1-B2, M1-M5, N1-N5) M4 & M5: enforces FLAG_DISPUTE cross-category/type boundaries, review_record exception, and rejects duplicate hit IDs
- 通过 · DefaultMemoryUpdate — code review regressions (B1-B2, M1-M5, N1-N5) N1, N3, N4, N5: rejects non-empty related IDs on SKIP/INVALIDATE, same-source corroborate, cross-topic UPDATE, and handles control-char unresolved reason & same-status status_as_of advance
- 通过 · DefaultMemoryUpdate — deterministic guards, security, and retry hygiene blocks in-place UPDATE across regulatory_issue <-> risk and retries cleanly with sanitized feedback
- 通过 · DefaultMemoryUpdate — deterministic guards, security, and retry hygiene enforces UPDATE/status_change strict progression, no regression, D01 unknown status, and risk_status scoping
- 通过 · DefaultMemoryUpdate — deterministic guards, security, and retry hygiene prevents blind ADD when retrieval diagnostics report truncation or degradation
- 通过 · DefaultMemoryUpdate — deterministic guards, security, and retry hygiene rejects hallucinated target_memory_id, evidence_refs, invalidated target, and out-of-range [Sn]
- 通过 · DefaultMemoryUpdate — deterministic guards, security, and retry hygiene sanitizes inline metadata and neutralizes prompt-injection fence closing tags
- 通过 · DefaultMemoryUpdate — four-step trusted entry gate & provider isolation enforces exact entry order: header -> UNSUPPORTED_SUBJECT -> FORBIDDEN -> INVALID_INPUT
- 通过 · DefaultMemoryUpdate — four-step trusted entry gate & provider isolation returns MODEL_UNAVAILABLE when chatProvider is null or throws custom SDK errors
- 通过 · DefaultMemoryUpdate — global integration review regressions (MF-1 to MF-4) MF-1: deterministically seeds risk_status="identified" on ADD for Extraction-shaped risk candidates without risk_status
- 通过 · DefaultMemoryUpdate — global integration review regressions (MF-1 to MF-4) MF-2: rejects unverified candidate.related_memory_ids as INVALID_INPUT and preserves verified ones on ADD/UPDATE
- 通过 · DefaultMemoryUpdate — global integration review regressions (MF-1 to MF-4) MF-3: absorbs candidate.report_periods on evolve with null time_info and rejects dangling status_as_of without tracking_status_proposal
- 通过 · DefaultMemoryUpdate — global integration review regressions (MF-1 to MF-4) MF-4: allows SKIP targeting invalidated memory (anti-resurrection), updates prompt red lines and candidate count label
- 通过 · DefaultMemoryUpdate — uc_001 through uc_009 core business scenarios uc_001: cold-start ADD inherits candidate body, metadata, and extraction status_suggestions (origin=update)
- 通过 · DefaultMemoryUpdate — uc_001 through uc_009 core business scenarios uc_002: duplicate SKIP binds authoritative target_memory_id and expected_version (and supports low_value SKIP)
- 通过 · DefaultMemoryUpdate — uc_001 through uc_009 core business scenarios uc_003: financial evolve preserves prior source_refs prefix, [S1]/[S2], and historical report_periods
- 通过 · DefaultMemoryUpdate — uc_001 through uc_009 core business scenarios uc_004: accounting correct filters out inapplicable event_time on financial_characteristics
- 通过 · DefaultMemoryUpdate — uc_001 through uc_009 core business scenarios uc_005: tracking status_change builds origin=update status_suggestions with advanced status_as_of
- 通过 · DefaultMemoryUpdate — uc_001 through uc_009 core business scenarios uc_006: FLAG_DISPUTE absorbs verification_status_proposal=disputed without status_suggestions and retains both sides evidence
- 通过 · DefaultMemoryUpdate — uc_001 through uc_009 core business scenarios uc_007: INVALIDATE produces invalid proposal without proposed_memory
- 通过 · DefaultMemoryUpdate — uc_001 through uc_009 core business scenarios uc_008: unresolved returns non-retryable ERROR prefixed with UNRESOLVED without retrying or writing
- 通过 · DefaultMemoryUpdate — uc_001 through uc_009 core business scenarios uc_009: cross-type independent risk ADD links original regulatory_issue via related_memory_ids
- 通过 · Update comparison completeness diagnostics accepts full historical metadata comparison while retaining the vector limitation
- 通过 · Update comparison completeness diagnostics rejects contradictory full-scope count before model can propose FLAG_DISPUTE
- 通过 · Update comparison completeness diagnostics rejects contradictory full-scope count before model can propose INVALIDATE
- 通过 · Update comparison completeness diagnostics rejects contradictory full-scope count before model can propose SKIP
- 通过 · Update comparison completeness diagnostics rejects contradictory full-scope count before model can propose UPDATE
- 通过 · Update comparison completeness diagnostics rejects mismatched and duplicate full comparison hit counts
- 通过 · prompts/update_v1.0.md contract alignment enforces tracking_issue UPDATE/correct status_as_of contract documented in prompts/update_v1.0.md
- 通过 · prompts/update_v1.0.md contract alignment loads default prompt aligned with frozen 1.3.0 (regulatory_issue, D01 7 states, [Sn])
- 通过 · prompts/update_v1.0.md contract alignment validates all embedded JSON samples in prompts/update_v1.0.md through raw schema and full Update Adapter
- 通过 · rejects UPDATE of a same-topic memory with a different explicit subject
