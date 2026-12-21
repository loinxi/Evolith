# Axion

**Give 24K models the ability to act.**

Axion is an open-source computer-use engine for models with a 24K context window. It condenses interface state, requests vision only when needed, verifies actions and pauses for human review.

[![CI](https://github.com/loinxi/Axion/actions/workflows/ci.yml/badge.svg)](https://github.com/loinxi/Axion/actions/workflows/ci.yml)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-2a63ff.svg)](#许可)

> Axion 已实现**驱动无关的执行内核、MCP 协议层、CLI / SDK 与评测清单**，并提供可运行的内存模拟器和测试。
> 它还不是可立即操纵真实浏览器的成品 Agent：受限 CDP / MV3、macOS AX / Windows UIA 驱动与本地 VLM 是明确的集成接口，见[当前边界](#当前边界)。

## 核心机制

- **24K 紧凑状态编译器**：剪掉布局节点、隐藏节点和静态长文，只保留可交互控件、语义地标、关键徽标与视觉盲区容器；为节点注入短 `ref`、`[box=x,y,w,h]`、值、状态。超大页面自动返回 **Skeleton**，再按 `region` 下钻。
- **滑动窗口 State Diff**：只保留「最新完整快照 + 最近 2 步 Diff」，更早的观测折叠为 ≤40-token 的单行动作摘要；ContextLedger 将渲染窗口裁剪到 ≤24,000 估计 tokens。单帧超过 2800 预算时 `observe` 自动返回 Skeleton 视图，不会再让这一帧完整进入模型上下文。
- **确定性稀疏视觉路由 T1–T4**：显式视觉容器 / 结构稀疏 / 连续两次写后核验失败 / 模型显式 `inspect_roi`。视觉不在常规循环里。
- **有界 ROI**：长边 448–768 px 的裁剪、estimated image token 150–350、`[0,1000]` 归一化坐标到屏幕/DIP/DPR 的逆变换、会话级坐标缓存。
- **推测式批量执行**：`act_batch(steps[], expected_epoch?, abort_on_mutation?)`。每步执行前做同步 L0 预检；中途出现新 dialog/menu/alert 或 adapter 中断信号时在断点停住。
- **跨层写后核验**：`VERIFIED` 必须有读回证据——value/checked 回读、DOM/UIA 变化、URL 变化、XHR/Fetch 2xx 或 ROI 像素差分。否则明确返回 **`UNVERIFIED_NO_EFFECT`** 与诊断。
- **执行层 HITL 硬闸门**：CAPTCHA、密码框、支付/转账/永久删除/发送邮件/授权登录、敏感系统路径、模型申报都会进入 `WAITING_FOR_HUMAN`；等待期间除了 `resume_hitl` 其他工具被锁。`resume` 会重新观察并确认 CAPTCHA/密码障碍已清除，再继续冻结的批次；`abort` 丢弃队列。
- **标准 MCP stdio server**：使用官方 `@modelcontextprotocol/sdk` transport，提供 `observe` / `act_batch` / `inspect_roi` / `resume_hitl` / `request_human_takeover`。

```text
RawObservation
   │  compileSnapshot()         语义剪枝 · ref · box · state · Skeleton
   ▼
CompactSnapshot ──► ContextLedger   最新快照 + 2 Diffs + ≤40tok 折叠摘要 ≤ 24K
   │
   ├──► SparseVisionRouter   T1 / T2 / T3 / T4 → ROI crop → VisionAdapter
   │
ActionStep[]
   │  L0 preflight: alive · epoch · enabled · readonly · occlusion · viewport
   ▼
HitlGate（不可绕过）── WAITING_FOR_HUMAN ──► resume_hitl → re-observe & clearance check
   │ approved
   ▼
adapter.perform → observe → verifyAction (L1 struct/net, L2 pixel) → VERIFIED | UNVERIFIED_NO_EFFECT
```

## 快速开始

要求 Node.js ≥ 22.12（`.nvmrc` 固定 24）。Python 仅用于可选的 Python SDK。

```bash
npm ci
npm run build
npm test              # 41 个 node:test 用例：核心、Engine、MCP stdio、基准清单
npm run typecheck

node dist/cli.js demo # 内存模拟流程：批量填写 → 验证 → 假成功陷阱 → HITL → ROI
node dist/cli.js doctor --json
node dist/cli.js bench --reproduce
node dist/cli.js mcp  # 启动 stdio MCP server
```

`npm run demo` / `mcp` 当前使用一个**模拟的报销审批应用**（`MemoryAdapter`）。demo 会展示：

1. 4 步批量执行（填写 2 个字段 → 勾选 → 提交）全部拿到 `VERIFIED`；
2. 点击“保存草稿”但没有任何生效证据 → `UNVERIFIED_NO_EFFECT / NO_EFFECT`，应用层返回成功也不算数；
3. 点击“发送邮件通知” → `WAITING_FOR_HUMAN / HIGH_RISK_ACTION`，`resume_hitl("resume")` 后才继续并拿到网络 2xx 回执；
4. T4 `inspect_roi` 的 ROI 裁剪与坐标映射（返回的是 **DemoVisionAdapter 固定 fixture**，不是真实 VLM）。

全部演示操作只发生在内存里，不会访问真实浏览器、桌面或账号。

构建后，运行 `node dist/cli.js --help` 查看 Axion 命令行帮助。通过本地 `npm link` 注册命令后，可直接使用 `axion demo` 或 `axion mcp`。

### 接入 MCP 客户端

先在仓库根目录 `npm run build`，然后把下面的命令配置为任意 MCP stdio 客户端即可（路径换成绝对路径）：

```json
{
  "mcpServers": {
    "axion": {
      "command": "node",
      "args": ["/absolute/path/to/Axion/dist/cli.js", "mcp"]
    }
  }
}
```

`observe` 返回的 `snapshot.epoch` 可以传回 `act_batch.expected_epoch` 以防使用过期 ref。等待人工批准时客户端应停止自动推进，展示 `block` / `suggestedHumanAction`，由人类决定后再调用 `resume_hitl`。

## MCP 工具

| 工具 | 主要参数 | 返回 |
|---|---|---|
| `observe` | `view?: "auto" \| "compact" \| "skeleton"`，`region?: string` | 紧凑快照文本、epoch、stats、context summary、T1/T2/T3 路由结果 |
| `act_batch` | `steps[]`：`{op: click\|fill\|select\|check\|uncheck, ref, value?}`；`expected_epoch?`；`abort_on_mutation?` | 每步 receipt；`VERIFIED` / `UNVERIFIED_NO_EFFECT` / `PRECHECK_FAILED` / `ABORTED_ON_MUTATION` / `WAITING_FOR_HUMAN` |
| `inspect_roi` | `target_ref?` 或 `region_rect?`；`query` | ROI 几何、estimated image tokens、视觉答案/屏幕坐标、T4 路由 |
| `resume_hitl` | `decision: "resume" \| "abort"` | 重新观察并核验障碍后继续冻结批次，或丢弃队列 |
| `request_human_takeover` | `reason` | 进入同一个 `WAITING_FOR_HUMAN` 闸门，不能自行绕过 |

工具结果在 MCP text block 中返回 JSON。`UNVERIFIED_NO_EFFECT` 的 `diagnostic` 会指出读回差异、遮挡或未观察到效果的证据，供模型在下一轮自我修正。

## SDK

### TypeScript

```ts
import { connectLocalSdk } from './dist/index.js';

const client = await connectLocalSdk({ cwd: process.cwd() });
const observation = await client.observe();
const result = await client.actBatch(
  [{ op: 'fill', ref: 'e2', value: '客户拜访交通费' }],
  { expectedEpoch: observation.snapshot!.epoch },
);
await client.close();
```

主入口 `dist/index.js` 导出执行引擎 `AxionEngine`、适配器接口和客户端 `AxionSdkClient`。仅使用 MCP 客户端时，也可以从 `dist/sdk/client.js` 导入 `connectLocalSdk`。

### Python

Python 客户端仅依赖标准库。将 `sdks/python` 加入 `PYTHONPATH` 后可直接导入 `axion_sdk`。

```python
from axion_sdk import AxionClient

with AxionClient() as client:
    obs = client.observe()
    result = client.act_batch(
        [{"op": "fill", "ref": "e2", "value": "客户拜访交通费"}],
        expected_epoch=obs["snapshot"]["epoch"],
    )
    print(result["status"])
```

源码在 [`sdks/python/axion_sdk.py`](sdks/python/axion_sdk.py)，`python sdks/python/test_smoke.py` 做最小端到端验证。`AxionClient` 默认从仓库根目录启动 `dist/cli.js mcp`，也可传入自定义 `command/args/cwd/env`。

## HybridBench-25

[`benchmarks/hybridbench-25.json`](benchmarks/hybridbench-25.json) 是冻结的 25 题目录草案：

- 5 类 × 5 题：Cat-A 多步复杂表单 / Cat-B 复杂 DOM 与假成功 / Cat-C Canvas 自绘盲区 / Cat-D 异常弹窗、验证码与 HITL / Cat-E Desktop + Web 闭环
- 18 个 `sandbox` + 7 个 `public-native`
- 6 项指标、5 组消融、3 条外部基线

`npm run bench:reproduce` **只验证目录的完整性**（25 题、5×5、18+7、evaluator 绑定等 13 项 contract check），并输出 `bench-artifacts/hybridbench-25-catalog-check.json`。输出中的 `measuredScores` 明确为 `null`：本仓库**没有伪造任何 SR/FSR 实测值**。真实 25 题的 Docker / Node 沙盒、UIA/AX 原生应用、已登录 Web 评测器与 LLM 横评仍未实现，详见 [docs/hybridbench-25.md](docs/hybridbench-25.md)。

## 当前边界

| PDF 中的交付 | 本仓库状态 |
|---|---|
| 紧凑快照、Skeleton + Region drill-down、BoundingBox 注入 | **已实现并有测试** (`src/core/snapshot.ts`) |
| 最新快照 + 2 Diffs + ≤40tok 历史折叠、24K 预算 | **已实现并有测试** (`src/core/context-ledger.ts`) |
| 无框架依赖的 `engine` / preflight / verifier / HITL 状态机 | **已实现并有测试** |
| MCP stdio server、TypeScript SDK、Python SDK | **已实现**；stdio 端到端由 `node:test` 与 Python smoke 覆盖 |
| T1–T4 路由、ROI 几何/坐标逆变换/缓存、VisionAdapter | **已实现**；真实本地 VLM 服务未内置（demo 用固定 fixture adapter） |
| 受限 CDP / MV3 扩展桥接、`allowed_origins` 策略 | **边界与 policy helper 已写** (`src/core/policy.ts`)；实际 CDP/扩展驱动未实现 |
| macOS AX / Windows UIA 无焦点后台驱动、硬件输入退避 | **未实现**；只定义 `ComputerAdapter` 接口与 `HumanInputGuard` |
| HybridBench-25 25 题目录、6 指标、5 消融、3 基线 | **目录草案 + catalogue 自检**；沙盒/评测器/模型实跑未实现 |
| Docker 评测沙盒、HITL 模拟人工脚本、完整消融与横评 | **未实现**，Phase 1–2 |
| npm 包 `axion-mcp` 发布 | package 已可 `npm run build`、`node dist/cli.js mcp`，**未发布 npm** |

这个边界是刻意的：先交付能跑、能被测试、能被其他 adapter 复用的核心，而不是用假接口宣称已经具备真实桌面控制。真实驱动接入时只需实现 `ComputerAdapter`：

```ts
interface ComputerAdapter {
  readonly name: string;
  readonly kind: string;
  observe(): Promise<RawObservation>;
  perform(step: ActionStep): Promise<void>;
  health?(): Promise<AdapterHealth>;
}
```

适配器需要自己保证：只连接用户明确授权的 Tab/进程；`file://` 与跨源 cookie 导出禁用；后台无焦点优先；硬件级输入前检查遮挡并在人类物理输入时立即退避。核心层不暴露任何 Shell/Bash 工具，`policy.ts` 的 `forbiddenToolNames()` 与 `validateBrowserPolicy()` 可作为接入时的最低检查。

## 仓库结构

```text
src/
  types.ts                RawObservation / CompactSnapshot / ActionStep / receipts …
  constants.ts            thresholds, action roles, HITL patterns, 24K limits
  core/
    snapshot.ts           24K compiler, Skeleton, region drill-down, compact renderer
    context-ledger.ts     State Diff, 2-Diff window, ≤40-token folding, 24K trim
    router.ts             T1–T4 deterministic sparse-vision router
    roi.ts                448–768px ROI, [0,1000] inverse mapping, coordinate cache
    preflight.ts          L0 guard + interruption detection
    verifier.ts           L1/L2 post-action verifier + UNVERIFIED_NO_EFFECT
    hitl.ts               deterministic feature probes + non-bypassable gate
    policy.ts             allowed_origins / file:// / shell checks, HumanInputGuard
    engine.ts             end-to-end orchestration, frozen batch, resume flow
  adapters/
    memory.ts             deterministic in-memory adapter (tests/demo)
    demo.ts               simulated expense app + fixture VisionAdapter
  mcp/server.ts           official MCP SDK stdio tools
  sdk/client.ts           TypeScript SDK (official MCP client)
  bench/benchmark.ts      HybridBench-25 loader + contract checks
  cli.ts                  mcp | demo | doctor --json | bench --reproduce
  index.ts                public exports
benchmarks/hybridbench-25.json
sdks/python/axion_sdk.py
test/                     41 node:test cases across 11 files
docs/architecture.md      implementation map against the proposal
docs/hybridbench-25.md    benchmark catalogue, evaluators, metrics and status
```

## 验证

```bash
npm run typecheck     # tsc --noEmit
npm test              # 41/41 pass (core, engine, MCP stdio, policy, bench)
npm run bench:reproduce
python sdks/python/test_smoke.py
```

CI（`.github/workflows/ci.yml`）在 Node 24 上执行 `npm ci`、typecheck、全部测试、benchmark catalogue 自检、demo walkthrough 与 Python SDK smoke。

## 许可

项目代码：**MIT OR Apache-2.0**，任选其一，详见 [`LICENSE-MIT`](LICENSE-MIT) 与 [`LICENSE-APACHE`](LICENSE-APACHE)。
`SPDX-License-Identifier: MIT OR Apache-2.0`

Axion 的设计参考了《Linger 混合执行引擎与评测基准完整方案》。Linger 和 PolyStrata 是原方案中的上游对齐对象。Axion 与 Simplex AI、ModelScope 无隶属关系。
