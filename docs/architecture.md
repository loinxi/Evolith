# HybridAct-MCP 架构与实现映射

本文说明本仓库中每个机制如何落到代码、哪些验收条件已由自动化测试覆盖、哪些仍是按 PDF 设计的集成接口。

## 1. 数据流

```text
ComputerAdapter.observe() → RawObservation
        │
        ▼
compileSnapshot(raw) ──────────────────────────────┐
  · 剪枝：隐藏 / 布局 / 静态长文 / 重复节点          │
  · 保留：可交互、heading/status/dialog、badge、      │
          icon-only、visual 容器                    │
  · 注入 ref / box / value / 掩码密码 / state        │
  · > budget 时自动 Skeleton + region 样本            │
        │                                          │
        ├─► ContextLedger.ingest()                 │
        │     · diffSnapshots(before, after)        │
        │     · recent = 2                          │
        │     · older → ≤40 token 单行摘要           │
        │     · render ≤ 24,000 估计 tokens         │
        │                                          │
        └─► SparseVisionRouter.evaluate(raw, snap) ─ T1–T4 → VisionRoute (不自动调用 VLM)
```

写路径：

```text
act_batch(steps[], expected_epoch?, abort_on_mutation?)
    │
    ├─ HitlGate.assess(raw, steps) ⇢ WAITING_FOR_HUMAN (freeze pendingBatch; only resume_hitl unlocked)
    │
    ├─ for each step
    │    L0 preflightStep(step, currentRaw)   // synchronous, <10 ms budget
    │      INVALID_STEP | STALE_REF | DISABLED | READONLY | OCCLUDED
    │      | OUT_OF_VIEWPORT | NOT_ACTIONABLE
    │    adapter.perform(step)
    │    afterRaw = adapter.observe()
    │    receipt = verifyAction(step, beforeRaw, afterRaw, {preflight})
    │      L1: value/checked 回读；URL；DOM/UIA mutation；XHR 2xx / error JSON
    │      L2: ROI 灰度像素 MSE > threshold 时可用
    │    receipt.status === UNVERIFIED_NO_EFFECT → router.recordVerificationFailure(ref) → stop
    │    success → router.recordVerificationSuccess(ref)
    │    intermediate and abortOnMutation → detectInterruption(prevSnap, afterSnap) → stop
    │
    └─ VERIFIED (n/n) | UNVERIFIED_NO_EFFECT | PRECHECK_FAILED | ABORTED_ON_MUTATION | ACTION_FAILED
```

`WAITING_FOR_HUMAN` 期间的 `observe` / `act_batch` / `inspect_roi` 都只返回等待块；只有 `resume_hitl` 可以推进。`resume_hitl("abort")` 清空冻结队列；`resume` 会重新 `observe`，对 `CAPTCHA` / `PASSWORD` 用 `HitlGate.stillBlocking` 确认障碍已消失，然后才继续冻结批次。仅忽略被批准的那一个 block key（code+ref），其他新 trigger 仍会再次进入闸门。

## 2. 24K 紧凑状态编译器（src/core/snapshot.ts）

- **保留规则**：`ACTIONABLE_ROLES`；`visual` / `iconOnly` / `badge` / `highRisk` / `keep` 显式保留；`heading`、`status`、`alert`、`dialog` 等少量语义地标。`generic`、`paragraph`、`statictext` 等布局/正文剪掉。
- **Ref / Box / State 渲染示例**：
  ```text
  [e14] input "收件人邮箱" val="" [box=420,180,260,32] state=required
  [e19] button "提交审批" [box=440,300,120,40]
  [e30] canvas "座位图" [box=600,200,400,300]
  ```
- **安全**：`inputType=password` 的值永远不会编码到快照；渲染为 `••••••`。
- **Skeleton**：当 `maxTokens`（默认 2800）被超出，或调用方传 `view="skeleton"`，输出 `view=skeleton` 的区域列表（elements / interactive / ≈tokens / sample），不列出全部节点；再用 `observe({region})` 获取 `view=drilldown` 的单区快照。
- **Token 估算**：`estimateTokens()` 是可复现的启发式（CJK 约 1 token/字，其他约 4 字符/token），不是 Qwen 分词器的精确计数。页面中的 1.2K–2.8K / 10K–14K / 24K 仍按 Proposal 的**目标口径**理解，不应被当作已测得的模型实耗。

