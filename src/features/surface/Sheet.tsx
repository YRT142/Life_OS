import { useRef, type PropsWithChildren } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { motion, useDragControls, useReducedMotion } from 'motion/react';
import { useSurface } from './ThemeScope';
import { TactileButton } from '../../components/motion/TactileButton';

export function shouldDismiss(distance: number, velocity: number, height: number) {
  return distance > 0 && (distance >= height * 0.3 || velocity >= 700);
}

type Props = PropsWithChildren<{ title: string; mobile: boolean; dismiss: () => void;
  restore: () => void }>;

export function Sheet({ title, mobile, dismiss, restore, children }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const controls = useDragControls();
  const reduced = useReducedMotion();
  const attrs = useSurface();
  return <Dialog.Content asChild aria-describedby={undefined}
    onCloseAutoFocus={event => { event.preventDefault(); restore(); }}>
    <motion.div ref={panel} className="lum lum-glass lum-panel" {...attrs}
      initial={reduced ? false : mobile ? { y: '100%' } : { scale: 0.95, opacity: 0 }}
      animate={{ y: 0, scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 340, damping: 32, mass: 1 }}
      drag={mobile ? 'y' : false} dragControls={controls} dragListener={false}
      dragConstraints={{ top: 0 }} dragElastic={{ top: 0 }} dragSnapToOrigin dragMomentum={false}
      onDragEnd={(_, info) => {
        if (panel.current && shouldDismiss(info.offset.y, info.velocity.y, panel.current.offsetHeight)) dismiss();
      }}>
      {mobile && <div aria-hidden className="lum-handle"
        onPointerDown={event => controls.start(event)} />}
      <header className="lum-bar">
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Close asChild><TactileButton aria-label="Close">×</TactileButton></Dialog.Close>
      </header>
      <div className="lum-scroll">{children}</div>
    </motion.div>
  </Dialog.Content>;
}
