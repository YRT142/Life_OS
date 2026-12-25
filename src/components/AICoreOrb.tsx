import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { cn } from '../lib/utils';

export type AICoreStatus = 'idle' | 'listening' | 'thinking' | 'ready';

interface AICoreOrbProps {
  status: AICoreStatus;
  speechPulse?: number;
  size?: number;
}

const THINKING_STEPS = [
  'Reading open loops...',
  'Checking energy & sleep math...',
  'Assembling optimal blocks...',
];

/**
 * Reactive neural orbital core visualizer inside AI Co-Pilot.
 * Tilts gently toward pointer while idle, ripples live waveforms when listening,
 * spins scanner arcs during thinking, and flashes emerald readiness on completion.
 */
export const AICoreOrb: React.FC<AICoreOrbProps> = ({
  status,
  speechPulse = 0,
  size = 56,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (prefersReducedMotion || status !== 'idle') {
      setPointerOffset({ x: 0, y: 0 });
      return;
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const nx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 6;
      const ny = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 6;
      setPointerOffset({ x: nx, y: ny });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [status, prefersReducedMotion]);

  useEffect(() => {
    if (status !== 'thinking') {
      setStepIdx(0);
      return;
    }
    const id = window.setInterval(() => {
      setStepIdx((i) => (i + 1) % THINKING_STEPS.length);
    }, 1100);
    return () => window.clearInterval(id);
  }, [status]);

  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className="relative shrink-0 flex items-center justify-center"
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <svg viewBox="0 0 80 80" className="w-full h-full overflow-visible">
          {/* Outer Dashed Orbital Track */}
          <motion.circle
            cx="40"
            cy="40"
            r="34"
            fill="none"
            stroke={status === 'thinking' ? 'rgba(34,197,94,0.45)' : 'rgba(255,255,255,0.14)'}
            strokeWidth="1.2"
            strokeDasharray={status === 'thinking' ? '14 8' : '3 5'}
            animate={
              prefersReducedMotion
                ? undefined
                : {
                    rotate: status === 'thinking' ? 360 : 360,
                    scale: status === 'ready' ? [1, 1.09, 1] : 1,
                  }
            }
            transition={{
              rotate: { duration: status === 'thinking' ? 2.4 : 26, repeat: Infinity, ease: 'linear' },
              scale: { duration: 0.5 },
            }}
            style={{ originX: '40px', originY: '40px' }}
          />

          {/* Reactive Speech Wave Halo (Listening) */}
          {status === 'listening' && !prefersReducedMotion && (
            <motion.circle
              key={speechPulse}
              cx="40"
              cy="40"
              r="24"
              fill="none"
              stroke="#22C55E"
              strokeWidth="1.8"
              initial={{ scale: 0.85, opacity: 0.9 }}
              animate={{ scale: 1.48, opacity: 0 }}
              transition={{ duration: 0.75, ease: [0.2, 0.8, 0.2, 1] }}
              style={{ originX: '40px', originY: '40px' }}
            />
          )}

          {/* Counter-Rotating Scanner Arc (Thinking / Ready) */}
          <motion.circle
            cx="40"
            cy="40"
            r="25"
            fill="none"
            stroke={status === 'listening' || status === 'thinking' || status === 'ready' ? '#22C55E' : 'rgba(34,197,94,0.4)'}
            strokeWidth="1.6"
            strokeDasharray="36 120"
            strokeLinecap="round"
            animate={
              prefersReducedMotion
                ? undefined
                : {
                    rotate: -360,
                    x: pointerOffset.x * 0.45,
                    y: pointerOffset.y * 0.45,
                  }
            }
            transition={{
              rotate: { duration: status === 'thinking' ? 1.5 : 14, repeat: Infinity, ease: 'linear' },
              x: { duration: 0.25 },
              y: { duration: 0.25 },
            }}
            style={{ originX: '40px', originY: '40px' }}
          />

          {/* Inner Core Nucleus */}
          <motion.circle
            cx="40"
            cy="40"
            r="13"
            fill={status === 'thinking' || status === 'listening' ? 'rgba(34,197,94,0.22)' : 'rgba(34,197,94,0.12)'}
            stroke="#22C55E"
            strokeWidth="1.4"
            animate={
              prefersReducedMotion
                ? undefined
                : {
                    scale: status === 'listening' ? [1, 1.18, 1] : [1, 1.06, 1],
                    x: pointerOffset.x * 0.7,
                    y: pointerOffset.y * 0.7,
                  }
            }
            transition={{
              scale: { duration: status === 'listening' ? 0.65 : 3.2, repeat: Infinity, ease: 'easeInOut' },
              x: { duration: 0.2 },
              y: { duration: 0.2 },
            }}
            style={{ originX: '40px', originY: '40px' }}
          />

          {/* Tiny Emerald Center Pupil */}
          <motion.circle
            cx="40"
            cy="40"
            r="3.2"
            fill="#22C55E"
            animate={
              prefersReducedMotion
                ? undefined
                : {
                    x: pointerOffset.x,
                    y: pointerOffset.y,
                  }
            }
            transition={{ duration: 0.18 }}
          />
        </svg>
      </div>

      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-white">AI Life Co-Pilot</h2>
          <span
            className={cn(
              'text-[10px] font-mono px-1.5 py-0.5 rounded border',
              status === 'listening'
                ? 'bg-[#22C55E]/20 border-[#22C55E]/40 text-[#22C55E]'
                : status === 'thinking'
                  ? 'bg-sky-500/15 border-sky-500/35 text-sky-300'
                  : 'bg-white/[0.06] border-white/[0.1] text-zinc-400'
            )}
          >
            {status === 'listening'
              ? 'Voice Live'
              : status === 'thinking'
                ? 'Thinking'
                : status === 'ready'
                  ? 'Plan Ready'
                  : 'Ctrl+J'}
          </span>
        </div>
        <p className="text-[11px] text-zinc-400 truncate mt-0.5">
          {status === 'thinking'
            ? THINKING_STEPS[stepIdx]
            : status === 'listening'
              ? 'Speak naturally — capturing times & tasks...'
              : 'Auto-sorts messy dumps & reality-checks your day'}
        </p>
      </div>
    </div>
  );
};
