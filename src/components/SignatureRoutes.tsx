import type { LucideIcon } from 'lucide-react';
import { Layers, Plane, ScanSearch, ShieldCheck } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { Reveal, SectionTag } from './Reveal';

type ToneName = 'azure' | 'coral' | 'violet';

type Tone = {
  text: string;
  border: string;
  borderFaint: string;
  tag: string;
  via: string;
  stroke: string;
  iconWrap: string;
  glow: string;
  bar: string;
};

const TONES: Record<ToneName, Tone> = {
  azure: {
    text: 'text-azure',
    border: 'border-azure/20',
    borderFaint: 'border-azure/15',
    tag: 'border-azure/20 bg-azure/8 text-azure-deep',
    via: 'border-azure/20 bg-azure/6 text-azure-deep',
    stroke: 'stroke-azure',
    iconWrap: 'border-azure/20 bg-azure/10 text-azure-deep',
    glow: 'bg-azure/15',
    bar: 'bg-gradient-to-r from-azure via-[#72b6ff] to-transparent',
  },
  coral: {
    text: 'text-coral',
    border: 'border-coral/25',
    borderFaint: 'border-coral/20',
    tag: 'border-coral/25 bg-coral/8 text-[#b44d24]',
    via: 'border-coral/25 bg-coral/6 text-[#a64922]',
    stroke: 'stroke-coral',
    iconWrap: 'border-coral/25 bg-coral/10 text-[#b54b22]',
    glow: 'bg-coral/15',
    bar: 'bg-gradient-to-r from-coral via-gold to-transparent',
  },
  violet: {
    text: 'text-violet',
    border: 'border-violet/25',
    borderFaint: 'border-violet/20',
    tag: 'border-violet/25 bg-violet/8 text-[#5144ba]',
    via: 'border-violet/25 bg-violet/6 text-[#5144ba]',
    stroke: 'stroke-violet',
    iconWrap: 'border-violet/25 bg-violet/10 text-[#5144ba]',
    glow: 'bg-violet/15',
    bar: 'bg-gradient-to-r from-violet via-[#b6a7ff] to-transparent',
  },
};

type RouteDef = {
  code: string;
  tag: string;
  tone: ToneName;
  icon: LucideIcon;
  from: string;
  to: string;
  via: string;
  title: string;
  description: string;
  stats: { value: string; label: string }[];
};

const ROUTES: RouteDef[] = [
  {
    code: 'HA-01',
    tag: 'FAST PATH',
    tone: 'azure',
    icon: Layers,
    from: 'OBSERVE',
    to: 'VERIFIED',
    via: 'AX + DOM',
    title: '结构化快路径',
    description:
      '常规表单、列表、弹窗：先把 AX + DOM 压成 1.2K–2.8K tokens 的紧凑快照，单轮批量执行，再读回结果。',
    stats: [
      { value: '1.2K–2.8K', label: 'tokens / frame' },
      { value: '1 turn', label: 'batch execution' },
      { value: '0', label: 'screenshots' },
    ],
  },
  {
    code: 'HA-02',
    tag: 'T1–T4 ROUTER',
    tone: 'coral',
    icon: ScanSearch,
    from: 'OBSERVE',
    to: 'VERIFIED',
    via: 'ROI CROP',
    title: '稀疏视觉兜底',
    description:
      '视觉不参与主循环。只有 Canvas、自绘控件、结构稀疏或核验失败等信号命中，才裁出局部 ROI，唤醒小 VLM。',
    stats: [
      { value: '448–768px', label: 'ROI crop' },
      { value: '150–350', label: 'image tokens' },
      { value: '1/8–1/5', label: 'of full frame' },
    ],
  },
  {
    code: 'HA-03',
    tag: 'HUMAN GATE',
    tone: 'violet',
    icon: ShieldCheck,
    from: 'RUNNING',
    to: 'RESUMED',
    via: 'HUMAN GATE',
    title: '确定性人工接管',
    description:
      '验证码、密码、支付、不可逆删除：执行层硬状态机挂起，交给人确认；批准或中止之后，再重抓快照继续。',
    stats: [
      { value: 'Queue frozen', label: 'state machine' },
      { value: 'Snapshot', label: 'persisted at gate' },
      { value: '0', label: 'model bypass paths' },
    ],
  },
];

const ARC = 'M 10 78 C 88 4, 252 4, 330 78';

