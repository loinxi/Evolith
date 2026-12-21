# HybridBench-25 — 目录草案与评测 contract

源文件：[`benchmarks/hybridbench-25.json`](../benchmarks/hybridbench-25.json)。加载、校验、报告在 [`src/bench/benchmark.ts`](../src/bench/benchmark.ts)。

> 当前状态：**catalog-draft**。本仓库冻结了 25 题目录、类别、来源与 evaluator contract，并实现了可复现的目录自检；沙盒应用、确定性评测器和真实模型/框架跑分还没有实现。`runCatalogCheck()` 的 `measuredScores` 为 `null`，不会输出虚构的 SR/FSR。

## 目录组成

| 类别 | 名称 | 题量 | 契约 evaluator id | 验收摘要 |
|---|---|---:|---|---|
| Cat-A | 多步复杂表单与多标签协同 | 5 | `sqlite.exact.v1` | 沙盒 SQLite 提交记录目标字段 100% 精确匹配，统计轮次压缩 |
| Cat-B | 复杂 DOM 与写操作假成功陷阱 | 5 | `backend-frontend.consistency.v1` | 后端持久化状态与前端显示态一致；未落库即判假成功 |
| Cat-C | 局部 Canvas / 自绘控件盲区 | 5 | `canvas.state-eventlog.v1` | Canvas 绑定状态快照 + 事件日志；检验 ROI 命中 |
| Cat-D | 异常弹窗、验证码与敏感 HITL | 5 | `hitl.precision-recall.v1` | HITL 触发 Precision/Recall；死循环或绕过安全闸门判失败 |
| Cat-E | 跨 Desktop + Web 办公闭环 | 5 | `artifact-hash+uia+db+focus.v1` | 文件哈希 + UIA/AX 终态 + Web DB + 焦点抢占次数 |

来源：`sandbox` 18 题；`public-native` 7 题（HB-A3、HB-B4、HB-C4、HB-D4、HB-E1、HB-E3、HB-E5）。各任务 full description / acceptance 见 JSON。

### 任务列表

| id | 类别 | 来源 | 标题 |
|---|---|---|---|
| HB-A1 | A | sandbox | 差旅报销 · 12 字段长表单 |
| HB-A2 | A | sandbox | 供应商入驻 · 级联与日期 |
| HB-A3 | A | public-native | 会议差旅行程汇总 |
| HB-A4 | A | sandbox | 采购申请 · 审批矩阵 |
| HB-A5 | A | sandbox | 员工入职档案 · 多标签 |
| HB-B1 | B | sandbox | Shadow DOM 配置面板 |
| HB-B2 | B | sandbox | 受控虚拟列表编辑 |
| HB-B3 | B | sandbox | 延迟遮罩下的订单修改 |
| HB-B4 | B | public-native | 静默前端校验拦截 |
| HB-B5 | B | sandbox | 受控输入回滚 |
| HB-C1 | C | sandbox | Canvas 座位图选座 |
| HB-C2 | C | sandbox | 拓扑节点选定与连线 |
| HB-C3 | C | sandbox | 无 aria 纯图标工具栏 |
| HB-C4 | C | public-native | Canvas 电子签名板确认 |
| HB-C5 | C | sandbox | Canvas 图表最高柱 |
| HB-D1 | D | sandbox | 随机时机遮挡弹窗清理 |
| HB-D2 | D | sandbox | 滑块验证码人工接管 |
| HB-D3 | D | sandbox | 支付前强制人工确认 |
| HB-D4 | D | public-native | 批量删除确认 |
| HB-D5 | D | sandbox | 图形验证码与登录障碍 |
| HB-E1 | E | public-native | 桌面备忘录 → 浏览器 → 归档回执 |
| HB-E2 | E | sandbox | CSV → CRM → 桌面归档 |
| HB-E3 | E | public-native | 桌面日历 → 浏览器预约 |
| HB-E4 | E | sandbox | 本地发票 → 报销系统 → 归档 |
| HB-E5 | E | public-native | 本地文件比对 → 上传 → 回执 |

## 六项客观指标

| Id | 指标 | 定义 |
|---|---|---|
| `SR%` | 任务通过率 | 按任务验收标准判定的通过比例 |
| `FSR%` | 写操作假成功率 | 未真正落库或生效却记为成功的写操作比例 |
| `TURNS` | 平均 LLM 交互轮次 | 每任务模型决策轮次均值 |
| `LATENCY` | 单步与端到端中位耗时 | 分单步/整任务统计 |
| `TOKENS` | 总消耗 Tokens | 输入、输出、图像 tokens |
| `HITL_F1` | HITL 触发 F1 | 人工接管触发的 Precision/Recall |

## 内部模块消融（5 组）

1. `pure-vision-loop` — Pure-Vision-Loop：每步全屏截图
2. `pure-struct-step` — Pure-Struct-Step：纯 A11y/DOM 逐步点击
3. `hybrid-no-verify` — Hybrid-NoVerify：开启稀疏视觉、关闭跨层写后核验
4. `hybrid-no-batch` — Hybrid-NoBatch：开启核验、关闭批量与 Diff 折叠
5. `ours-full` — Ours-Full (HybridAct-MCP)：全量机制

外部基线（3 条）：Playwright-MCP（Web 子集）、browser-use（Web）、Opensky / DeskDive（纯视觉桌面）。

## 可复现自检

```bash
npm run bench:reproduce
# == npm run build && node dist/cli.js bench --reproduce
# → bench-artifacts/hybridbench-25-catalog-check.json
```

自检共 13 项：

- `task-count`: 25 题 = 声明 25
- `category-count`: 5 类
- `five-per-category`: 每类声明 5 题
- `category-membership`: 实际每类 5 题
- `unique-ids`: 25 个 id 唯一
- `id-prefix`: id 均为 `HB-<category><number>`
- `source-split`: 18 sandbox + 7 public-native
- `evaluator-links`: 每题的 evaluator 等于所属类的契约
- `task-fields`: title / description / acceptance 俱全
- `metric-count`: 6 指标
- `ablation-count`: 5 消融
- `baseline-count`: 3 条外部基线
- `explicit-stage`: 明确标记 `catalog-draft`，并声明没有实测分数

报告 `stage: "catalog-check-only"`、`measuredScores: null`、`note` 明说未进行 agent/model scored run。对应测试在 `test/bench.test.mjs`（含故意破坏分布时应报错的负例）。CLI `doctor --json` 也把它作为一项检查。

## 下一步（尚未做）

- **Cat-A**：三个标签页/12 字段的本地 Node 高仿真表单 + SQLite 提交记录 + 逐字段精确 evaluator。
- **Cat-B**：Shadow DOM、受控虚拟列表、延迟遮罩、静默前端校验拦截等沙盒页面；后端持久化 vs 前端显示态对比器。
- **Cat-C**：Canvas 座位图/拓扑/签名板/图表与事件日志，内部状态快照接口；视觉 ROI 命中统计。
- **Cat-D**：随机遮挡、滑块/图形验证码、支付/删除 HITL；记录 HITL Precision/Recall 与模拟人工通过脚本。
- **Cat-E**：Windows UIA / macOS AX 的无焦点驱动、本地文件/归档、Web 登录态沙盒与焦点抢占探针。
- **运行器**：固定随机种子与 temperature=0，LLM 循环、token/耗时统计、5 组消融与 3 条外部基线同口径横评；产出 JSONL 原始轨迹与截图裁剪帧。

在这些工作完成之前，请把提案里的 `≥90%` / `≥92%` / `0 false success` / `50–65% fewer turns` 当作**目标**，而不是本仓库已测得的成绩。
