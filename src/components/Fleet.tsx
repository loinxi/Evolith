import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowLeft,
  ArrowRight,
  Layers,
  ScanSearch,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Reveal, SectionTag } from './Reveal';

type FleetTone = 'azure' | 'coral' | 'violet' | 'mint';

type FleetToneClasses = {
  text: string;
  border: string;
  tag: string;
  iconWrap: string;
  bar: string;
  glow: string;
};

const TONES: Record<FleetTone, FleetToneClasses> = {
  azure: {
    text: 'text-azure',
    border: 'border-azure/20',
    tag: 'border-azure/20 bg-azure/8 text-azure-deep',
    iconWrap: 'border-azure/20 bg-azure/10 text-azure-deep',
    bar: 'bg-gradient-to-r from-azure via-[#68aaff] to-transparent',
    glow: 'bg-azure/10',
  },
  coral: {
    text: 'text-coral',
    border: 'border-coral/25',
    tag: 'border-coral/25 bg-coral/8 text-[#a94922]',
    iconWrap: 'border-coral/25 bg-coral/10 text-[#b64b21]',
    bar: 'bg-gradient-to-r from-coral via-gold to-transparent',
    glow: 'bg-coral/10',
  },
  mint: {
    text: 'text-mint',
    border: 'border-mint/25',
    tag: 'border-mint/25 bg-mint/8 text-[#0b7660]',
    iconWrap: 'border-mint/25 bg-mint/10 text-[#0b7660]',
    bar: 'bg-gradient-to-r from-mint via-[#79d8c0] to-transparent',
    glow: 'bg-mint/10',
  },
  violet: {
    text: 'text-violet',
    border: 'border-violet/25',
    tag: 'border-violet/25 bg-violet/8 text-[#5144ba]',
    iconWrap: 'border-violet/25 bg-violet/10 text-[#5144ba]',
    bar: 'bg-gradient-to-r from-violet via-[#b1a5ff] to-transparent',
    glow: 'bg-violet/10',
  },
};

type FleetUnit = {
  code: string;
  role: string;
  tag: string;
  title: string;
  description: string;
  tone: FleetTone;
  icon: LucideIcon;
  chips: string[];
  stats: { value: string; label: string }[];
};

const FLEET: FleetUnit[] = [
  {
    code: 'HA-01',
    role: 'COMPILER',
    tag: 'COMPACT STATE',
    title: '24K 紧凑状态编译器',
    description:
      '把 A11y / DOM 剪成小模型读得懂的语义引用：只保留可交互控件、表单语义与关键状态；注入 BoundingBox，一帧压到 1.2K–2.8K tokens。',
    tone: 'azure',
    icon: Layers,
    chips: ['语义剪枝', 'BoundingBox 注入', 'State Diff 折叠', 'Skeleton → Drill-down'],
    stats: [
      { value: '1.2K–2.8K', label: 'tokens / frame' },
      { value: '10K–14K', label: '20 步后水位' },
      { value: 'Skeleton', label: '与局部下钻' },
    ],
  },
  {
    code: 'HA-02',
    role: 'ROUTER',
    tag: 'SPARSE VISION',
    title: '确定性稀疏视觉路由',
    description:
      '视觉模型不参与主循环。只有四类可量化信号命中，才裁出 ROI、叠加 SoM，再唤醒本地小 VLM。',
    tone: 'coral',
    icon: ScanSearch,
    chips: ['T1 显式视觉容器', 'T2 结构稀疏', 'T3 核验未通过', 'T4 模型申请'],
    stats: [
      { value: 'T1–T4', label: 'trigger signals' },
      { value: '448–768px', label: 'ROI crop' },
      { value: '150–350', label: 'image tokens' },
    ],
  },
  {
    code: 'HA-03',
    role: 'EXECUTOR',
    tag: 'SPECULATIVE BATCH',
    title: '推测式批量执行器',
    description:
      '一次看准，一轮做完。batch_execute(steps[], abort_on_mutation) 在每步落盘前做本地前置校验，遇变即停并返回最新增量快照。',
    tone: 'mint',
    icon: Zap,
    chips: ['单轮宏动作', 'preflight < 10 ms', 'STALE_REF 即时熔断'],
    stats: [
      { value: '−50–65%', label: 'LLM 交互轮次' },
      { value: '< 10 ms', label: 'pre-flight guard' },
      { value: '1 turn', label: 'multi-action batch' },
    ],
  },
  {
    code: 'HA-04',
    role: 'GATE',
    tag: 'NON-BYPASSABLE',
    title: '安全闸门 × 跨层写后核验',
    description:
      '写操作从不“发完即成功”。前置守卫、结构与网络、局部像素三层回执；验证码、支付、不可逆操作由执行层硬闸门挂起。',
    tone: 'violet',
    icon: ShieldCheck,
    chips: ['L0–L2 跨层核验', 'UNVERIFIED_NO_EFFECT', '不可绕过 HITL', '零越权 Shell'],
    stats: [
      { value: 'L0 → L2', label: 'post-action verifier' },
      { value: '0', label: 'false-success target' },
      { value: 'WAITING', label: 'human gate state' },
    ],
  },
];

