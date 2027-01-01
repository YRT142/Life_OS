import type { PropsWithChildren } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export function RevealSection({ children, className }: PropsWithChildren<{ className?: string }>) {
  const reduced = useReducedMotion();
  return <motion.section className={className}
    initial={reduced ? false : { opacity: 0, y: 16 }}
    whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.18 }}
    transition={{ duration: reduced ? 0 : 0.32, ease: [0.2, 0.8, 0.2, 1] }}>
    {children}
  </motion.section>;
}
