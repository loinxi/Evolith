import type { LucideIcon } from 'lucide-react';
import {
  CircleCheck,
  GitBranch,
  Layers,
  Monitor,
  RefreshCw,
  ScanSearch,
  Terminal,
} from 'lucide-react';
import { Reveal, SectionTag } from './Reveal';

const ASSETS: {
  kind: string;
  title: string;
  description: string;
  icon: LucideIcon;
  iconClass: string;
}[] = [
  {
    kind: 'CODE',
    title: 'MCP Server / SDK',
    description: '独立标准 MCP Server：stdio / Streamable HTTP；同时提供 TypeScript、Python SDK。',
    icon: Layers,
    iconClass: 'border-azure/20 bg-azure/8 text-azure-deep',
  },
  {
    kind: 'DATASET',
    title: 'HybridBench-25',
    description: '25 个可重置任务、原始 JSONL 轨迹、截图裁剪帧与一键复现脚本。',
    icon: CircleCheck,
    iconClass: 'border-mint/25 bg-mint/8 text-[#0b7660]',
  },
  {
    kind: 'MODEL',
    title: 'Local VLM',
    description: 'Qwen3-VL-2B / 4B、0.8B–2B GUI Grounding 小模型，通过 ModelScope SDK 拉取。',
    icon: ScanSearch,
    iconClass: 'border-coral/25 bg-coral/8 text-[#a94a22]',
  },
  {
    kind: 'STUDIO',
    title: 'Trace Replay Dashboard',
    description: '部署在魔搭创空间的交互式评测排行榜与执行轨迹可视化回放。',
    icon: Monitor,
    iconClass: 'border-violet/25 bg-violet/8 text-[#5144ba]',
  },
];

const CLI_LINES = [
  ['$', 'npx @hybridact/mcp-server doctor --json'],
  ['✓', 'macOS AX / Windows UIA permissions'],
  ['✓', 'restricted CDP target'],
  ['✓', 'local small VLM endpoint'],
  ['✓', '24K context adapter'],
  ['', ''],
  ['$', 'npx @hybridact/mcp-server bench'],
  ['→', 'HybridBench-25 · 25 tasks · deterministic'],
  ['→', 'report: markdown + csv · JSONL traces'],
];

