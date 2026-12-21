import { Terminal } from 'lucide-react';
import { Reveal, SectionTag } from './Reveal';

const CATEGORIES = [
  {
    code: 'CAT-A',
    title: '多步复杂表单与多标签协同',
    description: '跨 3 个标签页检索规格，汇总填报 12 字段长表单：级联下拉、日期选择器、动态增删行。',
    evaluator: 'SQLite 提交记录 100% 精确匹配',
    accent: 'text-azure-deep',
  },
  {
    code: 'CAT-B',
    title: '复杂 DOM 与写操作假成功陷阱',
    description: 'Shadow DOM 配置面板、受控虚拟列表、延迟遮罩与静默前端校验拦截。',
    evaluator: '后端持久化状态 = 前端显示态',
    accent: 'text-[#117d8d]',
  },
  {
    code: 'CAT-C',
    title: 'Canvas / 自绘控件盲区',
    description: '座位图、拓扑节点连线、无 aria 标注的纯图标工具栏、电子签名板确认。',
    evaluator: 'Canvas 绑定状态快照 + 事件日志',
    accent: 'text-[#b54b22]',
  },
  {
    code: 'CAT-D',
    title: '异常弹窗、验证码与敏感 HITL',
    description: '随机遮挡弹窗、人机验证码挂起接管、支付或批量删除前的强制人工确认。',
    evaluator: 'HITL 触发 Precision / Recall',
    accent: 'text-[#5144ba]',
  },
  {
    code: 'CAT-E',
    title: 'Desktop + Web 办公闭环',
    description: '从桌面备忘录 / CSV 到已登录浏览器，再把回执归档回桌面，全程不抢前台焦点。',
    evaluator: '文件哈希 + UIA/AX 终态 + DB + 焦点抢占',
    accent: 'text-[#0b7660]',
  },
];

const TARGETS = ['SR ≥ 90%', 'FSR = 0', '24K zero overflow', '50–65% fewer turns', '25 tasks'];

const ABLATION = [
  { step: '01', name: 'Pure-Vision-Loop', note: '每步全屏截图' },
  { step: '02', name: 'Pure-Struct-Step', note: '纯 A11y / DOM 逐步点击' },
  { step: '03', name: 'Hybrid-NoVerify', note: '开稀疏视觉 · 关写后核验' },
  { step: '04', name: 'Hybrid-NoBatch', note: '开核验 · 关批量与 Diff 折叠' },
  { step: '05', name: 'Ours-Full', note: 'HybridAct-MCP 全量机制' },
];

const METRICS = [
  ['SR%', '任务通过率'],
  ['FSR%', '写操作假成功率'],
  ['TURNS', '平均 LLM 交互轮次'],
  ['LATENCY', '单步 / 端到端中位耗时'],
  ['TOKENS', '总消耗 In / Out / Img'],
  ['HITL F1', '人工接管触发 F1'],
];

