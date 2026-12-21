# HybridAct-MCP · 项目方案站（明亮航空版）

[![CI](https://github.com/loinxi/Axion/actions/workflows/ci.yml/badge.svg)](https://github.com/loinxi/Axion/actions/workflows/ci.yml)
[![License: MIT OR Apache-2.0](https://img.shields.io/badge/license-MIT%20OR%20Apache--2.0-2a63ff.svg)](#许可)

GitHub 仓库：<https://github.com/loinxi/Axion>

根据《Linger 混合执行引擎与评测基准完整方案》制作的 **HybridAct-MCP** 项目介绍页。  
这一版保留项目原有内容与 PDF，视觉从 Linear 暗色改为**明亮航空**：日光天空、航线轨迹、光学镜片揭示结构化图层、固定磨砂导航与登机牌式信息条。

> 面向 24K 小模型的轻量混合执行引擎：结构化优先，稀疏视觉按需兜底；写操作跨层核验，敏感步骤确定性接管。

本地开发：`npm run dev` 后打开 <http://127.0.0.1:4173/>。本仓库暂未启用 GitHub Pages，在线预览请在本地运行。

![HybridAct-MCP 首页](preview/desktop-hero.png)

## 页面内容

| 区块 | 内容 |
|---|---|
| 100dvh Hero | 明亮日光天空 + Three.js 航线轨迹、Live Route 标签 `HYB-0418`、主 / 次 CTA、四格玻璃飞行信息栏、PDF 下载 |
| 光学镜片揭示图层 | 鼠标跟随的弹簧镜片，用 `clip-path: circle()` 揭开第二层「AX + DOM 结构化视图」；默认停在右上，移动鼠标可巡视整层，镜片扫过文案时还会出现该 DOM 元素的虚线 BoundingBox 与 `[e01]` 语义标签 |
| 01 · Signature Routes | 三条执行航路：结构化快路径 / 稀疏视觉兜底 / 确定性人工接管；带航线弧、from → via → to、关键数字与 MCP 原语条 |
| 02 · Fleet | 四个子系统作为引擎舰队横向滚动：紧凑状态编译器、稀疏视觉路由、推测式批量执行器、安全闸门 × 跨层写后核验；支持拖拽、箭头、触控滑动与 snap |
| 03 · Trust by Construction | L0–L2 写后核验、`UNVERIFIED_NO_EFFECT` 回执、HITL 硬状态机与触发条件，以及最小权限 / 无焦点 / Yield-on-Human-Input / 零越权 Shell |
| 04 · HybridBench-25 | 25 题出发板：Cat-A ~ Cat-E 与判分器、18 + 7 组成、6 项指标、五组消融、外部基线与复现命令；标注 `design targets · not measured yet` |
| 05 · Flight Log + Crew | Proposal → Phase 1 → Phase 2 → Phase 3 里程碑、验收物、A/B/C 三个角色 |
| 06 · Open Source | MCP Server / SDK、HybridBench-25 Dataset、Local VLM、Trace Replay Dashboard、计划中的 CLI、Linger PR、GitHub ⇄ ModelScope |
| Closing + Footer | Final CTA 与完整方案下载、项目 / 生态 / 资源链接 |

## 技术栈

- **React 18.3.1** + **React DOM 18.3.1**
- **TypeScript 7.1.2** + **Vite 8.4.4**
- **Tailwind CSS 4.3.5**（通过 `@tailwindcss/vite`）：布局、颜色、响应式与基础视觉系统；`src/styles.css` 仅保留天空场景、蓝图网格、镜片、滚动条等复杂效果
- **Framer Motion 15**：Hero 入场 stagger、视口入场 `whileInView`、卡片 / CTA 悬停 `whileHover`、移动端菜单 `AnimatePresence`、路径 `pathLength` 生长、镜头弹簧
- **lucide-react 1.94**：全部界面图标
- **Lenis 1.3.32**：平滑滚动与锚点导航；`prefers-reduced-motion` 时不初始化 Lenis，内容立即显示
- **Three.js 0.187.0**：Hero 中的 4 条弧形飞行轨迹与沿曲线移动的光点（`src/components/FlightCanvas.tsx`）
- 字体（Inter、Noto Sans SC、JetBrains Mono、Instrument Serif）通过 `@fontsource` 本地打包，无外部 CDN 依赖

## 交互

- **光学镜片**：指针在 Hero 内移动时，两个 `useSpring` 驱动的圆心更新 `circle(148px at x y)`；`hero-blueprint` 图层始终停留原位，被镜片圆形裁出。图层里有紧致快照面板，也用 `getBoundingClientRect()` 为标题、简介、CTA、Live Route 及飞行信息栏实时测量虚线 DOM 框（含 `[e01]…[e05]` 标签）。桌面 1024–1279 使用右上紧凑镜头，≥1280 回到右中默认位置；`<1024` 不显示镜片（无鼠标的移动端保持画面干净）。
- **导航**：固定顶部、磨砂背景；≥1024 展开完整导航，<1024 折叠为汉堡菜单（点击导航项 / Escape 自动关闭）。
- **Fleet 横向滚动**：桌面可用箭头按钮或按住拖拽，触屏直接横扫；原生 scroll-snap、进度条、当前序号与上一项 / 下一项禁用态；第 4 张卡片后还有一张「下一架，等你一起上线」的邀请卡。
- **滚动叙事**：Lenis 接管滚轮平滑滚动；锚点点击 `lenis.scrollTo(section)`，当 `prefers-reduced-motion` 生效时回退为原生锚点跳转。
- **无障碍**：跳过主要内容链接、语义化标题层级、按钮 aria-label、菜单键盘关闭、焦点环、`aria-hidden` 装饰层。
- 响应式已检查 1440 / 1366 / 1280 / 1024 / 1023 / 768 / 430 / 390 / 360，无页面横向溢出；Hero 高度在常见视口等于 100dvh，并通过内容容纳检查。

## 开发

```bash
npm install
npm run dev        # http://127.0.0.1:4173
npm run typecheck  # tsc --noEmit
npm run build      # 产物 dist/，内含 proposal.pdf
npm run preview    # 预览 dist/
```

仓库配置了 GitHub Actions CI（`.github/workflows/ci.yml`）：每次 push / pull request 都会执行 `npm ci`、`npm run typecheck` 与 `npm run build`。Node 版本固定为 24（`.nvmrc`）；Vite 8 的受支持范围同时写在 `package.json#engines` 中。

## 目录

```text
hybridact/
├─ .github/workflows/ci.yml      # CI：npm ci → typecheck → build
├─ LICENSE-MIT / LICENSE-APACHE  # MIT OR Apache-2.0 双许可
├─ .nvmrc                         # Node 24
├─ src/
│  ├─ App.tsx                    # 区块组合、Lenis 初始化、锚点处理
│  ├─ styles.css                 # Tailwind 入口 + 主题 token + 特殊场景样式
│  ├─ main.tsx
│  └─ components/
│     ├─ Navbar.tsx              # 固定磨砂导航 + <1024 折叠菜单
│     ├─ Hero.tsx                # 100dvh Hero / Live Route / 镜片 / 飞行信息栏
│     ├─ FlightCanvas.tsx        # Three.js 飞行轨迹与光点
│     ├─ SignatureRoutes.tsx     # 第二屏：三条执行航路
│     ├─ Fleet.tsx               # 横向滚动舰队 + 拖拽 / 箭头 / snap
│     ├─ TrustSection.tsx        # L0–L2 核验与人工接管
│     ├─ BenchmarkSection.tsx    # HybridBench-25
│     ├─ RoadmapSection.tsx      # Flight Log + Crew
│     ├─ EcosystemSection.tsx    # 开源资产与终端示意
│     ├─ Closing.tsx             # 蓝色 Final CTA + Footer
│     ├─ Reveal.tsx              # Framer Motion whileInView 封装
│     └─ BrandMark.tsx           # 双通道品牌标（结构蓝 / 视觉橙）
├─ public/proposal.pdf           # 完整方案 PDF（8 页，原文件复制）
├─ preview/                      # 最终截图（桌面 / 移动 / 各区块）
├─ dist/                         # 构建产物
└─ index.html
```

## 截图

- [桌面端整页](preview/desktop-full.png) · [手机端整页](preview/mobile-full.png)
- [首屏](preview/desktop-hero.png) · [镜片移到另一处](preview/desktop-hero-lens.png) · [移动端首屏](preview/mobile-hero.png) · [移动端菜单](preview/mobile-menu.png)
- 分段：[Signature Routes](preview/desktop-routes.png) · [Fleet](preview/desktop-fleet.png) · [Trust](preview/desktop-trust.png) · [HybridBench-25](preview/desktop-benchmark.png) · [Flight Log](preview/desktop-roadmap.png) · [Open Source](preview/desktop-ecosystem.png) · [Closing](preview/desktop-closing.png)

## 内容口径

- 页面内容来自用户提供的 8 页方案 PDF；`public/proposal.pdf` 为其副本。飞机、航线、航班号是执行引擎的视觉隐喻，不表示航空公司或真实航班。
- `≥90%`、`0`、`50–65%`、`1.2K–2.8K tokens` 等数字是**方案设计目标 / 估算**，不是实测结果；HybridBench-25 区已直接标注 `design targets · not measured yet`，页脚再次注明。
- 页面的 `HYB-0418` 为展示用呼号；Hero 的「飞行信息」是 **Illustrative telemetry**，页面顶部有明示。
- `HybridAct-MCP` 为方案中的暂定名；`npx @hybridact/mcp-server` 为**计划中的 CLI 形态**（终端卡右上标 `PLANNED INTERFACE`，底部写「接口形态示意」）。
- 外链仅指向 Linger、PolyStrata、ModelScope、Model Context Protocol 的官网 / 官方仓库；未编造 HybridAct 的 GitHub 地址。

## 视觉 token 快记

- 天空：`#65B1FF → #8CCAFF → #BFE3FF → #E6F6FF → #FFF8EB`，叠加日光径向渐变与双层云海
- 墨色 `#0B1F3A`；纸白 `#F6FAFF`；云蓝 `#E8F4FF`；线色 `#D7E4F0`
- 结构蓝 `#2A63FF` / 深蓝 `#153DA8`，视觉橙 `#FF7847`，验证绿 `#10A37F`，人工紫 `#6A5DF5`，高光金 `#FFCE6A`
- 圆角 18–42px；发丝描边以 `ink/10` 为主；标题字距 `-0.035em ~ -0.06em`；标签为 7–10px JetBrains Mono 大写
- 主标题与正文最大行宽 ~790px / 640px；核心内容栅格 `max-w-[1320px]`

## 许可

本项目采用 **MIT OR Apache-2.0 双许可**，你可以任选其一：

- [MIT License](LICENSE-MIT)
- [Apache License 2.0](LICENSE-APACHE)

`SPDX-License-Identifier: MIT OR Apache-2.0`