export function EcosystemSection() {
  return (
    <section id="ecosystem" className="relative overflow-hidden bg-[#f8fbff] py-20 sm:py-24 lg:py-32">
      <div className="pointer-events-none absolute -right-48 top-24 h-[32rem] w-[32rem] rounded-full bg-coral/8 blur-3xl" />
      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="grid items-end gap-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)] lg:gap-16">
          <Reveal>
            <SectionTag code="06" label="Open Source" />
            <h2 className="mt-5 text-[clamp(2.4rem,4.7vw,4.4rem)] font-semibold leading-[1.07] tracking-[-0.05em] text-ink">
              不只是一个仓库，
              <br />
              <span className="text-azure-deep">是一整套开源资产。</span>
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="max-w-[430px] text-[14px] leading-[1.9] text-ink-soft/85 lg:pb-2 lg:text-[14.5px]">
              HybridAct-MCP 以 MIT / Apache-2.0 开源。GitHub 与魔搭社区双向同步，代码、Dataset、模型、Studio 看板四位一体。
            </p>
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white/75 px-3 py-1.5 font-mono text-[8px] uppercase tracking-[0.12em] text-ink/50">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" /> Open source · in the open
            </div>
          </Reveal>
        </div>

        <div className="mt-10 grid gap-5 lg:mt-14 lg:grid-cols-[minmax(0,1.06fr)_minmax(0,0.94fr)]">
          <div className="grid gap-4 sm:grid-cols-2">
            {ASSETS.map((asset, index) => {
              const Icon = asset.icon;
              return (
                <Reveal key={asset.title} delay={index * 0.06} className="h-full">
                  <article className="flex h-full flex-col rounded-[24px] border border-ink/10 bg-white/85 p-5 shadow-[0_24px_65px_-48px_rgba(11,31,58,0.4)] sm:p-6">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[8px] font-medium uppercase tracking-[0.16em] text-ink/38">
                        {asset.kind}
                      </span>
                      <span
                        className={`inline-flex h-9 w-9 items-center justify-center rounded-[12px] border ${asset.iconClass}`}
                      >
                        <Icon size={17} strokeWidth={1.9} />
                      </span>
                    </div>
                    <h3 className="mt-4 text-[1.05rem] font-semibold tracking-[-0.02em] text-ink">
                      {asset.title}
                    </h3>
                    <p className="mt-2 text-[11.5px] leading-[1.8] text-ink-soft/75">
                      {asset.description}
                    </p>
                  </article>
                </Reveal>
              );
            })}
          </div>

          <Reveal delay={0.08}>
            <div className="flex h-full flex-col overflow-hidden rounded-[26px] border border-white/10 bg-ink text-white shadow-[0_32px_90px_-50px_rgba(11,31,58,0.8)]">
              <div className="flex items-center gap-2.5 border-b border-white/10 bg-white/[0.035] px-4 py-3 font-mono text-[8.5px] text-white/55 sm:px-5">
                <span className="flex gap-1.5" aria-hidden="true">
                  <i className="h-1.5 w-1.5 rounded-full bg-coral/80" />
                  <i className="h-1.5 w-1.5 rounded-full bg-gold/80" />
                  <i className="h-1.5 w-1.5 rounded-full bg-mint/80" />
                </span>
                <span className="ml-1">hybridact-cli</span>
                <span className="ml-auto rounded border border-white/12 px-1.5 py-0.5 text-[7px] tracking-[0.08em] text-white/45">
                  PLANNED INTERFACE
                </span>
              </div>
              <pre className="flex-1 overflow-x-auto p-5 font-mono text-[10px] leading-[1.95] text-[#c4d6ff] sm:p-6 sm:text-[10.5px]">
                <code>
                  {CLI_LINES.map(([marker, text], index) =>
                    text === '' ? (
                      <span key={`blank-${index}`}>{'\n'}</span>
                    ) : (
                      <span key={text} className="block whitespace-pre">
                        <span
                          className={
                            marker === '$'
                              ? 'text-gold'
                              : marker === '✓'
                                ? 'text-[#8de8c8]'
                                : 'text-[#7ea8ff]'
                          }
                        >
                          {marker}
                        </span>{' '}
                        {text}
                        {'\n'}
                      </span>
                    ),
                  )}
                </code>
              </pre>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3 font-mono text-[8px] text-white/45 sm:px-5">
                <span className="flex items-center gap-1.5 text-white/70">
                  <Terminal size={12} /> mcp · doctor --json · bench
                </span>
                <span>接口形态示意</span>
              </div>
            </div>
          </Reveal>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <Reveal>
            <div className="flex h-full items-start gap-3 rounded-[22px] border border-ink/10 bg-white/72 px-4 py-4 sm:px-5">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-azure/18 bg-azure/8 text-azure-deep">
                <GitBranch size={16} />
              </span>
              <div>
                <div className="font-mono text-[8px] font-semibold uppercase tracking-[0.15em] text-ink/45">
                  Upstream first
                </div>
                <p className="mt-1.5 text-[11.5px] leading-[1.75] text-ink-soft/80">
                  向 Linger 主仓提交 2–3 个干净 PR：基准对接、边界修复、MCP 扩展接口。
                </p>
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.06}>
            <div className="flex h-full items-start gap-3 rounded-[22px] border border-ink/10 bg-white/72 px-4 py-4 sm:px-5">
              <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-coral/20 bg-coral/8 text-[#a94a22]">
                <RefreshCw size={15} />
              </span>
              <div>
                <div className="font-mono text-[8px] font-semibold uppercase tracking-[0.15em] text-ink/45">
                  GitHub ⇄ ModelScope
                </div>
                <p className="mt-1.5 text-[11.5px] leading-[1.75] text-ink-soft/80">
                  代码 · Dataset · 本地 VLM 权重 · Studio 评测看板，双向链接、四位一体。
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
