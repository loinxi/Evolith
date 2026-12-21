# Axion

**Give AI the ability to act across apps and browsers.**

Axion 是面向 AI 智能体的桌面与浏览器混合执行引擎。从网页检索到表格录入，它的目标是让小模型跨应用操作并核对结果。

[![Site checks](https://github.com/loinxi/Axion/actions/workflows/ci.yml/badge.svg)](https://github.com/loinxi/Axion/actions/workflows/ci.yml)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-2a63ff.svg)](#许可)

![Axion 首页](preview/desktop-hero.png)

> 当前仓库是 Axion 的**交互式官网 / 前端原型**。页面使用预设样例演示完整流程，不会操作真实电脑、访问账号或发送消息。

## 项目简介

- **课题来源**：魔搭 AI 公开赛 2027 · 课题 5.2
- **面向用户**：个人助手与编程智能体开发者
- **计划接入方式**：MCP 服务或开发工具包（SDK）
- **当前阶段**：前端原型，可体验模拟流程

为了让小模型操作电脑时不必每步分析整屏截图，Axion 优先读取网页元素和桌面控件（DOM、Windows UI Automation），遇到难以识别的图表或自绘按钮时，再按需分析局部截图；敏感操作先请求人工确认，写入后再回读核对结果。

## 页面内容

| 区块 | 内容 |
|---|---|
| Hero | “Give AI the ability to act across apps and browsers.” + 了解项目 / 查看演示 / 课题 5.2 入口 |
| 项目简介 | 产品定位、混合感知思路，以及课题来源、面向用户、接入方式、阶段 |
| 应用场景 | 整理论文资料、读取图表数据、确认邮件发送三张场景卡，可直达对应演示 |
| 工作原理 | 四项可展开机制：读取界面结构、按需识别局部图像、发送前请求确认、核对执行结果，配合动态流程图 |
| 评测计划 | 任务完成率、耗时与模型调用、上下文占用、人工接管四项计划指标；**目前尚无实测数据** |
| 交互演示 | 4 个模拟任务 × 3 种模式（混合 / 仅 DOM / 仅视觉），可单步查看、拖拽进度、自动播放、展开专注视图 |
| 对话框 | 开发文档、GitHub 仓库、演示使用指南 |
| 导航 | 桌面端右侧导航与 GitHub 入口；≤840px 折叠为汉堡菜单，带当前区块高亮与 Esc 关闭 |

![Axion 整页预览](preview/desktop-full.png)

更多预览：[移动端首屏](preview/mobile-hero.png) · [移动端整页](preview/mobile-full.png) · [演示运行态](preview/desktop-playground.png) · [GitHub 仓库对话框](preview/desktop-repository-dialog.png) · [移动端菜单](preview/mobile-menu.png)

## 交互演示

演示支持四个预设场景：

1. **论文整理到表格**：从 Paperbase 搜索结果提取标题和年份，写入桌面表格并回读核对。
2. **填写网页表单**：查看表单字段、填入姓名和邮箱、保存草稿并检查保存结果。
3. **识别图表峰值**：打开 analytics 画布，识别最高的柱子并记录、复核数值。
4. **发送前人工确认**：检查草稿与收件人，等待人工确认后再模拟发送；可取消。

三种模式：“混合”按需使用局部视觉，“仅 DOM”在画布或桌面写入步骤受阻，“仅视觉”模拟每一步都依赖截图。点击执行轨迹、拖动滑块或使用播放/重播按钮都可以推进或回看步骤。所有界面均为本地模拟数据，不会发起真实操作。

![Axion 交互演示](preview/desktop-playground.png)

## 本地预览

无需安装依赖或构建：

```bash
# 方式一：直接打开
start dist/index.html            # Windows
open dist/index.html             # macOS

# 方式二：使用任意静态服务器（推荐）
python -m http.server 4173 --directory dist
# → http://127.0.0.1:4173/
```

可选的静态检查（Node.js 24）：

```bash
node scripts/check-site.mjs
node --check dist/app.js
node --check dist/wave.js
```

GitHub Actions 会在 push / pull request 时运行上述检查（`.github/workflows/ci.yml`）。

## 目录

```text
Axion/
├─ dist/                          # 可直接发布的静态站点
│  ├─ index.html                  # 页面结构与语义化内容
│  ├─ styles.css / intro.css      # 基础视觉系统 + 首屏/导航补充样式
│  ├─ app.js                      # 场景数据、模拟界面、步骤状态、导航与对话框
│  ├─ wave.js                     # 早期粒子波纹 Canvas 脚本（当前页面未引用）
│  ├─ axion.svg / layers.svg      # 品牌标与项目简介插图
│  ├─ geist.woff2                 # 本地 Geist 可变字体
│  └─ Geist-LICENSE.txt           # 字体 SIL OFL 1.1 许可
├─ preview/                       # 1440px 桌面与 390px 移动端预览图
├─ scripts/check-site.mjs         # 无依赖静态完整性检查
├─ .github/workflows/ci.yml       # GitHub Actions 检查
├─ LICENSE-MIT / LICENSE-APACHE   # 项目双许可
└─ README.md
```

## 技术实现

- **纯静态前端**：原生 HTML、CSS、JavaScript，无框架、无构建步骤、无运行时依赖。
- **响应式布局**：从 320px 手机到 1749px 宽屏；导航在 840px 以下切换为移动端菜单。
- **可访问性**：语义化标题与区块、`aria-expanded` / `aria-controls`、`aria-current`、对话 `dialog`、键盘 Esc 关闭、减少动效偏好。
- **字体**：本地 Geist 可变字体（`geist.woff2`），按 SIL Open Font License 1.1 使用，许可原文见 [`dist/Geist-LICENSE.txt`](dist/Geist-LICENSE.txt)。
- **无外部 CDN**：所有样式、脚本、图标和字体均随仓库提供；外部链接只有赛事课题页与 GitHub。

## 数据与边界

- 评测数字为**计划与目标**，目前尚未发布实测数据；页面已明确标注。
- 演示是**前端原型**，使用预设样例；不会连接你的桌面、浏览器或任何账号。
- MCP 服务与 SDK 仍在规划中，仓库目前**不包含可安装的 MCP Server / SDK**。
- 站内 “GitHub” 入口打开仓库对话框，可前往 [loinxi/Axion](https://github.com/loinxi/Axion)。

## 许可

- 项目代码与文档：**MIT OR Apache-2.0 双许可**，可任选其一，详见 [`LICENSE-MIT`](LICENSE-MIT) 与 [`LICENSE-APACHE`](LICENSE-APACHE)。
- 字体：SIL Open Font License 1.1，详见 [`dist/Geist-LICENSE.txt`](dist/Geist-LICENSE.txt)。

`SPDX-License-Identifier: MIT OR Apache-2.0`
