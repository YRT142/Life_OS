import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { soundEffects } from '../../utils/soundEffects';
import { cn } from '../../lib/utils';

interface TactileCheckboxProps {
  checked: boolean;
  onToggle: () => void;
  ariaLabel: string;
  variant?: 'task' | 'habit';
  size?: 'sm' | 'md';
  children?: React.ReactNode;
}

const SPARKS = [
  { tx: '-16px', ty: '-16px', color: '#22C55E' },
  { tx: '16px', ty: '-16px', color: '#4ADE80' },
  { tx: '-20px', ty: '4px', color: '#38BDF8' },
  { tx: '20px', ty: '4px', color: '#22C55E' },
  { tx: '-10px', ty: '16px', color: '#4ADE80' },
  { tx: '10px', ty: '16px', color: '#A7F3D0' },
  { tx: '0px', ty: '-22px', color: '#22C55E' },
];

/**
 * Tactile checkbox with spring SVG checkmark path drawing,
 * radial emerald spark burst on check, and sound/haptic feedback.
 */
export const TactileCheckbox: React.FC<TactileCheckboxProps> = ({
  checked,
  onToggle,
  ariaLabel,
  variant = 'task',
  size = 'sm',
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [burstKey, setBurstKey] = useState(0);
  const [showBurst, setShowBurst] = useState(false);

  useEffect(() => {
    if (burstKey === 0) return;
    setShowBurst(true);
    const t = window.setTimeout(() => setShowBurst(false), 620);
    return () => window.clearTimeout(t);
  }, [burstKey]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = !checked;
    if (next) {
      setBurstKey((k) => k + 1);
      if (variant === 'habit') soundEffects.playHabitStreak();
      else soundEffects.playTaskComplete();
    } else {
      soundEffects.playSoftClick();
    }
    onToggle();
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      aria-pressed={checked}
      className={cn(
        'relative rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer',
        size === 'md' ? 'w-5 h-5' : 'w-4 h-4',
        checked
          ? 'bg-[#22C55E] border-[#22C55E] text-[#05120A]'
          : 'border-white/25 hover:border-[#22C55E]/70 bg-transparent'
      )}
    >
      {showBurst && !prefersReducedMotion && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
          {variant === 'habit' && (
            <motion.span
              key={`ring-${burstKey}`}
              initial={{ scale: 0.7, opacity: 0.9 }}
              animate={{ scale: 2.2, opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
              className="absolute inset-0 rounded-full border border-[#22C55E]"
            />
          )}
          {SPARKS.map((s, idx) => (
            <span
              key={`${burstKey}-${idx}`}
              className="water-particle absolute w-1.5 h-1.5 rounded-full"
              style={
                {
                  backgroundColor: s.color,
                  '--tx': s.tx,
                  '--ty': s.ty,
                } as React.CSSProperties
              }
            />
          ))}
        </span>
      )}

      {checked ? (
        <svg viewBox="0 0 14 14" className={size === 'md' ? 'w-3.5 h-3.5' : 'w-3 h-3'} fill="none">
          <motion.path
            d="M3 7.2 L5.8 10 L11 4"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={prefersReducedMotion ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ type: 'spring', stiffness: 450, damping: 28 }}
          />
        </svg>
      ) : (
        children
      )}
    </button>
  );
};
