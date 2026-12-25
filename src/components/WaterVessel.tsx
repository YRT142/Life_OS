import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { RollingNumber } from './RollingNumber';
import { soundEffects } from '../utils/soundEffects';

interface WaterVesselProps {
  current: number;
  goal: number;
  mlPerGlass?: number;
  compact?: boolean;
  /** Incrementing pourNonce forces a pour animation even if visually capped */
  pourTrigger?: number;
}

const SPLASH_DROPLETS = [
  { dx: -15, dy: -20, r: 2.1, delay: 0.02 },
  { dx: 14, dy: -22, r: 2.0, delay: 0.05 },
  { dx: -8, dy: -28, r: 1.7, delay: 0.08 },
  { dx: 9, dy: -16, r: 1.8, delay: 0.03 },
  { dx: 0, dy: -30, r: 2.2, delay: 0.06 },
];

const GOAL_BURST = [
  { tx: '-38px', ty: '-36px', color: '#38BDF8' },
  { tx: '38px', ty: '-38px', color: '#22C55E' },
  { tx: '-50px', ty: '-6px', color: '#38BDF8' },
  { tx: '50px', ty: '-8px', color: '#34D399' },
  { tx: '-20px', ty: '-52px', color: '#A5F3FC' },
  { tx: '22px', ty: '-50px', color: '#22C55E' },
  { tx: '0px', ty: '-58px', color: '#67E8F9' },
];

/**
 * Signature 3D Animated Water Vessel with pouring obsidian-and-aqua hairline carafe,
 * dynamic curved stream down to exact live liquid level, splash impact ripple,
 * rolling odometer percentage, and 100% hydration goal celebration ring.
 */