export function BenchmarkSection() {
  return (
    <section id="benchmark" className="relative overflow-hidden bg-white py-20 sm:py-24 lg:py-32">
      <div className="bench-grid pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,transparent,black_15%,black_80%,transparent)]" />
      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="grid items-end gap-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)] lg:gap-16">
          <Reveal>
            <SectionTag code="04" label="HybridBench-25" />
            <h2 className="mt-5 text-[clamp(2.4rem,4.8vw,4.45rem)] font-semibold leading-[1.07] tracking-[-0.05em] text-ink">
              可复现，
              <br />
              <span className="text-azure-deep">才叫评测。</span>
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="max-w-[430px] text-[14px] leading-[1.9] text-ink-soft/85 lg:pb-2 lg:text-[14.5px]">
              25 个可重置任务，100% 机器确定性判分。HybridBench-25 把真实 Web 与桌面协作，做成一套可被复现、可被超越的公开基准。
            </p>
          </Reveal>
        </div>

        <Reveal delay={0.08} className="mt-7 flex flex-wrap gap-2">
          {TARGETS.map((target, index) => (
            <span
              key={target}
              className={`rounded-full border px-3 py-1.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.06em] ${
                index < 2
                  ? 'border-azure/20 bg-azure/6 text-azure-deep'
                  : 'border-ink/10 bg-white/70 text-ink/55'
              }`}
            >
              {target}
            </span>
          ))}
          <span className="self-center pl-1 font-mono text-[8px] uppercase tracking-[0.06em] text-ink/35">
            design targets · not measured yet
          </span>
        </Reveal>

        <Reveal className="mt-7">
          <div className="overflow-hidden rounded-[30px] border border-ink/10 bg-white shadow-[0_40px_110px_-60px_rgba(11,31,58,0.45)]">
            <div className="relative overflow-hidden bg-ink px-5 py-6 text-white sm:px-8 sm:py-7">
              <div className="pointer-events-none absolute -right-16 -top-28 h-72 w-72 rounded-full bg-[#3c7dff]/35 blur-3xl" />
              <div className="pointer-events-none absolute bottom-0 left-1/3 h-32 w-72 rounded-full bg-gold/10 blur-3xl" />
              <div className="relative flex flex-wrap items-center gap-x-7 gap-y-5">
                <div className="flex items-baseline gap-4">
                  <span className="bg-gradient-to-b from-white to-[#a8c8ff] bg-clip-text font-mono text-[4rem] font-medium leading-[0.8] tracking-[-0.09em] text-transparent sm:text-[5.2rem]">
                    25
                  </span>
                  <div>
                    <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/75">tasks</div>
                    <div className="mt-1 font-mono text-[8px] uppercase tracking-[0.08em] text-white/45">
                      HybridBench-25
                    </div>
                  </div>
                </div>

                <div className="ml-auto grid grid-cols-3 gap-4 sm:gap-7">
                  {[
                    ['18', '本地高仿真沙盒', 'Docker / Node · 可控状态库'],
                    ['7', '公开场景与原生工具', '合规、稳定、可重置'],
                    ['5 × 5', '五类任务', '每类 5 题 · 从表单到 HITL'],
                  ].map(([value, label, note]) => (
                    <div key={label} className="border-l border-white/15 pl-3 sm:pl-5">
                      <div className="font-mono text-[1.4rem] font-medium leading-none tracking-[-0.05em] text-white">
                        {value}
                      </div>
                      <div className="mt-1.5 text-[10.5px] text-white/75">{label}</div>
                      <div className="mt-0.5 hidden font-mono text-[8px] leading-4 text-white/38 xl:block">
                        {note}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="hidden grid-cols-[86px_minmax(0,1.16fr)_58px_minmax(0,0.95fr)] gap-4 border-b border-ink/10 bg-[#f6faff] px-8 py-3 font-mono text-[8px] uppercase tracking-[0.14em] text-ink/38 md:grid">
              <span>CAT</span>
              <span>SECTOR / FOCUS</span>
              <span>TASKS</span>
              <span>EVALUATOR</span>
            </div>

            <div className="divide-y divide-ink/8">
              {CATEGORIES.map((category) => (
                <div
                  key={category.code}
                  className="grid gap-2 px-5 py-5 sm:px-8 md:grid-cols-[86px_minmax(0,1.16fr)_58px_minmax(0,0.95fr)] md:gap-4 md:py-4"
                >
                  <div className="flex items-center justify-between gap-2 md:block">
                    <span className={`font-mono text-[10px] font-semibold tracking-[0.06em] ${category.accent}`}>
                      {category.code}
                    </span>
                    <span className="font-mono text-[8.5px] text-ink/40 md:hidden">5 题</span>
                  </div>
                  <div>
                    <h3 className="text-[14px] font-semibold tracking-[-0.015em] text-ink">{category.title}</h3>
                    <p className="mt-1.5 text-[11.5px] leading-[1.75] text-ink-soft/70">{category.description}</p>
                  </div>
                  <span className="hidden font-mono text-[10px] text-ink/55 md:block">5 题</span>
                  <div>
                    <div className="font-mono text-[7px] uppercase tracking-[0.15em] text-ink/32">EVALUATOR</div>
                    <p className="mt-1 text-[10.5px] leading-[1.65] text-ink-soft/80">{category.evaluator}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Reveal>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)]">
          <Reveal>
            <div className="h-full rounded-[28px] border border-ink/10 bg-[#f8fbff] p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[8px] font-medium uppercase tracking-[0.14em] text-ink/38">
                  Ablation matrix · 5 controls
                </span>
                <span className="font-mono text-[8px] text-ink/35">每一层增益，都单独量化</span>
              </div>
              <h3 className="mt-3 text-[1.35rem] font-semibold tracking-[-0.03em] text-ink">五组消融，逐层证明</h3>
              <ol className="mt-4 space-y-2">
                {ABLATION.map((item, index) => (
                  <li
                    key={item.name}
                    className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[14px] border px-3.5 py-2.5 ${
                      index === ABLATION.length - 1
                        ? 'border-azure/25 bg-azure/6'
                        : 'border-ink/8 bg-white/65'
                    }`}
                  >
                    <span className="font-mono text-[8px] text-ink/30">{item.step}</span>
                    <span className="font-mono text-[10.5px] font-medium tracking-[-0.01em] text-ink">
                      {item.name}
                    </span>
                    <span className="ml-auto text-[10px] text-ink-soft/55">{item.note}</span>
                  </li>
                ))}
              </ol>
            </div>
          </Reveal>

          <Reveal delay={0.06}>
            <div className="flex h-full flex-col rounded-[28px] border border-ink/10 bg-[#f8fbff] p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[8px] font-medium uppercase tracking-[0.14em] text-ink/38">
                  Objective metrics
                </span>
                <span className="font-mono text-[8px] text-ink/35">6 项 · 同口径</span>
              </div>
              <h3 className="mt-3 text-[1.35rem] font-semibold tracking-[-0.03em] text-ink">只测可复现的东西</h3>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {METRICS.map(([code, name]) => (
                  <div key={code} className="rounded-[14px] border border-ink/8 bg-white/65 px-3.5 py-3">
                    <div className="font-mono text-[9px] font-semibold tracking-[0.04em] text-azure-deep">{code}</div>
                    <div className="mt-1 text-[10.5px] leading-[1.55] text-ink-soft/75">{name}</div>
                  </div>
                ))}
              </div>
            </div>
          </Reveal>
        </div>

        <Reveal delay={0.05} className="mt-5">
          <div className="flex flex-col gap-3 rounded-[22px] border border-ink/10 bg-white/72 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10.5px] text-ink-soft/75">
              <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-ink/35">External baselines</span>
              <span>Playwright-MCP <small className="text-ink/35">Web 子集</small></span>
              <span>browser-use</span>
              <span>Opensky / DeskDive <small className="text-ink/35">纯视觉</small></span>
            </div>
            <div className="inline-flex flex-wrap items-center gap-2 font-mono text-[9px] text-ink/55">
              <Terminal size={13} className="text-mint" />
              <code className="text-ink">npm run bench:reproduce</code>
              <span className="text-ink/35">· JSONL 轨迹 · 裁剪帧 · 原始日志</span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