## 3. State Diff 与 ContextLedger（src/core/context-ledger.ts）

- 按 `ref` 比较 role / name / value / box / state / badge / visual / iconOnly / inputType / region。
- 新增、消失、修改均可压缩为短行，如：
  ```text
  Δ epoch 2→3: +0 ~1 -0
  ~ [e14] input changed: value "128.50" → "128.500"
  ```
- `ContextLedger.ingest` 仅在观察发生变化时递增 step。保留最近 2 个 diff；更早的条目折叠为 `Step N: action → OUTCOME (+a ~m -r)`，硬截断到 40 token。
- 渲染顺序：折叠历史 → 最近 diff → 最新完整快照。`trimToBudget()` 在超过 `budgetTokens`（默认 24000）时先丢最旧的折叠摘要。测试覆盖 19 个连续状态修改的窗口折叠与收紧预算的驱逐行为。
- 当前实现**不**把该 24K 上下文自动 POST 给某个 LLM；实际对话宿主/上下文管理器读取 SDK/ MCP 返回的快照、diff、summary 自行拼装消息。
- 当单帧 compact 快照超过 2800 budget，`observe()` 返回 Skeleton 视图；引擎内部仍保留 canonical compact 作为后续 State Diff 的比较基线。`trimToBudget()` 不足以压缩一个本身就超过 24K 的单帧；此时应使用 Skeleton/Region drill-down，而不是把 canonical 帧当作模型上下文。

## 4. 稀疏视觉路由（src/core/router.ts）

| 信号 | 判定 | 产出 |
|---|---|---|
| T1 | 任意可见节点有 `visual`、role 属于 canvas/webgl/svg/custom-control、或 `iconOnly=true` | 列出 refs，提示走局部视觉 |
| T2 | `activeWindow`（缺省 viewport）宽>400 且高>300，且可交互节点 <3 | 说明面积与交互节点数 |
| T3 | `recordVerificationFailure(ref)` 连续 ≥2 次（成功后清零） | 定向升级该 ref |
| T4 | `inspect_roi` 显式调用 | route 中带 targetRef |

路由是纯函数/状态机，不自行调用 VLM。引擎可以在 `observe().visionRoute` 或失败结果中回传 triggers；模型可据此调用 `inspect_roi`。`SparseVisionRouter.reset()` 可清空失败计数。

## 5. ROI（src/core/roi.ts）

`computeRoi(targetBox, viewport, {padding=24})`：

- 长边先扩到不小于 448，再封顶 768；超出视口时会被裁剪；
- 返回 `x,y,width,height,longEdge,scale,estimatedImageTokens`（后者是启发式估算，不是真实模型 tokenizer 计数）；
- `normalizedToScreen({x,y}, roi, dpr)` 把 VLM 的 `[0,1000]` 坐标投回逻辑屏幕像素与 device 像素；
- `screenToNormalized` 可逆；`RoiCoordinateCache` 提供会话级 key→坐标缓存。

**未接入真实 VLM**：`VisionAdapter.inspect(request)` 是接口；`DemoVisionAdapter` 只是 CLI 演示的固定 fixture。真实 Qwen3-VL-2B/4B / PolyStrata / Ollama 端点留待 adapter 实现。

## 6. L0 前置守卫与推测式批量（src/core/preflight.ts, engine.ts）

- `preflightStep(step, observation, {expectedEpoch?})` 同步执行：`STALE_REF`、`DISABLED`、`READONLY`、`NOT_ACTIONABLE`、`OCCLUDED`、`OUT_OF_VIEWPORT`、`INVALID_STEP`。带 `durationMs`，但不拿环境相关的耗时做硬断言；目标预算为 <10ms。
- `act_batch` 在任何副作用前都通过 `HitlGate`；`expected_epoch` 不符时直接 `PRECHECK_FAILED/STALE_REF`，不执行任何步骤。
- 批次每次成功动作后：`observe → verify → ledger.ingest`。失败步骤不再继续。
- 中途中断来源：
  1. adapter 在观察里设置 `interruption` 字符串；
  2. 结构 fallback：新出现 `dialog` / `alertdialog` / `alert` / `menu` / `listbox`（`detectInterruption`）。
