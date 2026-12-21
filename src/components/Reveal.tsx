import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  once?: boolean;
  amount?: number;
};

/** Shared whileInView reveal (Framer Motion). */
export function Reveal({
  children,
  className,
  delay = 0,
  y = 24,
  once = true,
  amount = 0.18,
}: RevealProps) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount }}
      transition={{ duration: 0.7, delay, ease: [0.22, 0.8, 0.22, 1] }}
    >
      {children}
    </motion.div>
  );
}

type SectionTagProps = {
  code: string;
  label: string;
  light?: boolean;
  className?: string;
};

export function SectionTag({ code, label, light = false, className = '' }: SectionTagProps) {
  return (
    <p
      className={`flex items-center gap-2.5 font-mono text-[10px] font-medium uppercase tracking-[0.22em] ${
        light ? 'text-white/60' : 'text-ink/45'
      } ${className}`}
    >
      <span
        className={`inline-flex h-5 items-center rounded-full border px-2 text-[9px] tracking-[0.16em] ${
          light ? 'border-white/20 text-white/75' : 'border-ink/15 text-azure-deep'
        }`}
      >
        {code}
      </span>
      {label}
    </p>
  );
}