function RouteCard({ route, index }: { route: RouteDef; index: number }) {
  const tone = TONES[route.tone];
  const Icon = route.icon;
  const reduced = useReducedMotion();

  return (
    <motion.article
      initial={reduced ? false : { opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: 0.7, delay: index * 0.08, ease: [0.22, 0.8, 0.22, 1] }}
      whileHover={reduced ? undefined : { y: -7 }}
      className={`group relative flex h-full flex-col overflow-hidden rounded-[30px] border bg-white/90 p-6 shadow-[0_30px_90px_-52px_rgba(11,31,58,0.38)] backdrop-blur-sm sm:p-7 lg:p-8 ${tone.border}`}
    >
      <div className={`absolute inset-x-0 top-0 h-[3px] ${tone.bar}`} />
      <div
        className={`pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full blur-3xl ${tone.glow}`}
      />

      <div className="relative flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-full border ${tone.iconWrap}`}
          >
            <Icon size={15} strokeWidth={2.05} />
          </span>
          <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-ink/75">
            {route.code}
          </span>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 font-mono text-[8px] font-medium uppercase tracking-[0.13em] ${tone.tag}`}
        >
          {route.tag}
        </span>
      </div>

      <div className="relative mt-8 h-[126px] shrink-0">
        <svg
          viewBox="0 0 340 86"
          className="absolute inset-x-0 top-0 h-[86px] w-full overflow-visible"
          fill="none"
          aria-hidden="true"
        >
          <path d={ARC} strokeWidth="1.2" strokeDasharray="2 7" className="stroke-ink/15" />
          <motion.path
            d={ARC}
            strokeWidth="1.8"
            strokeLinecap="round"
            className={tone.stroke}
            initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
            whileInView={{ pathLength: 1 }}
            viewport={{ once: true, amount: 0.4 }}
            transition={{ duration: 1.15, delay: 0.25 + index * 0.08, ease: 'easeInOut' }}
          />
        </svg>

        <div
          className={`absolute left-1/2 top-[8px] flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border bg-white shadow-[0_10px_25px_-15px_rgba(11,31,58,0.5)] ${tone.border}`}
        >
          <Plane size={16} strokeWidth={2.1} className={`${tone.text} rotate-3`} />
        </div>

        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2">
          <div>
            <div className="font-mono text-[8px] uppercase tracking-[0.16em] text-ink/38">FROM</div>
            <div className="font-mono text-[16px] font-semibold tracking-[-0.04em] text-ink sm:text-[17px]">
              {route.from}
            </div>
          </div>
          <div
            className={`mb-1 rounded-full border px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.08em] ${tone.via}`}
          >
            via {route.via}
          </div>
          <div className="text-right">
            <div className="font-mono text-[8px] uppercase tracking-[0.16em] text-ink/38">TO</div>
            <div className="font-mono text-[16px] font-semibold tracking-[-0.04em] text-ink sm:text-[17px]">
              {route.to}
            </div>
          </div>
        </div>
      </div>

      <h3 className="mt-6 text-[1.42rem] font-semibold tracking-[-0.035em] text-ink sm:text-[1.55rem]">
        {route.title}
      </h3>
      <p className="mt-3 text-[12.5px] leading-[1.85] text-ink-soft/85 sm:text-[13px]">
        {route.description}
      </p>

      <div
        className={`mt-7 grid grid-cols-3 gap-2 border-t border-dashed pt-4 ${tone.borderFaint}`}
      >
        {route.stats.map((stat) => (
          <div key={stat.label} className="min-w-0">
            <div
              className={`font-mono text-[12px] font-semibold leading-5 tracking-[-0.045em] sm:text-[13.5px] ${tone.text}`}
            >
              {stat.value}
            </div>
            <div className="mt-1 font-mono text-[7.5px] uppercase leading-4 tracking-[0.07em] text-ink/40">
              {stat.label}
            </div>
          </div>
        ))}
      </div>
    </motion.article>
  );
}

const PRIMITIVES = ['observe', 'act_batch', 'inspect_roi', 'resume_hitl'];

export function SignatureRoutes() {
  return (
    <section id="routes" className="relative overflow-hidden bg-[#f8fbff] py-20 sm:py-24 lg:py-32">
      <div className="pointer-events-none absolute -left-40 top-16 h-96 w-96 rounded-full bg-sky/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-40 bottom-10 h-[30rem] w-[30rem] rounded-full bg-azure/8 blur-3xl" />

      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="grid items-end gap-7 lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.75fr)] lg:gap-16">
          <Reveal>
            <SectionTag code="01" label="Signature Routes" />
            <h2 className="mt-5 text-[clamp(2.4rem,4.8vw,4.45rem)] font-semibold leading-[1.07] tracking-[-0.05em] text-ink">
              三条航路，
              <br />
              <span className="bg-gradient-to-r from-azure-deep via-azure to-[#5da6ff] bg-clip-text text-transparent">
                抵达同一种可靠。
              </span>
            </h2>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="max-w-[430px] text-[14px] leading-[1.9] text-ink-soft/85 lg:pb-2 lg:text-[14.5px]">
              默认走结构化快路径；遇到盲区才拉起稀疏视觉；真正需要决定的时候，停下来问人。三种航路，一个目标：让每一步都可验证。
            </p>
          </Reveal>
        </div>

        <div className="mt-10 grid gap-5 lg:mt-14 lg:grid-cols-3">
          {ROUTES.map((route, index) => (
            <RouteCard route={route} index={index} key={route.code} />
          ))}
        </div>

        <Reveal delay={0.08} className="mt-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 rounded-[20px] border border-line/80 bg-white/60 px-4 py-3.5 sm:px-5">
            <span className="font-mono text-[8.5px] font-medium uppercase tracking-[0.18em] text-ink/40">
              MCP primitives
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PRIMITIVES.map((primitive) => (
                <code
                  key={primitive}
                  className="rounded-md border border-azure/18 bg-azure/6 px-2 py-1 font-mono text-[9.5px] text-azure-deep"
                >
                  {primitive}
                </code>
              ))}
            </div>
            <span className="ml-auto hidden font-mono text-[8px] uppercase tracking-[0.08em] text-ink/35 md:inline">
              stdio · Streamable HTTP · TypeScript / Python SDK
            </span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
