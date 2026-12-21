import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, FileText, Menu, X } from 'lucide-react';
import { BrandMark } from './BrandMark';

export const NAV_ITEMS = [
  { label: 'Signature Routes', href: '#routes' },
  { label: 'Fleet', href: '#fleet' },
  { label: 'Verification', href: '#trust' },
  { label: 'HybridBench-25', href: '#benchmark' },
  { label: 'Flight Log', href: '#roadmap' },
  { label: 'Open Source', href: '#ecosystem' },
];

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 1024) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 border-b backdrop-blur-2xl transition-[background-color,border-color,box-shadow] duration-300 ${
        scrolled
          ? 'border-ink/10 bg-white/78 shadow-[0_18px_50px_-35px_rgba(11,31,58,0.55)]'
          : 'border-white/50 bg-white/42'
      }`}
    >
      <div className="mx-auto flex h-[68px] max-w-[1320px] items-center gap-4 px-5 sm:px-8">
        <a
          href="#top"
          aria-label="HybridAct-MCP，回到顶部"
          className="inline-flex shrink-0 items-center gap-2 text-ink"
        >
          <BrandMark size={26} />
          <span className="text-[17px] font-semibold leading-none tracking-[-0.035em]">
            HybridAct
          </span>
          <span className="mt-px rounded-[5px] border border-azure/25 bg-azure/8 px-1.5 py-0.5 font-mono text-[8px] leading-none tracking-[0.08em] text-azure-deep">
            MCP
          </span>
        </a>

        <nav aria-label="页面导航" className="ml-auto hidden items-center gap-1 lg:flex">
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="rounded-full px-2.5 py-2 text-[12px] font-medium text-ink/64 transition-colors hover:bg-white/55 hover:text-ink"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <a
            href="./proposal.pdf"
            target="_blank"
            rel="noreferrer"
            aria-label="下载完整方案 PDF（8 页）"
            className="hidden items-center gap-1.5 rounded-full bg-ink px-3.5 py-2 text-[11.5px] font-medium text-white shadow-[0_10px_26px_-14px_rgba(11,31,58,0.8)] transition-colors hover:bg-azure-deep sm:inline-flex"
          >
            <FileText size={13} strokeWidth={2.2} />
            <span>方案 PDF</span>
            <span className="font-mono text-[8px] text-white/50">8P</span>
          </a>
          <button
            type="button"
            aria-label={open ? '关闭菜单' : '打开菜单'}
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((value) => !value)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-ink/12 bg-white/55 text-ink transition-colors hover:bg-white lg:hidden"
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 0.8, 0.22, 1] }}
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-68px)] overflow-y-auto border-t border-ink/10 bg-white/96 px-5 pb-6 pt-2 shadow-[0_28px_60px_-30px_rgba(11,31,58,0.45)] backdrop-blur-2xl lg:hidden"
          >
            <nav aria-label="移动端导航" className="flex flex-col">
              {NAV_ITEMS.map((item, index) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 border-b border-ink/8 py-3.5 text-[15px] font-medium text-ink"
                >
                  <span className="font-mono text-[9px] text-ink/35">0{index + 1}</span>
                  {item.label}
                  <ArrowUpRight size={15} className="ml-auto text-ink/35" />
                </a>
              ))}
            </nav>
            <a
              href="./proposal.pdf"
              target="_blank"
              rel="noreferrer"
              onClick={() => setOpen(false)}
              className="mt-4 flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 text-[13px] font-medium text-white"
            >
              <FileText size={15} /> 下载完整方案
              <span className="font-mono text-[9px] text-white/55">PDF · 8 页</span>
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
