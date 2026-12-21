import { ArrowRight } from 'lucide-react';
import { Reveal, SectionTag } from './Reveal';

const MILESTONES = [
  {
    phase: 'PROPOSAL',
    number: '00',
    title: '开题 · 冻结设计',
    bullets: [
      '确定主测 OS（macOS 或 Windows 主攻其一，Web 全跨端）',
      '冻结 T1–T4 路由触发公式与 25 题基准目录',
      '提交 1 页高密度 Proposal：架构、阈值、边界',
    ],
    outcome: 'Mentor 开题确认',
    highlight: false,
  },
  {
    phase: 'PHASE 1',
    number: '01',
    title: '基线闭环',
    bullets: [
      'HybridBench-25 容器化沙盒与确定性判分器',
      '跑通纯视觉、Playwright-MCP、纯结构化基线',
      '交付紧凑快照 + 无焦点点击 MVP',
    ],
    outcome: '失败类型 Taxonomy · 首版耗时',
    highlight: false,
  },
  {
    phase: 'PHASE 2',
    number: '02',
    title: '核心机制',
    bullets: [
      'T1–T4 稀疏视觉 ROI 与本地小 VLM 坐标校准',
      '24K 增量折叠 + 推测式批量原语',
      'L0–L2 写后核验、不可绕过 HITL、完整消融',
    ],
    outcome: '≥92% 通过率 · 零假成功 · 24K 零溢出',
    highlight: true,
  },
  {
    phase: 'PHASE 3',
    number: '03',
    title: '开源交付',
    bullets: [
      '单测回归、跨端 doctor 自检、全量脱敏清查',
      'GitHub × 魔搭双栈发布 · 向 Linger 主仓提 PR',
      '带 HUD 遥测面板的一镜到底真机演示视频',
    ],
    outcome: '代码 · Dataset · 评测报告 · 视频',
    highlight: false,
  },
];

const ROLES = [
  {
    letter: 'A',
    title: '浏览器与 MCP 核心架构',
    description: '让引擎以零侵入形态接入任意 Agent。',
    tags: ['受限 CDP / 扩展桥接', '24K 快照编译器', '增量 State Diff', '推测式批处理'],
  },
  {
    letter: 'B',
    title: 'OS 原生层与安全核验',
    description: '把可靠性写进操作系统接口与执行内核。',
    tags: ['macOS AX / Windows UIA', '无焦点后台驱动', 'L0–L2 跨层核验', '执行层 HITL 闸门'],
  },
  {
    letter: 'C',
    title: '多模态 Grounding 与评测',
    description: '用可复现的指标，证明每一个设计决定。',
    tags: ['ROI 稀疏视觉路由', '本地小 VLM 坐标校准', 'HybridBench-25', '消融实验与分析'],
  },
];

