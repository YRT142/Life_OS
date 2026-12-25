import React, { useRef } from 'react';
import { cn } from '../lib/utils';

interface SpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
  borderGlowColor?: string;
  liftOnHover?: boolean;
}

/**
 * High-precision dark card with pointer-tracking interior emerald sheen
 * and masked 1px edge highlight updated via CSS custom properties (zero re-renders).
 */
export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className,
  spotlightColor = 'rgba(34, 197, 94, 0.08)',
  borderGlowColor = 'rgba(34, 197, 94, 0.55)',
  liftOnHover = true,
  onPointerMove,
  onPointerLeave,
  ...rest
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch' && cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      cardRef.current.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
      cardRef.current.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
      cardRef.current.style.setProperty('--spot-opacity', '1');
    }
    onPointerMove?.(e);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (cardRef.current) {
      cardRef.current.style.setProperty('--spot-opacity', '0');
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
