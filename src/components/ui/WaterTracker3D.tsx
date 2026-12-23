import React, { useEffect, useState } from 'react';
import { Droplets, Flame, History, Minus, Plus, RotateCcw, Undo2 } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { formatTimeShort } from '../../lib/utils';

const BURST_PARTICLES = [
  { tx: '-34px', ty: '-40px', color: '#38BDF8' },
  { tx: '34px', ty: '-42px', color: '#22D3EE' },
  { tx: '-46px', ty: '-12px', color: '#60A5FA' },
  { tx: '48px', ty: '-14px', color: '#34D399' },
  { tx: '-18px', ty: '-54px', color: '#A5F3FC' },
  { tx: '18px', ty: '-52px', color: '#38BDF8' },
  { tx: '0px', ty: '-60px', color: '#60A5FA' },
  { tx: '-28px', ty: '12px', color: '#22D3EE' },
  { tx: '28px', ty: '10px', color: '#34D399' },
];

export const WaterTracker3D: React.FC = () => {
  const { state, dispatch, showToast } = useLifeOS();
  const goal = Math.max(1, state.profile.targets.water);
  const mlPerGlass = state.profile.targets.waterMlPerGlass || 250;
  const current = state.today.water;
  const ratio = Math.min(1, current / goal);
  const totalMl = current * mlPerGlass;
  const goalMl = goal * mlPerGlass;

  const [sloshKey, setSloshKey] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [showBurst, setShowBurst] = useState(false);
  const [showHistory, setShowHistory] = useState(false);

  // Trigger celebratory particles when hitting daily goal
  useEffect(() => {
    if (burstKey === 0) return;
    setShowBurst(true);
    const t = window.setTimeout(() => setShowBurst(false), 820);
    return () => window.clearTimeout(t);
  }, [burstKey]);

  const handleAdjust = (delta: number) => {
    const next = Math.max(0, Math.min(goal + 6, current + delta));
    if (next === current) return;
    dispatch({ type: 'UPDATE_WATER', delta });
    setSloshKey((k) => k + 1);
    if (current < goal && next >= goal) {
      navigator.vibrate?.([20, 40, 30]);
      setBurstKey((k) => k + 1);
      showToast('Hydration goal reached! Streak updated.', 'success');
    } else {
      navigator.vibrate?.(15);
    }
  };

  const handleUndo = () => {
    if (state.today.waterHistory.length === 0) return;
    navigator.vibrate?.(15);
    dispatch({ type: 'UNDO_WATER' });
    setSloshKey((k) => k + 1);
  };

  const handleReset = () => {
    if (current === 0 && state.today.waterHistory.length === 0) return;
    dispatch({ type: 'RESET_WATER' });
    setSloshKey((k) => k + 1);
    showToast('Water log reset for today', 'info');
  };

  // Liquid vertical surface Y coordinate inside the 120px tall viewBox
  const bottomY = 122;
  const maxLiquidH = 98;
  const liquidTopY = bottomY - Math.round(ratio * maxLiquidH);

  return (
    <div className="bento-card p-5 flex flex-col justify-between relative overflow-hidden">
      {/* Subtle cyan ambient glow */}
      <div
        className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-3xl transition-opacity duration-500"
        style={{ background: 'rgba(34,211,238,0.16)', opacity: ratio > 0 ? 0.9 : 0.3 }}
      />

      {/* Header */}
      <div className="w-full flex items-center justify-between gap-2 relative z-10">
        <div className="flex items-center gap-2">
          <Droplets className="w-4 h-4 text-cyan-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white">Water</h2>
          {state.today.waterStreak > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-mono text-cyan-300">
              <Flame className="w-2.5 h-2.5 text-amber-400" />
              {state.today.waterStreak}d
            </span>
          )}
        </div>
        <div className="text-right">
          <span className="text-xs font-mono font-bold text-cyan-400 tabular-nums">
            {current} / {goal}
          </span>
        </div>
      </div>

      {/* Signature 3D SVG Glass */}
      <div className="my-2 flex flex-col items-center justify-center relative">
        {showBurst && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
            {BURST_PARTICLES.map((p, i) => (
              <span
                key={`${burstKey}-${i}`}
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
            width="104"
            height="136"
            viewBox="0 0 104 136"
            role="img"
            aria-label={`Water intake ${current} of ${goal} glasses (${Math.round(ratio * 100)}%)`}
            className="drop-shadow-[0_6px_18px_rgba(34,211,238,0.22)]"
          >
            <defs>
              <clipPath id="nap-glass-clip-3d">
                <path d="M16 18 L88 18 L77 118 Q76 123 69 123 L35 123 Q28 123 27 118 Z" />
              </clipPath>
              <linearGradient id="nap-water-body" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.92" />
                <stop offset="55%" stopColor="#0EA5E9" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#0369A1" stopOpacity="0.98" />
              </linearGradient>
              <linearGradient id="nap-water-back" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#67E8F9" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#0284C7" stopOpacity="0.65" />
              </linearGradient>
              <linearGradient id="nap-glass-body" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="rgba(255,255,255,0.12)" />
                <stop offset="22%" stopColor="rgba(255,255,255,0.03)" />
                <stop offset="78%" stopColor="rgba(255,255,255,0.02)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.1)" />
              </linearGradient>
              <linearGradient id="nap-rim-grad" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="rgba(255,255,255,0.45)" />
                <stop offset="50%" stopColor="rgba(186,230,253,0.18)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0.38)" />
              </linearGradient>
            </defs>

            {/* Back Rim Depth */}
            <ellipse
              cx="52"
              cy="18"
              rx="36"
              ry="6"
              fill="rgba(255,255,255,0.03)"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="1.2"
            />

            {/* Glass Shell Back */}
            <path
              d="M16 18 L88 18 L77 118 Q76 123 69 123 L35 123 Q28 123 27 118 Z"
              fill="url(#nap-glass-body)"
            />

            {/* Animated Liquid + Dual Layered Sine Waves + Bubbles */}
            <g clipPath="url(#nap-glass-clip-3d)">
              {ratio > 0 && (
                <g
                  style={{
                    transform: `translateY(${liquidTopY}px)`,
                    transition: 'transform 0.55s cubic-bezier(0.34, 1.4, 0.64, 1)',
                  }}
                >
                  {/* Back Wave */}
                  <path
                    className="wave-layer-2"
                    d="M -120 0 Q -90 -6 -60 0 T 0 0 T 60 0 T 120 0 T 180 0 T 240 0 V 140 H -120 Z"
                    fill="url(#nap-water-back)"
                  />
                  {/* Front Wave */}
                  <path
                    className="wave-layer-1"
                    d="M -120 2 Q -90 8 -60 2 T 0 2 T 60 2 T 120 2 T 180 2 T 240 2 V 140 H -120 Z"
                    fill="url(#nap-water-body)"
                  />
                  {/* Bright meniscus crest */}
                  <path
                    className="wave-layer-1"
                    d="M -120 2 Q -90 8 -60 2 T 0 2 T 60 2 T 120 2 T 180 2 T 240 2"
                    fill="none"
                    stroke="rgba(224,242,254,0.65)"
                    strokeWidth="1.5"
                  />
                </g>
              )}

              {/* Rising Bubbles */}
              {ratio > 0.08 && (
                <>
                  <circle
                    cx="36"
                    cy="118"
                    r="2.2"
                    fill="rgba(224,242,254,0.55)"
                    className="water-bubble"
                    style={{ '--dur': '3.4s', '--delay': '0s' } as React.CSSProperties}
                  />
                  <circle
                    cx="54"
                    cy="120"
                    r="1.7"
                    fill="rgba(224,242,254,0.5)"
                    className="water-bubble"
                    style={{ '--dur': '2.8s', '--delay': '0.9s' } as React.CSSProperties}
                  />
                  <circle
                    cx="68"
                    cy="117"
                    r="2.6"
                    fill="rgba(186,230,253,0.45)"
                    className="water-bubble"
                    style={{ '--dur': '4.1s', '--delay': '1.6s' } as React.CSSProperties}
                  />
                  <circle
                    cx="44"
                    cy="121"
                    r="1.4"
                    fill="rgba(255,255,255,0.6)"
                    className="water-bubble"
                    style={{ '--dur': '3.1s', '--delay': '2.1s' } as React.CSSProperties}
                  />
                </>
              )}
            </g>

            {/* Thick Glass Base Refraction */}
            <ellipse
              cx="52"
              cy="121"
              rx="23"
              ry="3.8"
              fill="rgba(186,230,253,0.12)"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="1"
            />

            {/* Glass Outline */}
            <path
              d="M16 18 L88 18 L77 118 Q76 123 69 123 L35 123 Q28 123 27 118 Z"
              fill="none"
              stroke="url(#nap-rim-grad)"
              strokeWidth="1.8"
            />

            {/* Specular Reflections */}
            <path
              d="M25 28 L31 112"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M31 32 L34 62"
              stroke="rgba(255,255,255,0.16)"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
            <path
              d="M80 28 L74 108"
              stroke="rgba(186,230,253,0.14)"
              strokeWidth="1.8"
              strokeLinecap="round"
            />

            {/* Graduation Tick Marks */}
            {[0.25, 0.5, 0.75, 1].map((t) => {
              const y = bottomY - t * maxLiquidH;
              return (
                <line
                  key={t}
                  x1="68"
                  y1={y}
                  x2="75"
                  y2={y}
                  stroke="rgba(255,255,255,0.2)"
                  strokeWidth="1"
                />
              );
            })}

            {/* Percentage Readout inside Glass */}
            <text
              x="52"
              y="78"
              textAnchor="middle"
              className="font-mono font-bold"
              fontSize="14"
              fill={ratio > 0.48 ? '#ffffff' : '#94A3B8'}
              style={{ textShadow: '0 1px 6px rgba(0,0,0,0.55)' }}
            >
              {Math.round(ratio * 100)}%
            </text>
          </svg>
        </div>

        <div className="text-[10px] font-mono text-muted tabular-nums -mt-1">
          {totalMl} / {goalMl} ml
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2 w-full relative z-10">
        <button
          type="button"
          onClick={() => handleAdjust(-1)}
          aria-label="Remove one glass of water"
          className="min-w-[44px] min-h-[44px] px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-white flex items-center justify-center transition-colors"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleAdjust(1)}
          aria-label="Add one glass of water"
          className="min-h-[44px] flex-1 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 font-mono text-xs sm:text-sm font-bold flex items-center justify-center gap-1 transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>+{mlPerGlass}ml</span>
        </button>
        <button
          type="button"
          onClick={handleUndo}
          disabled={state.today.waterHistory.length === 0}
          title="Undo last log"
          aria-label="Undo last water log"
          className="min-w-[44px] min-h-[44px] p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-muted hover:text-white disabled:opacity-35 flex items-center justify-center transition-colors"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          title="Toggle hydration history"
          aria-label="Toggle hydration history"
          className={`min-w-[44px] min-h-[44px] p-2 rounded-xl border flex items-center justify-center transition-colors ${
            showHistory
              ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-300'
              : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.08] text-muted hover:text-white'
          }`}
        >
          <History className="w-4 h-4" />
        </button>
      </div>

      {/* Collapsible Timestamped Log */}
      {showHistory && (
        <div className="mt-3 pt-2.5 border-t border-white/[0.07] space-y-1.5 relative z-10">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-muted">
              Intake Log
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="text-[10px] font-mono text-rose-400 hover:text-rose-300 inline-flex items-center gap-1"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Reset
            </button>
          </div>
          {state.today.waterHistory.length === 0 ? (
            <div className="text-[11px] text-muted italic py-1">No drinks logged yet today.</div>
          ) : (
            <div className="max-h-24 overflow-y-auto space-y-1 pr-1">
              {state.today.waterHistory.slice(0, 8).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between text-[10px] font-mono px-2 py-1 rounded-lg bg-[#090C12]/60 border border-white/[0.05]"
                >
                  <span className={entry.amount > 0 ? 'text-cyan-300' : 'text-rose-300'}>
                    {entry.amount > 0 ? `+${entry.ml}ml` : `${entry.ml}ml`}
                  </span>
                  <span className="text-muted">{formatTimeShort(entry.timestamp)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
