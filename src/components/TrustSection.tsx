import {
  ArrowRight,
  Check,
  LockKeyhole,
  Monitor,
  ShieldCheck,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Reveal, SectionTag } from './Reveal';

const LAYERS = [
  {
    code: 'L0',
    title: '前置守卫',
    en: 'PRE-FLIGHT',
    detail: 'elementFromPoint · enabled / readonly · 视口可见性 · ref_epoch',
    tone: 'bg-azure/8 text-azure-deep border-azure/20',
    check: true,
  },
  {
    code: 'L1',
    title: '结构与网络',
    en: 'STRUCT & NET',
    detail: 'MutationObserver 150–800ms · value 回读 · URL · XHR / Fetch 状态码',
    tone: 'bg-mint/8 text-[#0b7660] border-mint/20',
    check: true,
  },
  {
    code: 'L2',
    title: '局部像素',
    en: 'VISUAL DIFF',
    detail: 'ROI MSE / 块级哈希 · 可选 2B VLM 状态断言 · 专治 Canvas 写操作',
    tone: 'bg-coral/8 text-[#a94a22] border-coral/20',
    check: false,
  },
];

const TRIGGERS = [
  'reCAPTCHA / hCaptcha / Turnstile',
  'password 字段',
  '支付 / 转账',
  '永久删除',
  '发送邮件',
  '授权登录',
  '敏感系统路径',
];

const SAFETY: { icon: LucideIcon; title: string; detail: string }[] = [
  {
    icon: LockKeyhole,
    title: '最小权限受限 CDP',
    detail: '按站白名单 · 禁 file:// · 禁 getAllCookies',
  },
  {
    icon: Monitor,
    title: '无焦点后台执行',
    detail: 'macOS AX / Windows UIA · 不移动指针',
  },
  {
    icon: ShieldCheck,
    title: 'Yield-on-Human-Input',
    detail: '检测到物理键鼠移动，立即退避',
  },
  {
    icon: Zap,
    title: '零越权 Shell',
    detail: '不暴露通用 Shell / Bash 工具',
  },
];

