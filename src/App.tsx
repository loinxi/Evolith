import { useEffect } from 'react';
import Lenis from 'lenis';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { SignatureRoutes } from './components/SignatureRoutes';
import { Fleet } from './components/Fleet';
import { TrustSection } from './components/TrustSection';
import { BenchmarkSection } from './components/BenchmarkSection';
import { RoadmapSection } from './components/RoadmapSection';
import { EcosystemSection } from './components/EcosystemSection';
import { Closing, SiteFooter } from './components/Closing';

type LenisWindow = Window & { __lenis?: Lenis };

export default function App() {
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const lenis = new Lenis({
      lerp: 0.1,
      wheelMultiplier: 0.9,
      smoothWheel: true,
    });
    (window as LenisWindow).__lenis = lenis;

    let frame = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    };
    frame = requestAnimationFrame(raf);

    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return;
      }
      const target = event.target as Element | null;
      const anchor = target?.closest?.('a[href^="#"]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const hash = anchor.getAttribute('href');
      if (!hash || hash === '#') return;
      const section = document.querySelector<HTMLElement>(hash);
      if (!section) return;

      event.preventDefault();
      lenis.scrollTo(section, { offset: 0, duration: 1.25 });
      window.history.replaceState(null, '', hash);
    };

    document.addEventListener('click', onClick);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('click', onClick);
      lenis.destroy();
      delete (window as LenisWindow).__lenis;
    };
  }, []);

  return (
    <div className="min-h-screen overflow-x-clip bg-paper text-ink">
      <a
        href="#main"
        className="fixed left-4 top-3 z-[200] -translate-y-24 rounded-full bg-ink px-4 py-2 text-[12px] font-medium text-white transition focus:translate-y-0"
      >
        跳到主要内容
      </a>
      <Navbar />
      <main id="main">
        <Hero />
        <SignatureRoutes />
        <Fleet />
        <TrustSection />
        <BenchmarkSection />
        <RoadmapSection />
        <EcosystemSection />
        <Closing />
      </main>
      <SiteFooter />
    </div>
  );
}
