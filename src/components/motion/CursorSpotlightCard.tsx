import { useEffect, useRef, type PropsWithChildren } from 'react';

export function CursorSpotlightCard({ children }: PropsWithChildren) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const card = ref.current!;
    const fine = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    let frame = 0;
    let x = 0, y = 0;
    function move(event: PointerEvent) {
      if (!fine.matches || event.pointerType === 'touch') return;
      x = event.clientX;
      y = event.clientY;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const rect = card.getBoundingClientRect();
        card.style.setProperty('--spot-x', x - rect.left + 'px');
        card.style.setProperty('--spot-y', y - rect.top + 'px');
        card.style.setProperty('--tilt', ((x - rect.left) / rect.width - .5) * 2 + 'deg');
        card.dataset.lit = 'true';
      });
    }
    function reset() {
      cancelAnimationFrame(frame);
      frame = 0;
      delete card.dataset.lit;
    }
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerleave', reset);
    card.addEventListener('pointercancel', reset);
    fine.addEventListener('change', reset);
    return () => {
      reset();
      card.removeEventListener('pointermove', move);
      card.removeEventListener('pointerleave', reset);
      card.removeEventListener('pointercancel', reset);
      fine.removeEventListener('change', reset);
    };
  }, []);
  return <div ref={ref} className="lum-glass lum-card">{children}</div>;
}
