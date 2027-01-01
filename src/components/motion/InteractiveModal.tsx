import { useLayoutEffect, useRef, useState, type PropsWithChildren } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { motion, useReducedMotion } from 'motion/react';
import { Sheet } from '../../features/surface/Sheet';
import { useSurface } from '../../features/surface/ThemeScope';

type Props = PropsWithChildren<{ title: string; open: boolean; onOpenChange: (open: boolean) => void;
  canDismiss?: () => boolean }>;

export function InteractiveModal({ title, open, onOpenChange, canDismiss, children }: Props) {
  const attrs = useSurface();
  const reduced = useReducedMotion();
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' &&
    window.matchMedia?.('(max-width: 767px)').matches);
  const previous = useRef<HTMLElement | null>(null);
  function dismiss() {
    if (canDismiss?.() === false) return false;
    onOpenChange(false);
    return true;
  }
  const request = useRef(dismiss);
  request.current = dismiss;

  useLayoutEffect(() => {
    if (!open) return;
    if (document.activeElement instanceof HTMLElement) previous.current = document.activeElement;
    const media = matchMedia('(max-width: 767px)');
    const resize = () => setMobile(media.matches);
    resize();
    media.addEventListener('change', resize);
    // Defer the history entry so StrictMode's setup probe cannot pop a real entry.
    const id = performance.now();
    function push() {
      history.pushState({ ...history.state, luminousDialog: id }, '');
    }
    function back() {
      if (!request.current()) push();
    }
    const timer = window.setTimeout(() => {
      push();
      window.addEventListener('popstate', back);
    }, 0);
    return () => {
      media.removeEventListener('change', resize);
      clearTimeout(timer);
      window.removeEventListener('popstate', back);
      if (history.state?.luminousDialog === id) history.back();
    };
  }, [open]);

  return <Dialog.Root open={open} onOpenChange={next => next ? onOpenChange(true) : dismiss()}>
    <Dialog.Portal>
      <Dialog.Overlay asChild>
        <motion.div className="lum lum-scrim" {...attrs}
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : 0.18 }}>
          <Sheet title={title} mobile={mobile} dismiss={dismiss}
            restore={() => previous.current?.focus({ preventScroll: true })}>
            {children}
          </Sheet>
        </motion.div>
      </Dialog.Overlay>
    </Dialog.Portal>
  </Dialog.Root>;
}