export function RoadmapSection() {
  return (
    <section
      id="roadmap"
      className="relative overflow-hidden bg-[linear-gradient(180deg,#f8fbff_0%,#eef7ff_55%,#f8fbff_100%)] py-20 sm:py-24 lg:py-32"
    >
      <div className="pointer-events-none absolute -left-40 top-20 h-96 w-96 rounded-full bg-azure/8 blur-3xl" />
      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="grid items-end gap-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)] lg:gap-16">
          <Reveal>
            <SectionTag code="05" label="Flight Log" />
            <h2 className="mt-5 text-[clamp(2.4rem,4.7vw,4.4rem)] font-semibold leading-[1.07] tracking-[-0.05em] text-ink">
              从一页 Proposal，
              <br />
              <span className="text-azure-deep">到可复现的开源作品。</span>
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="max-w-[430px] text-[14px] leading-[1.9] text-ink-soft/85 lg:pb-2 lg:text-[14.5px]">
              每个阶段都有明确的工程硬验收物：先冻结设计，再用基线、消融和横评逐层证明。这不是一个周末 demo，而是一条完整航线。
            </p>
          </Reveal>
        </div>

        <div className="relative mt-10 lg:mt-14">
          <div className="pointer-events-none absolute inset-x-8 top-[45px] hidden h-px bg-gradient-to-r from-azure/25 via-ink/12 to-transparent lg:block" />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 lg:gap-5">
            {MILESTONES.map((milestone, index) => (
              <Reveal key={milestone.phase} delay={index * 0.07} className="h-full">
                <article
                  className={`relative flex h-full flex-col rounded-[26px] border p-5 backdrop-blur sm:p-6 ${
                    milestone.highlight
                      ? 'border-azure/25 bg-[linear-gradient(180deg,#eff7ff_0%,#ffffff_68%)] shadow-[0_28px_80px_-50px_rgba(42,99,255,0.55)]'
                      : 'border-ink/10 bg-white/80 shadow-[0_20px_55px_-45px_rgba(11,31,58,0.35)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full border font-mono text-[9px] font-semibold ${
                          milestone.highlight
                            ? 'border-azure/30 bg-azure text-white'
                            : 'border-ink/15 bg-white text-ink/65'
                        }`}
                      >
                        {milestone.number}
                      </span>
                      <span className="font-mono text-[8px] font-medium uppercase tracking-[0.16em] text-ink/45">
                        {milestone.phase}
                      </span>
                    </div>
                    {milestone.highlight ? (
                      <span className="rounded-full border border-azure/20 bg-azure/8 px-2 py-1 font-mono text-[7.5px] font-medium uppercase tracking-[0.12em] text-azure-deep">
                        Core
                      </span>
                    ) : (
                      <span className="h-1.5 w-1.5 rounded-full bg-ink/20" />
                    )}
                  </div>

                  <h3 className="mt-5 text-[1.25rem] font-semibold tracking-[-0.03em] text-ink sm:text-[1.35rem]">
                    {milestone.title}
                  </h3>

                  <ul className="mt-3.5 space-y-2.5">
                    {milestone.bullets.map((bullet) => (
                      <li key={bullet} className="flex gap-2 text-[11.5px] leading-[1.75] text-ink-soft/80">
                        <span className="mt-[0.68em] h-1 w-1 shrink-0 rounded-full bg-azure/55" />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>

                  <div
                    className={`mt-auto flex items-start gap-1.5 border-t border-dashed pt-4 text-[10px] leading-[1.65] ${
                      milestone.highlight
                        ? 'border-azure/20 font-medium text-azure-deep'
                        : 'border-ink/12 text-ink-soft/55'
                    }`}
                  >
                    <ArrowRight size={12} className="mt-[3px] shrink-0" />
                    <span>{milestone.outcome}</span>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>

        <div className="mt-16 lg:mt-20">
          <Reveal>
            <SectionTag code="CREW" label="Three Roles" />
            <h3 className="mt-3 text-[clamp(1.5rem,2.2vw,2rem)] font-semibold tracking-[-0.03em] text-ink">
              三个人，各守一整个系统层。
            </h3>
          </Reveal>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {ROLES.map((role, index) => (
              <Reveal key={role.letter} delay={index * 0.07} className="h-full">
                <article className="flex h-full flex-col rounded-[24px] border border-ink/10 bg-white/75 p-5 sm:p-6">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-[12px] border border-azure/20 bg-gradient-to-br from-azure/15 to-coral/10 font-mono text-[12px] font-semibold text-azure-deep">
                      {role.letter}
                    </span>
                    <h4 className="text-[1rem] font-semibold tracking-[-0.015em] text-ink">{role.title}</h4>
                  </div>
                  <p className="mt-3 text-[11.5px] leading-[1.75] text-ink-soft/70">{role.description}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5 pt-0.5">
                    {role.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md border border-ink/10 bg-white px-2 py-1 font-mono text-[7.5px] leading-4 text-ink-soft/65"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
