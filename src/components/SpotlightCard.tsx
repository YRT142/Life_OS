import React, { useRef } from 'react';
import { cn } from '../lib/utils';

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
  borderGlowColor?: string;
  liftOnHover?: boolean;
  tilt?: boolean;
}

/**
 * High-precision dark card with pointer-tracking interior emerald sheen,
 * masked 1px edge highlight, and optional ±2.5deg desktop 3D tilt
 * updated via DOM ref CSS custom properties (zero React re-renders).
 */
export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className,
  spotlightColor = 'rgba(34, 197, 94, 0.08)',
  borderGlowColor = 'rgba(34, 197, 94, 0.55)',
  liftOnHover = true,
  tilt = false,
  onPointerMove,
  onPointerLeave,
  style,
  ...rest
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' && cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      cardRef.current.style.setProperty('--mouse-x', `${px}px`);
      cardRef.current.style.setProperty('--mouse-y', `${py}px`);
      cardRef.current.style.setProperty('--spot-opacity', '1');

      if (tilt && rect.width > 0 && rect.height > 0) {
        const nx = (px / rect.width - 0.5) * 2; // -1 .. 1
        const ny = (py / rect.height - 0.5) * 2; // -1 .. 1
        const rx = (-ny * 2.4).toFixed(2);
        const ry = (nx * 2.4).toFixed(2);
        cardRef.current.style.setProperty('--tilt-rx', `${rx}deg`);
        cardRef.current.style.setProperty('--tilt-ry', `${ry}deg`);
      }
    }
    onPointerMove?.(e);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cardRef.current) {
      cardRef.current.style.setProperty('--spot-opacity', '0');
      if (tilt) {
        cardRef.current.style.setProperty('--tilt-rx', '0deg');
        cardRef.current.style.setProperty('--tilt-ry', '0deg');
      }
    }
    onPointerLeave?.(e);
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        {
          '--mouse-x': '-999px',
          '--mouse-y': '-999px',
          '--spot-opacity': '0',
          '--tilt-rx': '0deg',
          '--tilt-ry': '0deg',
          transform: tilt
            ? 'perspective(1000px) rotateX(var(--tilt-rx)) rotateY(var(--tilt-ry))'
            : undefined,
          ...style,
        } as React.CSSProperties
      }
      className={cn(
        'group/spot relative rounded-2xl bg-[#0E1110] border border-white/[0.08] overflow-hidden transition-[transform,border-color,background-color] duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)]',
        liftOnHover && 'hover:-translate-y-1 hover:border-white/[0.15]',
        className
      )}
      {...rest}
    >
      {/* Interior radial sheen near pointer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-200"
        style={{
          opacity: 'var(--spot-opacity)',
          background: `radial-gradient(460px circle at var(--mouse-x) var(--mouse-y), ${spotlightColor}, transparent 45%)`,
        }}
      />

      {/* Luminous 1px border edge highlight following cursor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl spotlight-border-glow transition-opacity duration-200"
        style={{
          opacity: 'var(--spot-opacity)',
          background: `radial-gradient(240px circle at var(--mouse-x) var(--mouse-y), ${borderGlowColor}, transparent 60%)`,
        }}
      />

      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
};
