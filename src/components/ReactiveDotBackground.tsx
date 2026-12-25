import React, { useEffect, useRef } from 'react';

interface ReactiveDotBackgroundProps {
  variant?: 'landing' | 'app';
}

interface Ripple {
  x: number;
  y: number;
  startTime: number;
}

/**
 * Global HiDPI HTML5 Canvas cursor-reactive dot matrix.
 * Renders resting obsidian dots, emerald magnetic spotlight near pointer,
 * and click ripples with 0 React re-renders and automatic idle rAF sleep.
 */
export const ReactiveDotBackground: React.FC<ReactiveDotBackgroundProps> = ({
  variant = 'app',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isLanding = variant === 'landing';
    const spacing = 28;
    const restAlpha = isLanding ? 0.08 : 0.045;
    const radius = isLanding ? 250 : 190;
    const peakEmeraldAlpha = isLanding ? 0.88 : 0.48;
    const maxDotRadius = isLanding ? 2.2 : 1.75;
    const maxDisplacement = isLanding ? 4.5 : 2.5;
    const haloAlpha = isLanding ? 0.055 : 0.025;
    const rippleMaxR = isLanding ? 280 : 180;
    const rippleDurationMs = isLanding ? 650 : 550;

    const coarseQuery = window.matchMedia('(pointer: coarse)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const isStaticMode = () => coarseQuery.matches || motionQuery.matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(2, window.devicePixelRatio || 1);

    let targetX = -9999;
    let targetY = -9999;
    let curX = -9999;
    let curY = -9999;
    let pointerActive = false;
    const ripples: Ripple[] = [];
    let rafId: number | null = null;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame(performance.now());
    };

    const drawFrame = (now: number) => {
      ctx.clearRect(0, 0, width, height);

      // Prune finished ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        if (now - ripples[i].startTime > rippleDurationMs) {
          ripples.splice(i, 1);
        }
      }

      const staticOnly = isStaticMode();

      // Restrained radial emerald halo centered softly around active pointer
      if (!staticOnly && pointerActive && curX > -1000) {
        const halo = ctx.createRadialGradient(curX, curY, 0, curX, curY, radius * 1.1);
        halo.addColorStop(0, `rgba(34, 197, 94, ${haloAlpha})`);
        halo.addColorStop(1, 'rgba(34, 197, 94, 0)');
        ctx.fillStyle = halo;
        ctx.fillRect(
          Math.max(0, curX - radius * 1.15),
          Math.max(0, curY - radius * 1.15),
          radius * 2.3,
          radius * 2.3
        );
      }

      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;

      for (let r = 0; r < rows; r++) {
        const baseY = r * spacing + 14;
        for (let c = 0; c < cols; c++) {
          const baseX = c * spacing + 14;

          let dotR = 1.0;
          let ox = baseX;
          let oy = baseY;
          let emeraldMix = 0;

          if (!staticOnly && pointerActive && curX > -1000) {
            const dx = baseX - curX;
            const dy = baseY - curY;
            const distSq = dx * dx + dy * dy;
            if (distSq < radius * radius) {
              const dist = Math.sqrt(distSq);
              const t = 1 - dist / radius;
              const smoothT = t * t * (3 - 2 * t);
              emeraldMix = Math.max(emeraldMix, smoothT);
              dotR = 1.0 + (maxDotRadius - 1.0) * smoothT;
              if (dist > 0.5) {
                const push = smoothT * maxDisplacement;
                ox += (dx / dist) * push;
                oy += (dy / dist) * push;
              }
            }
          }

          if (!staticOnly && ripples.length > 0) {
            for (let k = 0; k < ripples.length; k++) {
              const rp = ripples[k];
              const age = now - rp.startTime;
              const p = age / rippleDurationMs;
              const ringR = p * rippleMaxR;
              const dx = baseX - rp.x;
              const dy = baseY - rp.y;
              const dist = Math.sqrt(dx * dx + dy * dy);
              const band = 42;
              const delta = Math.abs(dist - ringR);
              if (delta < band) {
                const wave = (1 - delta / band) * (1 - p);
                emeraldMix = Math.max(emeraldMix, wave * 0.85);
                dotR = Math.max(dotR, 1.0 + wave * 1.15);
                if (dist > 0.5) {
                  ox += (dx / dist) * wave * 2.5;
                  oy += (dy / dist) * wave * 2.5;
                }
              }
            }
          }

          if (emeraldMix > 0.02) {
            const alpha = restAlpha + (peakEmeraldAlpha - restAlpha) * emeraldMix;
            ctx.fillStyle = `rgba(34, 197, 94, ${alpha.toFixed(3)})`;
          } else {
            ctx.fillStyle = `rgba(255, 255, 255, ${restAlpha})`;
          }

          ctx.beginPath();
          ctx.arc(ox, oy, dotR, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = (now: number) => {
      rafId = null;

      if (pointerActive) {
        curX += (targetX - curX) * 0.14;
        curY += (targetY - curY) * 0.14;
      } else if (curX > -5000) {
        curX = -9999;
        curY = -9999;
      }

      drawFrame(now);

      const inertiaActive =
        pointerActive &&
        (Math.abs(targetX - curX) > 0.25 || Math.abs(targetY - curY) > 0.25);

      if (!isStaticMode() && (inertiaActive || ripples.length > 0)) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const ensureLoop = () => {
      if (isStaticMode()) {
        drawFrame(performance.now());
        return;
      }
      if (rafId === null) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || isStaticMode()) return;
      if (!pointerActive) {
        curX = e.clientX;
        curY = e.clientY;
      }
      targetX = e.clientX;
      targetY = e.clientY;
      pointerActive = true;
      ensureLoop();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || isStaticMode()) return;
      targetX = e.clientX;
      targetY = e.clientY;
      if (!pointerActive) {
        curX = e.clientX;
        curY = e.clientY;
        pointerActive = true;
      }
      ripples.push({ x: e.clientX, y: e.clientY, startTime: performance.now() });
      if (ripples.length > 4) ripples.shift();
      ensureLoop();
    };

    const onPointerLeave = () => {
      pointerActive = false;
      targetX = -9999;
      targetY = -9999;
      ensureLoop();
    };

    const onMediaChange = () => {
      drawFrame(performance.now());
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    coarseQuery.addEventListener?.('change', onMediaChange);
    motionQuery.addEventListener?.('change', onMediaChange);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerleave', onPointerLeave);
      coarseQuery.removeEventListener?.('change', onMediaChange);
      motionQuery.removeEventListener?.('change', onMediaChange);
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0"
    />
  );
};
