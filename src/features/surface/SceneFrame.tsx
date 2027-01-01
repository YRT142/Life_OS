import type { PropsWithChildren } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useSurface } from './ThemeScope';

export function SceneFrame({ children }: PropsWithChildren) {
  const scope = useSurface();
  const reduced = useReducedMotion();
  return <div className="lum-scene">
    <AnimatePresence initial={false}>
      <motion.div key={scope['data-sky']} aria-hidden className="lum lum-sky" {...scope}
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        transition={{ duration: reduced ? 0 : 0.6 }} />
    </AnimatePresence>
    {children}
  </div>;
}