- `abort_on_mutation=false` 关闭上述中断检查，但每步 L0 预检仍然执行。
- 输入 value 属强字段的写操作，`select` 使用相同 value 回读策略；当前未提供键盘按键/滚轮/拖拽等其它 action op。

## 7. 跨层写后核验（src/core/verifier.ts）

`verifyAction(step, before, after, {preflight})`：

- **L0**：直接采纳调用者传入 preflight；失败返回 `L0_BLOCKED`。
- **L1**：
  - `fill` / `select` → 回读 `after` 同 ref 的 value 必须严格等于期望值；失败 `VALUE_MISMATCH`，`detail` 给出“逐字符键入”的修复提示。
  - `check` / `uncheck` → `after.checked === expected`；否则 `CHECKBOX_MISMATCH`。
  - `click` → URL 变化 / DOM-UIA 物质变化（排除 focus-only） / 2xx 网络事件 /（若提供 frames）L2 像素变化。都没有则 `NO_EFFECT`。
  - 4xx/5xx、`ok:false`、`{success:false}` / `{ok:false}` / `{error:...}` 的业务 JSON 一律 `NETWORK_ERROR`，即使同时有 DOM 变化也不通过。
- **L2**：`before.pixels[ref]` 与 `after.pixels[ref]` 同时存在时，计算灰度 MSE；`> 1.0` 记 PASS，否则 `PIXEL_UNCHANGED`。无 frames 时 L2 = `SKIPPED`。
- 任何报告成功的回执都是 `VERIFIED`；其余都是 `UNVERIFIED_NO_EFFECT`，并带有 `code`、`layers`、`evidence`、`diagnostics`、`epochBefore/After`。

## 8. HITL 硬闸门（src/core/hitl.ts）

- **确定性候选**（`detectHitlCandidates`，无模型参与）：
  - CAPTCHA：名称/属性含 reCAPTCHA、hCaptcha、Turnstile、slider captcha、captcha、人机验证、滑动验证、滑块验证、图形验证、验证码；
  - PASSWORD：`inputType=password` 或名称/属性含 password/密码；
  - HIGH_RISK_ACTION：步骤目标 `highRisk` 或名称含 支付/付款/转账/删除/发送邮件/授权登录 等；
  - SENSITIVE_PATH：步骤值以 `C:\Windows\`、`C:\Program Files\`、`/etc/`、`/System/`、`~/Library/`、`%APPDATA%` 等开头；
  - MODEL_REQUEST：`request_human_takeover`。
- **状态**：`HitlGate` 同一时刻只持有一个 `activeBlock`；`assess` 在有 active 时永远返回同一 block（不能通过再次调用清掉）。`clear(id)` 必须匹配 id。
- **恢复**：`resume_hitl("resume")` 在仍有 CAPTCHA/password 字段可见时返回 `STILL_WAITING_FOR_HUMAN`；清除后才继续原冻结批次。`abort` 立即丢弃且永不执行。
- 每次 block 都带 `id / code / reason / ref? / label? / suggestedHumanAction / snapshotEpoch`；等待时的结果只列 `allowedTools: ["resume_hitl"]`。
- 局限：以上启发式以**可见节点/步骤文本**为依据，并非真正的浏览器挑战检测器；它保证接到 `ComputerAdapter` 的 UIA/DOM 观察后是确定性、可测试的。

## 9. 最小权限 policy helper（src/core/policy.ts）

- `defaultBrowserPolicy(allowedOrigins)`：默认 `allowFileUrls=false`、`allowGlobalCookieExport=false`、`allowShellTool=false`；`allowedOrigins` 空 = deny by default。
- `checkUrlAgainstPolicy(url, policy)`：`file://` 恒拒；只接受在 `allowedOrigins` 中的 http/https origin。
- `validateBrowserPolicy`：拒绝通配符 origin、空 allowlist、允许文件/cookie/shell 的设置。
- `forbiddenToolNames`：拒绝 shell / bash / powershell / exec / run_command 一类 MCP 工具名；当前 server 工具集通过。
- `HumanInputGuard`：记录人类物理输入，冷却期内 `shouldYield` 为 true；供后续桌面驱动接入。
- 这些 helpers **不会自动拦截**尚未存在的 CDP/UIA 驱动；写真实 adapter 时必须调用。核心的 MCP 工具表当前不含任何 Shell 原语。

