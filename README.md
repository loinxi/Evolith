<div align="center">

# Evolith

**Give 24K models the ability to act.**

让 AI 智能体操作浏览器，并查验每一步是否生效。

[![CI](https://github.com/loinxi/Evolith/actions/workflows/ci.yml/badge.svg)](https://github.com/loinxi/Evolith/actions/workflows/ci.yml)
[![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522.12-417E38?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![License](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-3563D9)](#许可)

[快速开始](#快速开始) · [接入 MCP](#接入-mcp) · [SDK 示例](#sdk-示例) · [工具参考](#工具参考) · [测试与评测](#测试与评测)

</div>

## 点了「保存」，草稿真的存了吗？

报销页面显示「已保存」，浏览器却只发出了一条与保存无关的请求。智能体该继续提交，还是停下来检查？

Evolith 是一个开源的浏览器执行引擎。智能体通过 MCP 读取页面、操作控件，Evolith 把能核验的结果逐步返回。下面是[真实浏览器测试](test/browser.test.mjs)中的三种结果。

| 智能体的操作 | Evolith 观察到的结果 | 返回状态 |
| --- | --- | --- |
| 填写报销单并提交 | 字段和勾选状态与预期一致，提交请求收到匹配的成功回执 | `VERIFIED` |
| 点击「保存草稿」 | 提示文字变了，发出的却是无关请求 | `UNVERIFIED_NO_EFFECT` |
| 点击「发送邮件」 | 检测到高风险操作，在点击前暂停 | `WAITING_FOR_HUMAN` |

`VERIFIED` 表示这一步有可观察的证据。如果要确认报销单已入库，还要从记录列表中查到这笔报销。

## 快速开始

需要 **Node.js 22.12 或更高版本**，推荐 Node.js 24。内置演示使用内存中的报销页面，无需浏览器、模型或 API Key。

```bash
git clone https://github.com/loinxi/Evolith.git
cd Evolith
npm ci
npm run demo
```

演示会构建项目并运行一笔模拟报销。下面节选了控件快照和每一步的状态。

```text
[e2] input "报销事由" val="" [box=436,180,320,36] state=required
[e3] input "报销金额" val="" [box=436,236,320,36] state=required
[e4] checkbox "我已确认费用属实" [box=436,292,22,22]
[e5] button "提交审批" [box=436,350,136,40]
```

```text
submit batch: VERIFIED (4/4)
save draft: UNVERIFIED_NO_EFFECT
email: WAITING_FOR_HUMAN
```

想看真实浏览器完成同样的任务？安装 Chrome 或 Edge 后，在仓库根目录运行下面的测试。它会启动本地测试站点，验证表单提交、假保存、弹窗中断和人工接管。

```bash
npm run build
node --test test/browser.test.mjs
```

如果测试报告出现 `SKIP`，请将环境变量 `AXION_TEST_BROWSER` 设为 Chromium 系浏览器的可执行文件路径，再运行测试。

## 接入 MCP

Evolith 提供本地 stdio MCP 服务。由你使用的智能体或 MCP 客户端提供模型并决定下一步操作。

在支持 `mcpServers` 的客户端中加入以下配置。把脚本路径改为构建后的绝对路径，把 URL 换成你有权操作的测试页面。Windows 路径可以写成 `D:/projects/Evolith/dist/cli.js`。

```json
{
  "mcpServers": {
    "evolith": {
      "command": "node",
      "args": [
        "/absolute/path/to/Evolith/dist/cli.js",
        "mcp",
        "--browser", "https://example.com/",
        "--headed"
      ]
    }
  }
}
```

连接后，先让智能体执行一个只读任务。

> 用 Evolith 观察当前页面，列出链接及其 ref，告诉我哪些控件可以操作。暂时不要点击。

<details>
<summary><strong>选择运行方式或连接已有标签页</strong></summary>

下表中的参数追加在 `node dist/cli.js mcp` 后。直接从终端启动时，服务会等待客户端通过标准输入发送 MCP 消息。

| 运行方式 | 参数 | 行为 |
| --- | --- | --- |
| 内存演示 | 不加参数 | 使用模拟报销页面 |
| 独立浏览器 | `--browser https://example.com/` | 新建无头浏览器，添加 `--headed` 可看到窗口 |
| 指定浏览器 | `--browser https://example.com/ --executable "/path/to/chrome"` | 使用指定的 Chromium 系浏览器 |
| 已有标签页 | `--browser https://example.com/ --cdp http://127.0.0.1:9222` | 连接已启用本地调试的浏览器，必须恰好有一个标签页与完整 URL 匹配 |

CDP 只接受带端口的本机回环 HTTP 地址。使用专门的测试配置文件，并保持调试端口仅本机可访问。断开 Evolith 后，原标签页保持打开。

</details>

> [!IMPORTANT]
> 浏览器模式以起始 URL 的源为操作范围。请使用测试账号，并确认页面快照和局部截图可以交给所连接的客户端。命中人工接管规则时，浏览器模式会丢弃待执行队列。请在可见浏览器中手动完成敏感步骤，再调用 `resume_hitl` 并重新观察页面。内存演示则会恢复模拟队列。

## SDK 示例

下面两个示例都在内存演示里点击「保存草稿」。它们从最新快照查找按钮，并带上页面版本 `epoch`。预期输出为 `UNVERIFIED_NO_EFFECT NO_EFFECT`。

<details open>
<summary><strong>TypeScript / JavaScript</strong></summary>

构建后，将示例保存为仓库根目录的 `example.mjs`，运行 `node example.mjs`。

```js
import { connectLocalSdk } from './dist/index.js';

const client = await connectLocalSdk();
try {
  const { snapshot } = await client.observe();
  const save = snapshot?.elements.find(el => el.role === 'button' && el.name === '保存草稿');
  if (!snapshot || !save) throw new Error('未找到保存草稿按钮');

  const result = await client.actBatch(
    [{ op: 'click', ref: save.ref }],
    { expectedEpoch: snapshot.epoch },
  );
  console.log(result.status, result.receipts[0]?.code);
} finally {
  await client.close();
}
```

</details>

<details>
<summary><strong>Python</strong></summary>

Python 客户端只依赖标准库。将示例保存为仓库根目录的 `example.py`，运行 `python example.py`。本地 MCP 服务仍需要 Node.js 和构建产物。

```python
from sdks.python import AxionClient

with AxionClient() as client:
    snapshot = client.observe()["snapshot"]
    save = next(el for el in snapshot["elements"]
                if el["role"] == "button" and el.get("name") == "保存草稿")
    result = client.act_batch(
        [{"op": "click", "ref": save["ref"]}],
        expected_epoch=snapshot["epoch"],
    )
    print(result["status"], result["receipts"][0]["code"])
```

</details>

## 工具参考

| 工具 | 何时调用 | 关键参数 |
| --- | --- | --- |
| `observe` | 读取控件、位置、状态和页面版本 | `view`、`region` |
| `act_batch` | 按顺序执行点击、填写、选择、勾选或取消勾选 | `steps`、`expected_epoch`、`abort_on_mutation` |
| `inspect_roi` | 查看图表、画布等区域的局部截图 | `target_ref` 或 `region_rect`，以及 `query` |
| `request_human_takeover` | 智能体无法判断时主动暂停 | `reason` |
| `resume_hitl` | 人工处理后继续或终止 | `decision` 为 `resume` 或 `abort` |

页面跳转、弹窗出现或收到 `STALE_REF` 时，重新调用 `observe` 获取控件引用。若提交结果无法核验，先查询记录再决定是否重试，避免重复提交。

<details>
<summary><strong>24K 上下文预算如何分配？</strong></summary>

- **页面快照**保留可交互控件和关键状态。`observe` 默认使用自动视图。紧凑文本超过约 2,800 个估算 token 时，先返回区域概览，再用 `region` 查看具体控件。
- **操作历史**保留最新快照和最近两次状态变化，更早的变化折叠为简短摘要。24K 是引擎管理历史时的估算预算，客户端还需为提示词、工具定义和模型输出预留空间。
- **局部视觉**在遇到画布、控件稀少或同一目标连续核验失败时给出检查建议。显式调用 `inspect_roi` 可在浏览器模式下获取 PNG。未配置视觉模型时，返回 `ROI_CAPTURED` 和图片，图像解读交给客户端。

相关实现见[快照编译器](src/core/snapshot.ts)、[上下文管理](src/core/context-ledger.ts)、[视觉路由](src/core/router.ts)和[操作核验](src/core/verifier.ts)。

</details>

## 测试与评测

```bash
npm run typecheck
npm test
npm run bench:reproduce
```

[HybridBench-25](docs/hybridbench-25.md) 收录 25 个任务，覆盖复杂表单、假成功、画布、人工接管和跨应用流程。`bench:reproduce` 目前只校验[任务清单](benchmarks/hybridbench-25.json)的完整性，输出中的 `measuredScores` 为 `null`。仓库尚未发布模型实测成功率或节省 token 的比例。

当前可用的执行环境包括[内存模拟器](src/adapters/demo.ts)和 [Chromium 浏览器](src/adapters/browser.ts)。浏览器操作限于主文档。原生桌面驱动、本地视觉模型和完整的跨应用评测环境尚未内置。

## 许可

代码采用 [MIT](LICENSE-MIT) 或 [Apache-2.0](LICENSE-APACHE) 双许可，可任选其一。

设计参考《Linger 混合执行引擎与评测基准完整方案》。Linger 和 PolyStrata 是原方案中的上游对齐对象。Evolith 与 Simplex AI、ModelScope 无隶属关系。

> **名称说明**：项目现品牌为 **Evolith**。为了兼容已有接入，npm 包名与 CLI 命令 `axion` / `axion-mcp`、环境变量 `AXION_TEST_BROWSER`、以及既有 SDK 类名（如 `AxionClient`、`AxionEngine`）保持不变；它们是兼容标识，不是页面品牌。