export function TrustSection() {
  return (
    <section id="trust" className="relative overflow-hidden bg-[#f8fbff] py-20 sm:py-24 lg:py-32">
      <div className="pointer-events-none absolute -right-52 top-10 h-[34rem] w-[34rem] rounded-full bg-violet/8 blur-3xl" />
      <div className="relative mx-auto max-w-[1320px] px-5 sm:px-8">
        <div className="grid items-end gap-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(300px,0.8fr)] lg:gap-16">
          <Reveal>
            <SectionTag code="03" label="Trust by Construction" />
            <h2 className="mt-5 text-[clamp(2.3rem,4.7vw,4.4rem)] font-semibold leading-[1.07] tracking-[-0.05em] text-ink">
              写操作，不是发完指令
              <br />
              <span className="text-azure-deep">就算成功。</span>
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="max-w-[430px] text-[14px] leading-[1.9] text-ink-soft/85 lg:pb-2 lg:text-[14.5px]">
              HybridAct 把安全写进执行内核：每一次写入都要读回证据，每一个高风险决定都留给真实的人。
            </p>
          </Reveal>
        </div>

        <div className="mt-10 grid gap-5 lg:mt-14 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)]">
          <Reveal>
            <article className="relative flex h-full flex-col overflow-hidden rounded-[32px] border border-ink/10 bg-white/90 p-6 shadow-[0_30px_90px_-55px_rgba(11,31,58,0.36)] sm:p-8 lg:p-9">
              <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-mint via-azure to-transparent" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-mint/25 bg-mint/8 px-3 py-1.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.14em] text-[#0b7660]">
                  <Check size={12} strokeWidth={3} /> Post-Action Verifier
                </span>
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink/35">L0 → L2</span>
              </div>
              <h3 className="mt-5 text-[1.7rem] font-semibold tracking-[-0.04em] text-ink sm:text-[2rem]">
                跨层写后核验
              </h3>
              <p className="mt-3 max-w-[600px] text-[13px] leading-[1.85] text-ink-soft/85">
                每个副作用动作都不能“发完即成功”：从点击前的命中测试，到 DOM / 网络回读，再到画布像素差分。
              </p>

              <div className="mt-6 overflow-hidden rounded-[20px] border border-ink/10 bg-[#f8fbff]">
                {LAYERS.map((layer, index) => (
                  <div
                    key={layer.code}
                    className={`flex items-start gap-3 px-4 py-4 sm:gap-4 sm:px-5 ${
                      index < LAYERS.length - 1 ? 'border-b border-ink/8' : ''
                    }`}
                  >
                    <span
                      className={`mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border font-mono text-[10px] font-semibold ${layer.tone}`}
                    >
                      {layer.code}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <strong className="text-[13px] font-semibold text-ink">{layer.title}</strong>
                        <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-ink/35">
                          {layer.en}
                        </span>
                      </div>
                      <p className="mt-1.5 font-mono text-[9px] leading-5 text-ink-soft/70 sm:text-[9.5px]">
                        {layer.detail}
                      </p>
                    </div>
                    {layer.check ? (
                      <span className="mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-mint/10 text-[#0b8a6c]">
                        <Check size={13} strokeWidth={3} />
                      </span>
                    ) : (
                      <span className="mt-1 shrink-0 rounded-md border border-coral/25 bg-coral/6 px-2 py-1 font-mono text-[8px] text-[#a94a22]">
                        按需
                      </span>
                    )}
                  </div>
                ))}
              </div>

              <div className="mt-4 rounded-[18px] border border-dashed border-coral/35 bg-coral/5 px-4 py-3.5 sm:px-5">
                <div className="flex items-center gap-2 font-mono text-[9px] font-semibold uppercase tracking-[0.08em] text-[#a94a22]">
                  <span className="h-1.5 w-1.5 rounded-full bg-coral" />
                  UNVERIFIED_NO_EFFECT
                </div>
                <p className="mt-2 text-[12px] leading-[1.75] text-ink-soft/85">
                  “输入框值回读仍为空，建议切换逐字符键入模式。”
                </p>
                <span className="mt-1 block text-[11px] text-ink/40">
                  结构化诊断 → 驱动模型在 1 轮内自愈
                </span>
              </div>
            </article>
          </Reveal>

          <Reveal delay={0.08}>
            <article className="relative flex h-full flex-col overflow-hidden rounded-[32px] border border-violet/20 bg-[linear-gradient(180deg,#faf8ff_0%,#ffffff_70%)] p-6 shadow-[0_30px_90px_-55px_rgba(70,55,180,0.3)] sm:p-8 lg:p-9">
              <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-violet via-[#b9abff] to-transparent" />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-violet/25 bg-violet/8 px-3 py-1.5 font-mono text-[8.5px] font-semibold uppercase tracking-[0.14em] text-[#5144ba]">
                  <ShieldCheck size={12} strokeWidth={2.3} /> Human in the Loop
                </span>
                <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink/35">Hard-coded gate</span>
              </div>
              <h3 className="mt-5 text-[1.7rem] font-semibold tracking-[-0.04em] text-ink sm:text-[2rem]">
                确定性人工接管
              </h3>
              <p className="mt-3 max-w-[480px] text-[13px] leading-[1.85] text-ink-soft/85">
                不是「请模型停下来问一下」。接管是由执行内核控制的硬状态机，模型无法用参数绕过。
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2 rounded-[18px] border border-ink/10 bg-white/70 px-3.5 py-3.5">
                <span className="rounded-lg border border-ink/10 bg-white px-2.5 py-1.5 font-mono text-[8.5px] text-ink/65">
                  RUNNING
                </span>
                <ArrowRight size={13} className="text-ink/30" />
                <span className="rounded-lg border border-violet/25 bg-violet/10 px-2.5 py-1.5 font-mono text-[8.5px] font-medium text-[#5144ba]">
                  WAITING_FOR_HUMAN
                </span>
                <ArrowRight size={13} className="text-ink/30" />
                <span className="rounded-lg border border-ink/10 bg-white px-2.5 py-1.5 font-mono text-[8.5px] text-ink/65">
                  Resume / Abort
                </span>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {TRIGGERS.map((trigger) => (
                  <span
                    key={trigger}
                    className="rounded-full border border-ink/10 bg-white/65 px-2.5 py-1 font-mono text-[8px] leading-4 text-ink-soft/70"
                  >
                    {trigger}
                  </span>
                ))}
              </div>

              <ol className="mt-5 space-y-2.5">
                {[
                  ['01', '冻结任务队列，持久化上下文与现场快照'],
                  ['02', '向宿主发出 WAITING_FOR_HUMAN 载荷'],
                  ['03', 'Resume / Abort 后重抓快照，确认阻碍解除，再继续'],
                ].map(([num, text]) => (
                  <li key={num} className="flex items-start gap-2.5 text-[12px] leading-[1.75] text-ink-soft/85">
                    <span className="mt-0.5 rounded-md border border-violet/20 bg-violet/6 px-1.5 py-0.5 font-mono text-[8px] text-[#5144ba]">
                      {num}
                    </span>
                    {text}
                  </li>
                ))}
              </ol>

              <div className="mt-auto flex items-start gap-2 border-t border-ink/10 pt-4 text-[11px] leading-[1.7] text-ink-soft/70">
                <LockKeyhole size={14} className="mt-0.5 shrink-0 text-violet" />
                模型无法通过参数绕过 · 严禁越权 Shell / Bash 工具
              </div>
            </article>
          </Reveal>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SAFETY.map((item, index) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.title} delay={index * 0.05}>
                <div className="flex h-full items-start gap-3 rounded-[20px] border border-ink/10 bg-white/72 px-4 py-4 shadow-[0_20px_50px_-40px_rgba(11,31,58,0.35)] backdrop-blur">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-azure/15 bg-azure/8 text-azure-deep">
                    <Icon size={15} strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-[12px] font-semibold leading-5 text-ink">{item.title}</strong>
                    <span className="mt-0.5 block text-[10px] leading-[1.6] text-ink-soft/65">{item.detail}</span>
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