## 10. MCP / SDK / CLI

- `src/mcp/server.ts` 使用 `@modelcontextprotocol/sdk` 的 `McpServer` + `StdioServerTransport`。工具入参用 zod 声明，结果通过 text block 返回 JSON。MCP 连接建立后引擎是进程内单会话（demo adapter）。
- `src/sdk/client.ts` 用官方 `Client` + `StdioClientTransport` 做 TS SDK。`connectLocalSdk({cwd})` 用于测试与本仓库直接使用。
- `sdks/python/hybridact_sdk.py` 是stdlib 的 JSON-RPC stdio client（新行分隔消息），不依赖 `mcp` Python 包。
- `src/cli.ts` 子命令：`mcp` / `demo` / `doctor --json` / `bench [--reproduce]`。`doctor.ok` 只代表**关键运行时检查**通过；`restricted-cdp-driver`、`desktop-ax-uia-driver`、`local-vlm` 明确报告 `not-configured` 或 `demo-fixture-only`，不会伪装成已接通。

## 11. 自动测试（41 条）

| 文件 | 重点 |
|---|---|
| `test/snapshot.test.mjs` | 剪枝、密码掩码、Box/State、Skeleton、region drilldown、token budget |
| `test/ledger.test.mjs` | Diff、2-Diff window、≤40tok 折叠、24K 预算与其他预算裁剪 |
| `test/router.test.mjs` | T1/T2/T3/T4 的触发与重置 |
| `test/roi.test.mjs` | 448–768、图像 token 估计、归一化逆变换、缓存隔离 |
| `test/preflight.test.mjs` | L0 错误码与新 dialog 中断检测 |
| `test/verifier.test.mjs` | value/checkbox 回读、network、URL、DOM、像素阈值、L0 阻断 |
| `test/hitl.test.mjs` | 四类确定性触发、活动 block 锁定、仍需清除与 model request |
| `test/engine.test.mjs` | 完整 demo、stale epoch、T3、high-risk HITL、CAPTCHA clearance、abort、中断/预检失败、ROI |
| `test/policy.test.mjs` | allowlist、file://、wildcard、shell 工具拒绝、Yield-on-Human-Input |
| `test/bench.test.mjs` | 25 题清单 13 项校验、honest `measuredScores:null`、CLI doctor/bench JSON |
| `test/mcp.test.mjs` | 通过官方 MCP client 连接子进程：tools/list、observe、verified batch、fake success、HITL、ROI、request_human_takeover |

运行：`npm test`（先 `tsc` 编译再 `node --test`）。另：`sdks/python/test_smoke.py` 在 CI 中覆盖 Python SDK。

## 12. 尚未实现的 PDF 项目

- 真实受权限控制的 CDP target 连接、MV3 扩展桥接、Tab Group 白名单驱动；`allowed_origins` helper 已准备，但 adapter 未接。
- macOS AXUIElement 与 Windows UIA Invoke/ValuePattern 的后台无焦点驱动、Canvas 物理输入时的焦点保存/恢复、独立虚拟桌面。
- 本地 Qwen3-VL-2B/4B / PolyStrata / Ollama grounding 服务；目前只有 `VisionAdapter` 接口与 demo fixture。
- HybridBench-25 的 25 个完整沙盒/原生任务、Docker/Node 应用、SQLite/UIA/Canvas 事件评测器与完整 LLM 跑分、消融、外部框架横评。
- npm 发布（`npx @hybridact/mcp-server` 目前是规划形态，仓库用本地 `node dist/cli.js mcp`）。
- 将 P0 的 100% 零越权 Shell 等目标作为**设计目标**理解；本参考实现通过“不暴露 Shell 工具 + policy validator”提供最低限度的边界，未宣称经过第三方渗透测试或实测达成 SR/FSR 数字。

以上边界与剩余工作均不应被解读为已实现；如需继续，可从一个真实 `ComputerAdapter`（优先限制到某个测试 origin 的 CDP driver）与 1 个 HybridBench 沙盒起点接入，其他核心无需修改。