export const WaterVessel: React.FC<WaterVesselProps> = ({
  current,
  goal,
  mlPerGlass = 250,
  compact = false,
  pourTrigger,
}) => {
  const uid = useId().replace(/:/g, '');
  const prefersReducedMotion = useReducedMotion();

  const safeGoal = Math.max(1, goal);
  const ratio = Math.min(1, Math.max(0, current / safeGoal));
  const pct = Math.round(ratio * 100);
  const bottomY = 138;
  const maxLiquidH = 98;
  const liquidTopY = bottomY - Math.round(ratio * maxLiquidH);
  const streamEndY = Math.max(42, Math.min(bottomY - 4, liquidTopY + 2));

  const prevCurrentRef = useRef(current);
  const pourTimerRef = useRef<number | null>(null);
  const burstTimerRef = useRef<number | null>(null);

  const [pouring, setPouring] = useState(false);
  const [impactKey, setImpactKey] = useState(0);
  const [sloshKey, setSloshKey] = useState(0);
  const [goalRingKey, setGoalRingKey] = useState(0);
  const [showGoalBurst, setShowGoalBurst] = useState(false);

  const triggerPour = (hitGoal: boolean) => {
    setSloshKey((k) => k + 1);
    setImpactKey((k) => k + 1);
    if (!prefersReducedMotion) {
      setPouring(true);
      if (pourTimerRef.current !== null) window.clearTimeout(pourTimerRef.current);
      pourTimerRef.current = window.setTimeout(() => {
        setPouring(false);
      }, 920);
    }

    if (hitGoal) {
      soundEffects.playSuccessChord();
      setGoalRingKey((k) => k + 1);
      setShowGoalBurst(true);
      if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
      burstTimerRef.current = window.setTimeout(() => setShowGoalBurst(false), 850);
    } else {
      soundEffects.playWaterPour();
    }
  };

  useEffect(() => {
    const prev = prevCurrentRef.current;
    prevCurrentRef.current = current;
    if (current > prev) {
      triggerPour(prev < safeGoal && current >= safeGoal);
    } else if (current < prev) {
      setSloshKey((k) => k + 1);
      soundEffects.playSoftClick();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current, safeGoal]);

  useEffect(() => {
    if (pourTrigger && pourTrigger > 0) {
      triggerPour(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pourTrigger]);

  useEffect(() => {
    return () => {
      if (pourTimerRef.current !== null) window.clearTimeout(pourTimerRef.current);
      if (burstTimerRef.current !== null) window.clearTimeout(burstTimerRef.current);
    };
  }, []);

  const clipId = `vessel-clip-${uid}`;
  const waterFrontId = `water-front-${uid}`;
  const waterBackId = `water-back-${uid}`;
  const glassBodyId = `glass-body-${uid}`;

  return (
    <div
      className="relative flex flex-col items-center justify-center select-none"
      aria-label={`Water intake ${current} of ${safeGoal} glasses (${current * mlPerGlass} ml, ${pct}%)`}
    >
      {/* 100% Goal Celebration Ring Sweep + Burst Droplets */}
      {showGoalBurst && !prefersReducedMotion && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
          <motion.div
            key={`sweep-${goalRingKey}`}
            initial={{ scale: 0.55, opacity: 0.9 }}
            animate={{ scale: 1.55, opacity: 0 }}
            transition={{ duration: 0.85, ease: [0.2, 0.8, 0.2, 1] }}
            className="w-28 h-28 rounded-full border-2 border-[#22C55E] shadow-[0_0_24px_rgba(34,197,94,0.65)]"
          />
          {GOAL_BURST.map((p, i) => (
            <span
              key={`gb-${goalRingKey}-${i}`}
              className="water-particle absolute w-2 h-2 rounded-full"
              style={
                {
                  backgroundColor: p.color,
                  '--tx': p.tx,
                  '--ty': p.ty,
                  boxShadow: `0 0 8px ${p.color}`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      <div key={sloshKey} className={sloshKey > 0 ? 'water-slosh' : ''}>
        <svg
          width={compact ? 136 : 156}
          height={compact ? 142 : 158}
          viewBox="0 0 156 156"
          role="img"
          aria-label={`Hydration level ${pct}%`}
          className="overflow-visible drop-shadow-[0_6px_22px_rgba(56,189,248,0.18)]"
        >
          <defs>
            <clipPath id={clipId}>
              <path d="M26 34 L98 34 L87 134 Q86 139 79 139 L45 139 Q38 139 37 134 Z" />
            </clipPath>
            <linearGradient id={waterFrontId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.92" />
              <stop offset="55%" stopColor="#0EA5E9" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#0369A1" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id={waterBackId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#0284C7" stopOpacity="0.68" />
            </linearGradient>
            <linearGradient id={glassBodyId} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="rgba(255,255,255,0.12)" />
              <stop offset="22%" stopColor="rgba(255,255,255,0.03)" />
              <stop offset="78%" stopColor="rgba(255,255,255,0.02)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.1)" />
            </linearGradient>
          </defs>

          {/* Back Rim Depth */}
          <ellipse
            cx="62"
            cy="34"
            rx="36"
            ry="6"
            fill="rgba(255,255,255,0.03)"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.2"
          />

          {/* Glass Shell Fill */}
          <path
            d="M26 34 L98 34 L87 134 Q86 139 79 139 L45 139 Q38 139 37 134 Z"
            fill={`url(#${glassBodyId})`}
          />

          {/* Clipped Animated Liquid, Waves, Splash & Bubbles */}
          <g clipPath={`url(#${clipId})`}>
            {ratio > 0 && (
              <g
                style={{
                  transform: `translateY(${liquidTopY}px)`,
                  transition: 'transform 0.58s cubic-bezier(0.34, 1.4, 0.64, 1)',
                }}
              >
                <path
                  className="wave-layer-2"
                  d="M -120 0 Q -90 -6 -60 0 T 0 0 T 60 0 T 120 0 T 180 0 T 240 0 V 140 H -120 Z"
                  fill={`url(#${waterBackId})`}
                />
                <path
                  className="wave-layer-1"
                  d="M -120 2 Q -90 8 -60 2 T 0 2 T 60 2 T 120 2 T 180 2 T 240 2 V 140 H -120 Z"
                  fill={`url(#${waterFrontId})`}
                />
              </g>
            )}

            {/* Rising Bubbles */}
            {ratio > 0.08 && (
              <>
                <circle
                  cx="48"
                  cy="132"
                  r="2.1"
                  fill="rgba(224,242,254,0.62)"
                  className="water-bubble"
                  style={{ '--dur': '3.4s' } as React.CSSProperties}
                />
                <circle
                  cx="73"
                  cy="130"
                  r="1.9"
                  fill="rgba(186,230,253,0.52)"
                  className="water-bubble"
                  style={{ '--dur': '2.8s', '--delay': '1.05s' } as React.CSSProperties}
                />
                <circle
                  cx="61"
                  cy="134"
                  r="1.5"
                  fill="rgba(224,242,254,0.48)"
                  className="water-bubble"
                  style={{ '--dur': '3.9s', '--delay': '0.5s' } as React.CSSProperties}
                />
              </>
            )}

            {/* Specular Vertical Highlight */}
            <path d="M33 38 L42 132" stroke="rgba(255,255,255,0.16)" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M88 42 L80 128" stroke="rgba(255,255,255,0.08)" strokeWidth="1.5" strokeLinecap="round" />
          </g>

          {/* Dynamic Curved Pour Stream & Physical Splash Impact */}
          <AnimatePresence>
            {pouring && (
              <g key={`stream-${impactKey}`}>
                <motion.path
                  d={`M 95 16 Q 68 ${Math.min(streamEndY - 6, 40)} 62 ${streamEndY}`}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="4"
                  strokeLinecap="round"
                  initial={{ pathLength: 0, opacity: 0.2 }}
                  animate={{ pathLength: 1, opacity: 0.92 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
                  style={{ filter: 'drop-shadow(0 0 6px rgba(56,189,248,0.65))' }}
                />
                <motion.path
                  d={`M 95 16 Q 68 ${Math.min(streamEndY - 6, 40)} 62 ${streamEndY}`}
                  fill="none"
                  stroke="#E0F2FE"
                  strokeWidth="1.3"
                  strokeLinecap="round"
                  strokeDasharray="6 6"
                  initial={{ strokeDashoffset: 24, opacity: 0.8 }}
                  animate={{ strokeDashoffset: 0, opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.55, repeat: Infinity, ease: 'linear' }}
                />

                {/* Expanding Impact Surface Ripple */}
                <motion.ellipse
                  cx={62}
                  cy={streamEndY}
                  fill="none"
                  stroke="#A5F3FC"
                  strokeWidth="1.4"
                  initial={{ rx: 3, ry: 1.5, opacity: 0.95 }}
                  animate={{ rx: 26, ry: 5.5, opacity: 0 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                />

                {/* Upward Arcing Splash Droplets */}
                {SPLASH_DROPLETS.map((d, idx) => (
                  <motion.circle
                    key={`splash-${impactKey}-${idx}`}
                    cx={62}
                    cy={streamEndY}
                    r={d.r}
                    fill="#BAE6FD"
                    initial={{ x: 0, y: 0, opacity: 0.95, scale: 1 }}
                    animate={{ x: d.dx, y: d.dy, opacity: 0, scale: 0.3 }}
                    transition={{
                      duration: 0.48,
                      delay: d.delay,
                      ease: [0.2, 0.8, 0.2, 1],
                    }}
                  />
                ))}
              </g>
            )}
          </AnimatePresence>

          {/* Animated Obsidian & Aqua Hairline Pouring Carafe pivoting right at its spout */}
          <AnimatePresence>
            {pouring && (
              <motion.g
                key="pouring-carafe"
                style={{ transformOrigin: '95px 16px', transformBox: 'view-box' }}
                initial={{ opacity: 0, x: 18, y: -4, rotate: 22, scale: 0.92 }}
                animate={{ opacity: 1, x: 0, y: 0, rotate: -34, scale: 1 }}
                exit={{ opacity: 0, x: 16, y: -4, rotate: 10, scale: 0.9 }}
                transition={{ type: 'spring', stiffness: 250, damping: 21 }}
              >
                {/* Carafe Aqua Water Reserve inside angled upper carafe */}
                <path
                  d="M 98 15 L 130 3 L 137 16 Q 138 22 131 23 L 105 22 Q 99 20 98 15 Z"
                  fill="rgba(56, 189, 248, 0.42)"
                />
                {/* Obsidian & Hairline Carafe Body extending right-upward from spout (95,16) */}
                <path
                  d="M 94 16 L 105 10 L 114 -12 L 137 -4 L 133 8 L 141 18 Q 142 25 133 25 L 105 23 Q 97 22 94 16 Z"
                  fill="rgba(14, 17, 16, 0.92)"
                  stroke="rgba(255, 255, 255, 0.72)"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                {/* Minimal Carafe Handle */}
                <path
                  d="M 136 2 Q 148 5 147 16 Q 146 23 137 22"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.48)"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                {/* Aqua Spout Lip */}
                <path
                  d="M 94 16 L 105 10"
                  stroke="#38BDF8"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </motion.g>
            )}
          </AnimatePresence>

          {/* Outer Front Glass Outline */}
          <path
            d="M26 34 L98 34 L87 134 Q86 139 79 139 L45 139 Q38 139 37 134 Z"
            fill="none"
            stroke={pct >= 100 ? 'rgba(34, 197, 94, 0.65)' : 'rgba(255,255,255,0.36)'}
            strokeWidth="1.65"
            style={{ transition: 'stroke 300ms ease' }}
          />
          <ellipse cx="62" cy="34" rx="36" ry="5" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="1.1" />
        </svg>
      </div>

      {/* Centered Mechanical Percentage Display over Glass Waist */}
      <div className="pointer-events-none absolute top-[62%] -translate-y-1/2 left-[40%] -translate-x-1/2 flex items-baseline text-white font-bold text-sm drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
        <RollingNumber value={pct} />
        <span className="font-mono text-[11px] ml-0.5">%</span>
      </div>
    </div>
  );
};
