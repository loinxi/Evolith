import { motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, FileText, Plane } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { SectionTag } from './Reveal';

export function Closing() {
  const reduced = useReducedMotion();

  return (
    <section className="bg-[#f8fbff] px-4 pb-16 pt-4 sm:px-8 sm:pb-20 lg:pb-24">
      <div className="cta-sky relative isolate mx-auto max-w-[1320px] overflow-hidden rounded-[36px] px-6 py-14 text-white shadow-[0_40px_110px_-55px_rgba(24,82,207,0.8)] sm:rounded-[42px] sm:px-10 sm:py-18 lg:px-16 lg:py-24">
        <div className="pointer-events-none absolute -right-24 -top-24 h-[26rem] w-[26rem] rounded-full border border-white/12" />
        <div className="pointer-events-none absolute -right-6 -top-6 h-[18rem] w-[18rem] rounded-full border border-white/12" />
        <div className="cta-runway pointer-events-none absolute bottom-7 left-0 right-0 h-[2px] opacity-35" />

        <div className="relative z-10 max-w-[760px]">
          <SectionTag code="READY" label="Proposal v1.0" light />
          <h2 className="mt-5 text-[clamp(2.55rem,5.3vw,5.2rem)] font-semibold leading-[1.04] tracking-[-0.055em] text-white">
            把每一步，
            <br />
            <span className="text-white/68">做成可验证的进展。</span>
          </h2>
          <p className="mt-5 max-w-[540px] text-[14px] leading-[1.9] text-white/72 sm:text-[15px]">
            HybridAct-MCP 要把 24K 小模型，变成真实桌面上可信赖的执行者。完整方案、架构与基准都在这里。
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-2.5">
            <motion.a
              href="./proposal.pdf"
              target="_blank"
              rel="noreferrer"
              whileHover={reduced ? undefined : { y: -2 }}
              whileTap={reduced ? undefined : { scale: 0.985 }}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 text-[13px] font-semibold text-ink shadow-[0_18px_36px_-22px_rgba(11,31,58,0.65)] transition hover:bg-[#f4f8ff]"
            >
              <FileText size={15} strokeWidth={2.2} />
              下载完整方案
              <span className="ml-1 border-l border-ink/15 pl-2 font-mono text-[8px] font-medium text-ink/50">
                PDF · 8 页
              </span>
            </motion.a>
            <motion.a
              href="#routes"
              whileHover={reduced ? undefined : { y: -2 }}
              whileTap={reduced ? undefined : { scale: 0.985 }}
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-5 py-3 text-[13px] font-medium text-white backdrop-blur-xl transition hover:bg-white/16"
            >
              回顾三条航路
              <ArrowUpRight size={15} />
            </motion.a>
          </div>

          <div className="mt-8 font-mono text-[8px] uppercase leading-5 tracking-[0.1em] text-white/45">
            HYBRIDACT-MCP · PROPOSAL V1.0 · MIT / APACHE-2.0 · AI HACKATHON TOUR 2027
          </div>
        </div>

        <div className="pointer-events-none absolute right-[5%] top-1/2 hidden -translate-y-1/2 lg:block" aria-hidden="true">
          <div className="relative flex h-[280px] w-[280px] items-center justify-center rounded-full border border-white/22">
            <div className="absolute inset-5 rounded-full border border-dashed border-white/22" />
            <div className="absolute inset-12 rounded-full border border-white/12" />
            <div className="flex flex-col items-center">
              <span className="font-mono text-[4.4rem] font-medium leading-none tracking-[-0.1em] text-white">
                24K
              </span>
              <span className="mt-2 font-mono text-[8px] uppercase tracking-[0.24em] text-white/55">
                context window
              </span>
            </div>
            <span className="absolute left-1/2 top-[-9px] flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full bg-white text-azure-deep shadow">
              <Plane size={12} strokeWidth={2.3} className="rotate-45" />
            </span>
            <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-[7px] uppercase tracking-[0.12em] text-white/65">
              cleared for take-off
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-ink text-white/65">
      <div className="mx-auto max-w-[1320px] px-5 pb-7 pt-12 sm:px-8 lg:pt-16">
        <div className="grid gap-10 md:grid-cols-[1.45fr_repeat(3,minmax(0,0.55fr))]">
          <div>
            <a href="#top" className="inline-flex items-center gap-2 text-white">
              <BrandMark size={26} />
              <span className="text-[17px] font-semibold tracking-[-0.035em]">HybridAct</span>
              <span className="mt-px rounded-[5px] border border-white/18 px-1.5 py-0.5 font-mono text-[8px] leading-none tracking-[0.08em] text-white/60">
                MCP
              </span>
            </a>
            <p className="mt-4 max-w-[290px] text-[11.5px] leading-[1.85] text-white/55">
              面向 24K 小模型的轻量混合执行引擎，与可复现的多应用评测基准。
            </p>
            <div className="mt-4 inline-flex items-center gap-2 font-mono text-[8px] tracking-[0.04em] text-white/45">
              <span className="h-1.5 w-1.5 rounded-full bg-mint" /> 方案阶段 · Proposal v1.0
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <h4 className="mb-1 font-mono text-[8px] font-medium uppercase tracking-[0.16em] text-white/35">
              Project
            </h4>
            <a href="#routes" className="w-fit text-[11.5px] hover:text-white">Signature Routes</a>
            <a href="#fleet" className="w-fit text-[11.5px] hover:text-white">Fleet</a>
            <a href="#trust" className="w-fit text-[11.5px] hover:text-white">Verification</a>
            <a href="#benchmark" className="w-fit text-[11.5px] hover:text-white">HybridBench-25</a>
          </div>

          <div className="flex flex-col gap-2">
            <h4 className="mb-1 font-mono text-[8px] font-medium uppercase tracking-[0.16em] text-white/35">
              Ecosystem
            </h4>
            <a href="https://github.com/simplexai-labs/linger" target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-[11.5px] hover:text-white">
              Linger <ArrowUpRight size={11} />
            </a>
            <a href="https://github.com/simplexai-labs/PolyStrata" target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-[11.5px] hover:text-white">
              PolyStrata <ArrowUpRight size={11} />
            </a>
            <a href="https://modelscope.cn/" target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-[11.5px] hover:text-white">
              ModelScope <ArrowUpRight size={11} />
            </a>
            <a href="https://modelcontextprotocol.io/" target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-[11.5px] hover:text-white">
              Model Context Protocol <ArrowUpRight size={11} />
            </a>
          </div>

          <div className="flex flex-col gap-2">
            <h4 className="mb-1 font-mono text-[8px] font-medium uppercase tracking-[0.16em] text-white/35">
              Resources
            </h4>
            <a href="./proposal.pdf" target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-[11.5px] hover:text-white">
              完整方案 PDF <ArrowUpRight size={11} />
            </a>
            <a href="https://modelscope.cn/active/AIHT2027?topic=5.2" target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-1 text-[11.5px] hover:text-white">
              课题 5.2 <ArrowUpRight size={11} />
            </a>
            <a href="#roadmap" className="w-fit text-[11.5px] hover:text-white">Flight Log</a>
            <a href="#ecosystem" className="w-fit text-[11.5px] hover:text-white">Open Source</a>
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-white/10 pt-5 font-mono text-[7.5px] leading-5 tracking-[0.04em] text-white/32 md:flex-row md:flex-wrap md:justify-between">
          <span>© 2026 HYBRIDACT-MCP · PROPOSAL STAGE</span>
          <span>AI HACKATHON TOUR 2027 · 方向五 PERSONAL AGENT · 课题 5.2</span>
          <span>HybridAct-MCP 为暂定名 · 页面数字为方案目标，非实测结果</span>
        </div>
      </div>
    </footer>
  );
}
