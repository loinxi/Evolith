import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type Variants,
} from 'framer-motion';
import {
  ArrowDown,
  Crosshair,
  Cpu,
  FileText,
  Gauge,
  MousePointer2,
  Plane,
  Radio,
  Route as RouteIcon,
} from 'lucide-react';
import { FlightCanvas } from './FlightCanvas';

const FLIGHT_FACTS = [
  {
    icon: RouteIcon,
    label: 'ROUTE',
    value: 'OBSERVE → VERIFIED',
    sub: 'Desktop + 已登录浏览器',
  },
  {
    icon: Gauge,
    label: 'CONTEXT',
    value: '5.1K / 24.0K',
    sub: '20 步水位 · 10K–14K 目标',
  },
  {
    icon: Cpu,
    label: 'AIRFRAME',
    value: 'HybridAct-MCP',
    sub: 'MCP Server / SDK · TS + Python',
  },
  {
    icon: Radio,
    label: 'STATUS',
    value: 'LIVE · Proposal v1.0',
    sub: 'AI 公开赛 2027 · 课题 5.2',
    live: true,
  },
];

const BLUEPRINT_TARGETS = [
  { selector: '#hero-title', tag: 'e01', label: 'h1 · hero heading' },
  { selector: '[data-bp="lede"]', tag: 'e02', label: 'p · positioning' },
  { selector: '[data-bp="cta"]', tag: 'e03', label: 'nav · primary actions' },
  { selector: '[data-bp="live"]', tag: 'e04', label: 'span · live-route' },
  { selector: '[data-bp="info"]', tag: 'e05', label: 'region · flight-info' },
];

type BlueprintBox = {
  key: string;
  tag: string;
  label: string;
  left: number;
  top: number;
  width: number;
  height: number;
};