function FleetCard({ unit, index }: { unit: FleetUnit; index: number }) {
  const tone = TONES[unit.tone];
  const Icon = unit.icon;
  const reduced = useReducedMotion();

  return (
    <motion.article
      initial={reduced ? false : { opacity: 0, y: 26 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.65, delay: index * 0.05, ease: [0.22, 0.8, 0.22, 1] }}
      whileHover={reduced ? undefined : { y: -5 }}
      aria-label={`${unit.code} ${unit.title}`}
      className={`relative flex min-h-[450px] w-[85vw] max-w-[620px] shrink-0 snap-start flex-col overflow-hidden rounded-[32px] border bg-white/92 p-6 shadow-[0_32px_90px_-56px_rgba(11,31,58,0.42)] backdrop-blur-sm sm:w-[70vw] sm:p-8 lg:w-[600px] lg:p-9 xl:w-[630px] ${tone.border}`}
    >
      <div className={`absolute inset-x-0 top-0 h-[3px] ${tone.bar}`} />
      <div
        className={`pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full blur-3xl ${tone.glow}`}
      />
      <div className="pointer-events-none absolute -bottom-16 -right-8 select-none font-serif text-[11rem] italic leading-none text-ink/[0.035]">
        {String(index + 1).padStart(2, '0')}
      </div>

      <div className="relative flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border ${tone.iconWrap}`}
          >
            <Icon size={15} strokeWidth={2.05} />
          </span>
          <span className={`font-mono text-[10px] font-semibold uppercase tracking-[0.18em] ${tone.text}`}>
            {unit.code} · {unit.role}
          </span>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 font-mono text-[8px] font-medium uppercase tracking-[0.12em] ${tone.tag}`}
        >
          {unit.tag}
        </span>
      </div>

      <h3 className="relative mt-8 max-w-[480px] text-[1.8rem] font-semibold leading-[1.25] tracking-[-0.04em] text-ink sm:text-[2.15rem]">
        {unit.title}
      </h3>
      <p className="relative mt-4 max-w-[500px] text-[13px] leading-[1.85] text-ink-soft/85 sm:text-[14px]">
        {unit.description}
      </p>

      <ul className="relative mt-6 flex flex-wrap gap-2">
        {unit.chips.map((chip) => (
          <li
            key={chip}
            className={`rounded-full border px-2.5 py-1 font-mono text-[8.5px] leading-4 ${tone.tag}`}
          >
            {chip}
          </li>
        ))}
      </ul>

      <div className="relative mt-auto grid grid-cols-3 gap-3 border-t border-ink/10 pt-5 sm:gap-5">
        {unit.stats.map((stat) => (
          <div key={stat.label} className="min-w-0">
            <div
              className={`font-mono text-[13px] font-semibold tracking-[-0.045em] sm:text-[15px] ${tone.text}`}
            >
              {stat.value}
            </div>
            <div className="mt-1 font-mono text-[7.5px] uppercase leading-4 tracking-[0.06em] text-ink/40">
              {stat.label}
            </div>
          </div>
        ))}
      </div>
    </motion.article>
  );
}

export function Fleet() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const dragState = useRef({ active: false, startX: 0, startLeft: 0 });
  const [progress, setProgress] = useState(0);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);

  const updateScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const max = el.scrollWidth - el.clientWidth;
    const nextProgress = max > 0 ? el.scrollLeft / max : 0;
    setProgress(nextProgress);
    setCanPrev(el.scrollLeft > 2);
    setCanNext(el.scrollLeft < max - 2);
    setActiveIndex(Math.round(nextProgress * (FLEET.length - 1)));
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener('resize', updateScrollState);
    return () => window.removeEventListener('resize', updateScrollState);
  }, [updateScrollState]);

  const scrollByCard = (direction: 1 | -1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const firstCard = el.querySelector<HTMLElement>('article');
    const step = (firstCard?.offsetWidth ?? el.clientWidth * 0.8) + 20;
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse') return;
    const el = scrollerRef.current;
    if (!el) return;
    dragState.current = { active: true, startX: event.clientX, startLeft: el.scrollLeft };
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture can be unavailable; drag still works while over the scroller */
    }
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    if (!el || !dragState.current.active || event.pointerType !== 'mouse') return;
    const dx = event.clientX - dragState.current.startX;
    el.scrollLeft = dragState.current.startLeft - dx;
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const el = scrollerRef.current;
    dragState.current.active = false;
    if (el?.hasPointerCapture(event.pointerId)) {
      el.releasePointerCapture(event.pointerId);
    }
  };

  return (
    <section
      id="fleet"
      className="relative overflow-hidden bg-[linear-gradient(180deg,#eef8ff_0%,#e7f4ff_48%,#f6faff_100%)] py-20 sm:py-24 lg:py-32"
    >
      <div className="fleet-dot-grid pointer-events-none absolute inset-0 opacity-50 [mask-image:linear-gradient(to_bottom,transparent,black_20%,black_70%,transparent)]" />
      <div className="pointer-events-none absolute -right-56 top-20 h-[34rem] w-[34rem] rounded-full bg-coral/10 blur-3xl" />
      <div className="pointer-events-none absolute -left-56 bottom-0 h-[30rem] w-[30rem] rounded-full bg-azure/10 blur-3xl" />

      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <Reveal className="max-w-[840px]">
            <SectionTag code="02" label="Fleet" />
            <h2 className="mt-5 text-[clamp(2.4rem,4.8vw,4.45rem)] font-semibold leading-[1.07] tracking-[-0.05em] text-ink">
              四个子系统，
              <br />
              <span className="text-ink/45">编成一支持续巡航的舰队。</span>
            </h2>
          </Reveal>

          <Reveal delay={0.08} className="lg:pb-1">
            <div className="flex items-end gap-5">
              <p className="max-w-[290px] text-[13px] leading-[1.85] text-ink-soft/80">
                从状态压缩、视觉路由到批量执行与写后核验——每一架都只做一件事，合起来才是一次可靠抵达。
              </p>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  aria-label="上一项 Fleet"
                  onClick={() => scrollByCard(-1)}
                  disabled={!canPrev}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-ink/12 bg-white/75 text-ink shadow-[0_12px_24px_-18px_rgba(11,31,58,0.4)] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowLeft size={16} />
                </button>
                <button
                  type="button"
                  aria-label="下一项 Fleet"
                  onClick={() => scrollByCard(1)}
                  disabled={!canNext}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-ink/12 bg-white/75 text-ink shadow-[0_12px_24px_-18px_rgba(11,31,58,0.4)] transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </Reveal>
        </div>

        <div className="mt-10 lg:mt-14">
          <div
            ref={scrollerRef}
            role="region"
            aria-label="HybridAct-MCP Fleet 横向滚动展示"
            tabIndex={0}
            onScroll={updateScrollState}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onPointerLeave={endDrag}
            className="no-scrollbar -mx-5 flex snap-x snap-mandatory scroll-pl-5 items-stretch gap-5 overflow-x-auto px-5 pb-5 outline-none select-none sm:-mx-8 sm:scroll-pl-8 sm:px-8 lg:gap-6 lg:pb-7"
          >
            {FLEET.map((unit, index) => (
              <FleetCard key={unit.code} unit={unit} index={index} />
            ))}
            <div className="flex w-[52vw] max-w-[300px] shrink-0 snap-start flex-col justify-center rounded-[32px] border border-dashed border-azure/25 bg-white/35 px-7 py-8 sm:w-[36vw] lg:w-[250px]">
              <span className="font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-azure-deep">
                On the runway
              </span>
              <p className="mt-4 text-[1.45rem] font-semibold leading-[1.35] tracking-[-0.035em] text-ink">
                下一架，
                <br />
                等你一起上线。
              </p>
              <a
                href="./proposal.pdf"
                target="_blank"
                rel="noreferrer"
                className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[11.5px] font-medium text-white transition-colors hover:bg-azure-deep"
              >
                查看完整方案
                <ArrowRight size={13} />
              </a>
              <span className="mt-6 font-mono text-[8px] uppercase leading-5 tracking-[0.08em] text-ink/35">
                MCP Server / SDK
                <br />
                GitHub ⇄ ModelScope
              </span>
            </div>
          </div>

          <div className="mt-1 flex items-center gap-3">
            <span className="font-mono text-[9px] font-medium tracking-[0.12em] text-ink/45">
              {String(activeIndex + 1).padStart(2, '0')} / {String(FLEET.length).padStart(2, '0')}
            </span>
            <div className="h-px flex-1 overflow-hidden rounded-full bg-ink/12">
              <div
                className="h-full origin-left rounded-full bg-azure transition-transform duration-200 ease-out"
                style={{ transform: `scaleX(${Math.max(progress, 0.07)})` }}
              />
            </div>
            <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-ink/35">
              Drag / Scroll →
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
