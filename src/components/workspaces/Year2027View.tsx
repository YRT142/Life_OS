import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, Check, ChevronDown, ChevronRight, Plus, Trash2, X, Zap } from 'lucide-react';
import { LIFE_WHEEL_PILLARS } from '../../types/lifeos';
import { useLifeOS } from '../../store/LifeOSContext';
import { RollingNumber } from '../RollingNumber';
import { soundEffects } from '../../utils/soundEffects';
import { cn } from '../../lib/utils';

const PIXEL_CLASSES = [
  'bg-white/[0.05] border border-white/[0.05]',
  'bg-blue-900/70',
  'bg-blue-700/80',
  'bg-blue-500',
  'bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.5)]',
];

export const Year2027View: React.FC = () => {
  const { state, dispatch, openArchitectTab } = useLifeOS();
  const prefersReducedMotion = useReducedMotion();
  const [newQuarterText, setNewQuarterText] = useState<Record<string, string>>({});
  const [newActionText, setNewActionText] = useState<Record<string, string>>({});
  const [expandedItem, setExpandedItem] = useState<string | null>(null);
  const [hoveredPixelIdx, setHoveredPixelIdx] = useState<number | null>(null);

  const values = LIFE_WHEEL_PILLARS.map((p) => state.year2027.wheel[p]);
  const avg = (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1);

  const lowest = useMemo(() => {
    let key = LIFE_WHEEL_PILLARS[0];
    let val = state.year2027.wheel[key];
    for (const p of LIFE_WHEEL_PILLARS) {
      if (state.year2027.wheel[p] < val) {
        val = state.year2027.wheel[p];
        key = p;
      }
    }
    return { key, val };
  }, [state.year2027.wheel]);

  // Radar SVG geometry
  const cx = 160;
  const cy = 160;
  const maxR = 110;
  const n = LIFE_WHEEL_PILLARS.length;
  const getPt = (idx: number, radius: number) => {
    const angle = (Math.PI * 2 * idx) / n - Math.PI / 2;
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius] as const;
  };

  const dataPts = values.map((v, i) => getPt(i, (v / 10) * maxR));
  const polyPoints = dataPts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  const start2026 = new Date('2026-01-01T00:00:00');
  const activePixelDays = state.year2027.pixels.filter((v) => v > 0).length;

  return (
    <section className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 7-Axis Life Wheel Sliders + Radar Chart */}
        <div className="bento-card p-6 lg:col-span-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h1 className="text-lg font-bold text-white">2027 Life Wheel</h1>
              <p className="text-xs text-muted">Rate each pillar from 1–10 to visualize balance</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={openArchitectTab}
                className="midnight-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>Architect Your Year</span>
              </button>
              <span className="text-xs text-muted">Overall Avg:</span>
              <span className="px-2.5 py-1 rounded-lg bg-[#22C55E]/15 border border-[#22C55E]/30 font-mono text-sm font-bold text-[#22C55E] tabular-nums inline-flex items-center gap-1">
                <RollingNumber value={avg} />
                <span>/ 10</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="space-y-3.5">
              {LIFE_WHEEL_PILLARS.map((pillar) => {
                const val = state.year2027.wheel[pillar];
                const isLowest = pillar === lowest.key;
                return (
                  <div key={pillar}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className={cn('font-medium', isLowest ? 'text-amber-300' : 'text-white')}>
                        {pillar}
                      </span>
                      <span
                        className={cn(
                          'font-mono font-bold tabular-nums',
                          isLowest ? 'text-amber-400' : 'text-blue-400'
                        )}
                      >
                        {val}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={10}
                      value={val}
                      aria-label={`${pillar} score`}
                      onChange={(e) => {
                        soundEffects.playMechanicalTick();
                        dispatch({
                          type: 'UPDATE_WHEEL',
                          pillar,
                          value: Number(e.target.value),
                        });
                      }}
                      className="life-slider w-full"
                    />
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-center">
              <svg
                viewBox="0 0 320 320"
                className="w-full max-w-[300px] h-auto overflow-visible"
                role="img"
                aria-label="2027 Life Wheel Radar Chart"
              >
                <defs>
                  <radialGradient id="napRadarFill" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.16" />
                  </radialGradient>
                </defs>
                {[0.25, 0.5, 0.75, 1].map((r) => (
                  <polygon
                    key={r}
                    points={LIFE_WHEEL_PILLARS.map((_, i) => {
                      const [x, y] = getPt(i, maxR * r);
                      return `${x.toFixed(1)},${y.toFixed(1)}`;
                    }).join(' ')}
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="1"
                  />
                ))}
                {LIFE_WHEEL_PILLARS.map((label, i) => {
                  const [x2, y2] = getPt(i, maxR);
                  const [lx, ly] = getPt(i, maxR + 24);
                  return (
                    <g key={label}>
                      <line
                        x1={cx}
                        y1={cy}
                        x2={x2}
                        y2={y2}
                        stroke="rgba(255,255,255,0.08)"
                        strokeWidth="1"
                      />
                      <text
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={label === lowest.key ? '#FCD34D' : '#94A3B8'}
                        fontSize="11"
                        fontWeight="600"
                      >
                        {label}
                      </text>
                    </g>
                  );
                })}
                <motion.polygon
                  animate={{ points: polyPoints }}
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.01 }
                      : { type: 'spring', stiffness: 220, damping: 24 }
                  }
                  fill="url(#napRadarFill)"
                  stroke="#60A5FA"
                  strokeWidth="2.2"
                  style={{ filter: 'drop-shadow(0 0 12px rgba(59,130,246,0.35))' }}
                />
                {dataPts.map(([x, y], i) => (
                  <motion.circle
                    key={i}
                    animate={{ cx: x, cy: y }}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.01 }
                        : { type: 'spring', stiffness: 240, damping: 24 }
                    }
                    r="4.2"
                    fill={LIFE_WHEEL_PILLARS[i] === lowest.key ? '#FBBF24' : '#60A5FA'}
                    stroke="var(--color-paper)"
                    strokeWidth="1.5"
                  />
                ))}
              </svg>
            </div>
          </div>

          {/* Lowest Pillar Callout */}
          <div className="mt-6 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-amber-200">
                Lowest right now: {lowest.key} ({lowest.val}/10). Start there.
              </div>
              <input
                type="text"
                value={state.year2027.lowestAction}
                placeholder="Write one concrete action to improve this pillar..."
                onChange={(e) => dispatch({ type: 'UPDATE_LOWEST_ACTION', text: e.target.value })}
                className="mt-1.5 w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3 py-1.5 text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/50"
              />
            </div>
          </div>
        </div>

        {/* Yearly Theme & Goal Cascade */}
        <div className="bento-card p-6 lg:col-span-4 flex flex-col">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-muted">
              2027 Theme Word
            </span>
            <input
              type="text"
              value={state.year2027.theme}
              onChange={(e) => dispatch({ type: 'UPDATE_THEME', theme: e.target.value })}
              className="w-full bg-transparent text-3xl font-extrabold tracking-widest uppercase text-blue-400 focus:outline-none border-b border-white/[0.08] focus:border-blue-400 pb-2 mt-1"
            />
            <input
              type="text"
              value={state.year2027.northStar}
              placeholder="Annual North Star statement..."
              onChange={(e) => dispatch({ type: 'UPDATE_NORTH_STAR', northStar: e.target.value })}
              className="w-full bg-transparent text-xs text-muted mt-2 focus:outline-none focus:text-white"
            />
          </div>

          <div className="mt-4 pt-3 border-t border-white/[0.06] flex-1 space-y-3 overflow-y-auto max-h-[370px] pr-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
              Goal Cascade (Q1 → Q4)
            </div>
            {state.year2027.quarters.map((qObj) => {
              const total = qObj.items.length;
              const done = qObj.items.filter((i) => i.done).length;
              const pct = total > 0 ? Math.round((done / total) * 100) : 0;
              return (
                <div
                  key={qObj.id}
                  className="p-3 rounded-[4px] bg-canvas border border-[var(--color-rule)] space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-[var(--color-accent)]">
                      {qObj.q} Milestones
                    </span>
                    <span className="text-[10px] font-mono text-muted tabular-nums">
                      {done}/{total} · {pct}%
                    </span>
                  </div>
                  <div className="w-full h-1 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full bg-accent transition-opacity"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="space-y-1.5">
                    {qObj.items.map((item) => {
                      const isExp = expandedItem === item.id;
                      const actions = item.actions ?? [];
                      return (
                        <div key={item.id} className="space-y-1">
                          <div className="flex items-center gap-1.5 text-xs group">
                            <button
                              type="button"
                              onClick={() =>
                                dispatch({
                                  type: 'TOGGLE_QUARTER_ITEM',
                                  quarterId: qObj.id,
                                  itemId: item.id,
                                })
                              }
                              className={cn(
                                'w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0',
                                item.done
                                  ? 'bg-blue-500 border-blue-500 text-white'
                                  : 'border-white/25'
                              )}
                            >
                              {item.done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpandedItem(isExp ? null : item.id)}
                              className="flex-1 flex items-center gap-1 text-left min-w-0"
                            >
                              {isExp ? (
                                <ChevronDown className="w-3 h-3 text-muted shrink-0" />
                              ) : (
                                <ChevronRight className="w-3 h-3 text-muted shrink-0" />
                              )}
                              <span
                                className={cn(
                                  'truncate',
                                  item.done ? 'task-done' : 'text-slate-200'
                                )}
                              >
                                {item.text}
                              </span>
                            </button>
                            {actions.length > 0 && (
                              <span className="text-[9px] font-mono text-muted">
                                {actions.filter((a) => a.done).length}/{actions.length}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                dispatch({
                                  type: 'DELETE_QUARTER_ITEM',
                                  quarterId: qObj.id,
                                  itemId: item.id,
                                })
                              }
                              className="opacity-0 group-hover:opacity-100 text-rose-400"
                              aria-label="Delete milestone"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>

                          {/* Sub-actions cascade */}
                          {isExp && (
                            <div className="pl-5 space-y-1 pt-0.5">
                              {actions.map((a) => (
                                <div key={a.id} className="flex items-center gap-1.5 text-[11px]">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      dispatch({
                                        type: 'TOGGLE_CASCADE_ACTION',
                                        quarterId: qObj.id,
                                        itemId: item.id,
                                        actionId: a.id,
                                      })
                                    }
                                    className={cn(
                                      'w-3 h-3 rounded border flex items-center justify-center shrink-0',
                                      a.done ? 'bg-emerald-500 border-emerald-500 text-black' : 'border-white/25'
                                    )}
                                  >
                                    {a.done && <Check className="w-2 h-2 stroke-[3]" />}
                                  </button>
                                  <span className={cn('flex-1 truncate', a.done ? 'task-done' : 'text-slate-300')}>
                                    {a.text}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      dispatch({
                                        type: 'DELETE_CASCADE_ACTION',
                                        quarterId: qObj.id,
                                        itemId: item.id,
                                        actionId: a.id,
                                      })
                                    }
                                    className="text-muted hover:text-rose-400"
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </div>
                              ))}
                              <form
                                onSubmit={(e) => {
                                  e.preventDefault();
                                  const txt = (newActionText[item.id] ?? '').trim();
                                  if (!txt) return;
                                  dispatch({
                                    type: 'ADD_CASCADE_ACTION',
                                    quarterId: qObj.id,
                                    itemId: item.id,
                                    text: txt,
                                  });
                                  setNewActionText((p) => ({ ...p, [item.id]: '' }));
                                }}
                                className="flex gap-1 pt-0.5"
                              >
                                <input
                                  type="text"
                                  value={newActionText[item.id] ?? ''}
                                  onChange={(e) =>
                                    setNewActionText((p) => ({ ...p, [item.id]: e.target.value }))
                                  }
                                  placeholder="+ action step..."
                                  className="flex-1 bg-canvas border border-[var(--color-rule)] rounded-[2px] px-2 py-0.5 text-[10px] text-white focus:outline-none focus:border-[var(--color-focus)]"
                                />
                              </form>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const txt = (newQuarterText[qObj.id] ?? '').trim();
                      if (!txt) return;
                      dispatch({ type: 'ADD_QUARTER_ITEM', quarterId: qObj.id, text: txt });
                      setNewQuarterText((p) => ({ ...p, [qObj.id]: '' }));
                    }}
                    className="flex gap-1.5 pt-1"
                  >
                    <input
                      type="text"
                      value={newQuarterText[qObj.id] ?? ''}
                      onChange={(e) =>
                        setNewQuarterText((p) => ({ ...p, [qObj.id]: e.target.value }))
                      }
                      placeholder={`Add ${qObj.q} milestone...`}
                      className="flex-1 bg-canvas border border-[var(--color-rule)] rounded-[4px] px-2 py-1 text-base sm:text-[11px] text-white placeholder-slate-600 focus:outline-none focus:border-[var(--color-focus)]"
                    />
                    <button
                      type="submit"
                      aria-label={`Add ${qObj.q} milestone`}
                      className="px-2 rounded-lg bg-white/[0.06] hover:bg-[#22C55E] hover:text-[#05120A] text-white transition-colors"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </form>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Year in Pixels (365-Day Heatmap) */}
      <div className="bento-card p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-bold text-white">Year in Pixels (365 Days)</h2>
            <p className="text-xs text-muted">
              Click any cell to cycle intensity (0–4) · <RollingNumber value={activePixelDays} /> active days logged
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted">
            {hoveredPixelIdx !== null && (
              <span className="px-2 py-0.5 rounded bg-[#0A0C0B] border border-[#22C55E]/35 font-mono text-[#22C55E]">
                {new Date(start2026.getTime() + hoveredPixelIdx * 86400000).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                })}{' '}
                · Level {state.year2027.pixels[hoveredPixelIdx] ?? 0}/4
              </span>
            )}
            <div className="flex items-center gap-1.5">
              <span>Less</span>
              {PIXEL_CLASSES.map((cls, i) => (
                <span key={i} className={cn('w-3 h-3 rounded-[3px]', cls)} />
              ))}
              <span>More</span>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto pb-2" onMouseLeave={() => setHoveredPixelIdx(null)}>
          <div className="grid grid-flow-col grid-rows-7 gap-1 w-max py-1">
            {state.year2027.pixels.map((lvl, idx) => {
              const d = new Date(start2026.getTime() + idx * 86400000);
              const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
              let dockScale = 1;
              if (hoveredPixelIdx !== null && !prefersReducedMotion) {
                const hc = Math.floor(hoveredPixelIdx / 7);
                const hr = hoveredPixelIdx % 7;
                const cc = Math.floor(idx / 7);
                const cr = idx % 7;
                const dist = Math.abs(hc - cc) + Math.abs(hr - cr);
                if (dist === 0) dockScale = 1.42;
                else if (dist === 1) dockScale = 1.22;
                else if (dist === 2) dockScale = 1.09;
              }
              return (
                <button
                  key={idx}
                  type="button"
                  onMouseEnter={() => setHoveredPixelIdx(idx)}
                  onFocus={() => setHoveredPixelIdx(idx)}
                  onClick={() => {
                    soundEffects.playSoftClick();
                    dispatch({ type: 'CYCLE_PIXEL', index: idx });
                  }}
                  title={`${dateStr} · Level ${lvl}/4`}
                  aria-label={`${dateStr}, intensity level ${lvl} of 4`}
                  style={{
                    transform: dockScale > 1 ? `scale(${dockScale})` : undefined,
                    zIndex: dockScale > 1.2 ? 10 : undefined,
                  }}
                  className={cn(
                    'w-3 h-3 rounded-[3px] transition-transform duration-150',
                    PIXEL_CLASSES[lvl] ?? PIXEL_CLASSES[0]
                  )}
                />
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