function FlightInfoBar({ reduced }: { reduced: boolean | null }) {
  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 26 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.75, delay: 0.45, ease: [0.22, 0.8, 0.22, 1] }}
      data-bp="info"
      className="relative z-30 rounded-[22px] border border-white/80 bg-white/26 p-1 shadow-[0_28px_80px_-42px_rgba(11,31,58,0.55)] backdrop-blur-2xl"
    >
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[17px] bg-ink/10 sm:grid-cols-4">
        {FLIGHT_FACTS.map((fact) => {
          const Icon = fact.icon;
          return (
            <div key={fact.label} className="min-w-0 bg-white/66 px-3.5 py-3 backdrop-blur-xl sm:px-4 sm:py-3.5 lg:px-5">
              <div className="flex items-center gap-1.5 font-mono text-[8px] font-medium uppercase tracking-[0.18em] text-ink/45">
                <Icon size={11} strokeWidth={2.1} className="text-azure-deep/70" />
                {fact.label}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold leading-tight tracking-[-0.015em] text-ink sm:text-[13px] lg:text-[14px]">
                {fact.live && (
                  <span className="relative flex h-2 w-2 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-mint opacity-50" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-mint" />
                  </span>
                )}
                <span className="truncate">{fact.value}</span>
              </div>
              <div className="mt-1 truncate font-mono text-[8px] leading-4 tracking-[0.01em] text-ink/45 sm:text-[8.5px]">
                {fact.sub}
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

function StructuredLayer({ heroRef }: { heroRef: RefObject<HTMLElement> }) {
  const [boxes, setBoxes] = useState<BlueprintBox[]>([]);

  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;

    const measure = () => {
      const heroRect = hero.getBoundingClientRect();
      const next = BLUEPRINT_TARGETS.flatMap((target) => {
        const element = hero.querySelector<HTMLElement>(target.selector);
        if (!element) return [];
        const rect = element.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return [];
        return [
          {
            key: target.selector,
            tag: target.tag,
            label: target.label,
            left: rect.left - heroRect.left,
            top: rect.top - heroRect.top,
            width: rect.width,
            height: rect.height,
          },
        ];
      });
      setBoxes(next);
    };

    measure();
    // Let the hero entrance settle, then align the structural boxes to the final DOM.
    const timer = window.setTimeout(measure, 950);
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    document.fonts?.ready.then(measure).catch(() => undefined);

    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [heroRef]);

  return (
    <div className="relative h-full w-full overflow-hidden text-ink">
      <div className="absolute inset-0" aria-hidden="true">
        {boxes.map((box) => (
          <div
            key={box.key}
            className="absolute rounded-[6px] border border-dashed border-azure/45"
            style={{ left: box.left, top: box.top, width: box.width, height: box.height }}
          >
            <span className="absolute -top-[19px] left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-[4px] bg-azure/90 px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.04em] text-white">
              <span className="text-white/60">[{box.tag}]</span>
              {box.label}
            </span>
          </div>
        ))}
      </div>

      <div className="absolute left-[7%] top-[22%] hidden font-mono text-[9px] uppercase tracking-[0.18em] text-azure/60 md:block">
        AX / DOM · structural view
      </div>
      <div className="blueprint-panel absolute left-[79%] top-[31%] hidden w-[244px] -translate-x-1/2 -translate-y-1/2 rounded-[18px] border border-dashed border-azure/40 p-3.5 lg:block xl:left-[73.5%] xl:top-[41%] xl:w-[270px] xl:p-4">
        <div className="flex items-center justify-between gap-2 font-mono text-[8px] uppercase tracking-[0.1em] text-azure-deep/70">
          <span className="flex items-center gap-1.5">
            <Crosshair size={11} /> AX + DOM · e123.f01
          </span>
          <span className="text-ink/45">ref_epoch 07</span>
        </div>
        <div className="mt-3 space-y-1.5 font-mono text-[9.5px] leading-5">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="rounded bg-azure/12 px-1.5 text-azure-deep">e12</span>
            <span className="text-ink/45">textfield</span>
            <span className="text-ink">“报销事由”</span>
          </div>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="rounded bg-azure/12 px-1.5 text-azure-deep">e14</span>
            <span className="text-ink/45">textfield</span>
            <span className="text-ink">“报销金额”</span>
          </div>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="rounded bg-azure/12 px-1.5 text-azure-deep">e19</span>
            <span className="text-ink/45">button</span>
            <span className="text-ink">“提交审批”</span>
            <span className="ml-auto text-mint">enabled</span>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-dashed border-azure/20 pt-2.5 font-mono text-[7.5px] uppercase tracking-[0.06em] text-ink/45">
          <span>1.2K–2.8K tok / frame</span>
          <span className="text-azure-deep">96% pruned</span>
        </div>
      </div>

      <div className="absolute right-[5%] top-[17%] hidden text-right font-mono text-[9px] uppercase tracking-[0.16em] text-azure-deep/55 xl:block">
        <div>Layer 02 / Structured</div>
        <div className="mt-1 text-ink/40">AX + DOM → semantic refs</div>
      </div>

      <div className="absolute bottom-[25%] left-[58%] hidden items-center gap-2 rounded-full border border-azure/20 bg-white/65 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-azure-deep/70 lg:flex">
        <span className="h-1.5 w-1.5 rounded-full bg-azure" />
        state diff · 20 steps → 10K–14K
      </div>

      <div className="absolute left-[12%] bottom-[19%] hidden font-mono text-[8px] uppercase tracking-[0.16em] text-ink/35 lg:block">
        snapshot 0418 · pruned tree · no screenshot
      </div>
    </div>
  );
}

export function Hero() {
  const heroRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [radius, setRadius] = useState(148);

  const lensX = useMotionValue(960);
  const lensY = useMotionValue(360);
  const springX = useSpring(lensX, { stiffness: 210, damping: 30, mass: 0.65 });
  const springY = useSpring(lensY, { stiffness: 210, damping: 30, mass: 0.65 });

  const clipPath = useMotionTemplate`circle(${radius}px at ${springX}px ${springY}px)`;
  const ringX = useTransform(springX, (value) => value - radius);
  const ringY = useTransform(springY, (value) => value - radius);

  useEffect(() => {
    const setDefaults = () => {
      const el = heroRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const isMobile = window.innerWidth < 768;
      const isCompactDesktop = window.innerWidth >= 768 && window.innerWidth < 1280;
      const nextRadius = isMobile ? 78 : isCompactDesktop ? 128 : 148;
      setRadius(nextRadius);
      if (isMobile) {
        lensX.set(rect.width - 98);
        lensY.set(Math.min(240, rect.height * 0.26));
      } else if (isCompactDesktop) {
        lensX.set(rect.width * 0.79);
        lensY.set(rect.height * 0.31);
      } else {
        lensX.set(rect.width * 0.735);
        lensY.set(rect.height * 0.41);
      }
    };

    setDefaults();
    window.addEventListener('resize', setDefaults);
    return () => window.removeEventListener('resize', setDefaults);
  }, [lensX, lensY]);

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return;
    const rect = heroRef.current?.getBoundingClientRect();
    if (!rect) return;
    lensX.set(event.clientX - rect.left);
    lensY.set(event.clientY - rect.top);
  };

  const stagger: Variants = {
    hidden: {},
    show: { transition: { staggerChildren: 0.085, delayChildren: 0.08 } },
  };
  const fadeUp: Variants = {
    hidden: { opacity: 0, y: 24 },
    show: { opacity: 1, y: 0, transition: { duration: 0.78, ease: [0.22, 0.8, 0.22, 1] } },
  };

  return (
    <section
      ref={heroRef}
      id="top"
      onPointerMove={onPointerMove}
      aria-labelledby="hero-title"
      className="relative isolate h-[100dvh] min-h-[740px] w-full overflow-hidden bg-sky text-ink"
    >
      <div className="hero-sky" aria-hidden="true" />
      <div className="hero-sun" aria-hidden="true" />
      <div className="hero-clouds hero-clouds--far" aria-hidden="true" />
      <div className="hero-clouds" aria-hidden="true" />
      <div className="hero-haze" aria-hidden="true" />
      <FlightCanvas className="z-10 opacity-90" />

      {/* The mouse-follow optical lens reveals a second, structured layer. */}
      <motion.div
        className="hero-blueprint pointer-events-none absolute inset-0 z-20 hidden lg:block"
        style={{ clipPath }}
        aria-hidden="true"
      >
        <StructuredLayer heroRef={heroRef} />
      </motion.div>

      <div className="relative z-30 mx-auto flex h-full max-w-[1320px] flex-col px-5 pb-3 pt-[86px] sm:px-8 sm:pb-5 lg:pb-6">
        <div className="flex items-center justify-between gap-4 font-mono text-[8.5px] uppercase tracking-[0.16em] text-ink/50 sm:text-[9px]">
          <span className="truncate">AI Hackathon Tour 2027 · 课题 5.2 · Personal Agent</span>
          <span className="hidden shrink-0 items-center gap-1.5 md:flex">
            <Crosshair size={11} /> Illustrative telemetry · move cursor for lens
          </span>
        </div>

        <div className="flex flex-1 items-center">
          <motion.div
            variants={stagger}
            initial={reduced ? false : 'hidden'}
            animate="show"
            className="w-full max-w-[790px] pb-2"
          >
            <motion.div variants={fadeUp} className="mb-5">
              <div
                data-bp="live"
                className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/80 bg-white/58 px-3 py-1.5 shadow-[0_14px_34px_-24px_rgba(11,31,58,0.5)] backdrop-blur-xl sm:gap-2.5"
              >
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral opacity-50" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-coral" />
                </span>
                <span className="font-mono text-[9px] font-semibold tracking-[0.18em] text-azure-deep">
                  LIVE ROUTE
                </span>
                <span className="h-3 w-px bg-ink/15" />
                <span className="font-mono text-[9px] tracking-[0.1em] text-ink/65">HYB-0418</span>
                <Plane size={11} strokeWidth={2.1} className="text-azure" />
                <span className="text-[10.5px] font-medium text-ink/70">Desktop → Verified</span>
              </div>
            </motion.div>

            <motion.h1
              id="hero-title"
              variants={fadeUp}
              className="text-balance text-[clamp(2.65rem,6.7vw,6.25rem)] font-semibold leading-[1.03] tracking-[-0.06em]"
            >
              让{' '}
              <span className="bg-gradient-to-br from-azure-deep via-azure to-[#5fb5ff] bg-clip-text font-mono text-[0.88em] font-medium tracking-[-0.075em] text-transparent">
                24K
              </span>{' '}
              小模型，
              <br />
              把电脑上的事
              <span className="relative inline-block text-azure-deep">
                做完
                <svg
                  className="absolute -bottom-[0.08em] left-0 h-[0.2em] w-full text-gold"
                  viewBox="0 0 200 16"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M4 11 C 52 2 138 2 196 9" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>
            </motion.h1>

            <motion.p
              variants={fadeUp}
              data-bp="lede"
              className="mt-5 max-w-[640px] text-[14.5px] leading-[1.85] text-ink-soft/90 sm:text-[15.5px] lg:mt-6 lg:text-[17px]"
            >
              HybridAct-MCP 是面向 Personal Agent 的轻量混合执行引擎。结构化优先，稀疏视觉按需兜底；写操作跨层核验，敏感步骤确定性接管。
            </motion.p>

            <motion.div
              variants={fadeUp}
              data-bp="cta"
              className="mt-6 flex flex-wrap items-center gap-2.5 lg:mt-8"
            >
              <motion.a
                href="#routes"
                whileHover={reduced ? undefined : { y: -2 }}
                whileTap={reduced ? undefined : { scale: 0.985 }}
                className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-3 text-[13px] font-semibold text-white shadow-[0_20px_44px_-20px_rgba(11,31,58,0.8)] transition-colors hover:bg-azure-deep sm:px-6"
              >
                探索三条航路
                <ArrowDown size={15} strokeWidth={2.4} />
              </motion.a>
              <motion.a
                href="./proposal.pdf"
                target="_blank"
                rel="noreferrer"
                whileHover={reduced ? undefined : { y: -2 }}
                whileTap={reduced ? undefined : { scale: 0.985 }}
                className="inline-flex items-center gap-2 rounded-full border border-white/85 bg-white/55 px-5 py-3 text-[13px] font-medium text-ink shadow-[0_16px_40px_-26px_rgba(11,31,58,0.55)] backdrop-blur-xl transition-colors hover:bg-white/80 sm:px-6"
              >
                <FileText size={15} strokeWidth={2.1} />
                下载完整方案
                <span className="ml-1 border-l border-ink/15 pl-2 font-mono text-[8px] text-ink/45">
                  PDF · 8 页
                </span>
              </motion.a>
            </motion.div>
          </motion.div>
        </div>

        <FlightInfoBar reduced={reduced} />
      </div>

      {/* The glass ring that travels with the cursor */}
      <motion.div
        className="pointer-events-none absolute left-0 top-0 z-40 hidden lg:block"
        style={{ x: ringX, y: ringY, width: radius * 2, height: radius * 2 }}
        aria-hidden="true"
      >
        <motion.span
          className="absolute inset-0 rounded-full border border-white/80"
          animate={reduced ? undefined : { scale: [1, 1.065, 1], opacity: [0.48, 0.14, 0.48] }}
          transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
        />
        <div className="lens-ring absolute inset-0 rounded-full" />
        <div className="absolute left-1/2 top-3 hidden -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/80 bg-white/72 px-3 py-1 font-mono text-[8px] font-medium uppercase tracking-[0.16em] text-azure-deep shadow-[0_12px_24px_-16px_rgba(11,31,58,0.5)] backdrop-blur-xl sm:flex">
          <Crosshair size={10} /> Structured layer · AX / DOM
        </div>
        <div className="absolute bottom-4 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-full bg-ink/78 px-2.5 py-1 font-mono text-[7.5px] uppercase tracking-[0.12em] text-white/85 backdrop-blur sm:flex">
          <MousePointer2 size={10} /> move cursor to reveal
        </div>
      </motion.div>
    </section>
  );
}
