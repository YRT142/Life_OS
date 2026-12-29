import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  LIFE_WHEEL_PILLARS,
  type LifeWheelPillar,
  type TaskCategory,
} from '../../types/lifeos';
import { useLifeOS } from '../../store/LifeOSContext';
import { RollingNumber } from '../RollingNumber';
import { GrowthTreeArtwork } from '../GrowthTreeArtwork';
import { soundEffects } from '../../utils/soundEffects';
import { getLocalDateKey } from '../../utils/dailyRollover';
import { computeGoalProgress, computePillarMomentum } from '../../utils/progressionEngine';
import type { XpBreakdown } from '../../utils/xpSystem';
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
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalPillar, setNewGoalPillar] = useState<LifeWheelPillar>('Growth');
  const [newGoalMetric, setNewGoalMetric] = useState('');
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillCat, setNewSkillCat] = useState<TaskCategory>('deep');
  const [newSkillGoalId, setNewSkillGoalId] = useState('');
  const [evolutionDay, setEvolutionDay] = useState(1);

  const todayKey = getLocalDateKey();
  const pillarMomentum = useMemo(() => computePillarMomentum(state, todayKey), [state, todayKey]);
  const pixelAutoLevels = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [dateKey, log] of Object.entries(state.dailyLogs ?? {})) {
      let score = 0;
      if ((log.taskCompletionPct ?? 0) >= 60) score += 2;
      else if ((log.tasksCompleted ?? 0) > 0) score += 1;
      if ((log.habitCompletionPct ?? 0) >= 70) score += 1;
      if (log.waterGoalMet || (log.focusMinutes ?? 0) >= 25) score += 1;
      map[dateKey] = Math.min(4, score);
    }
    return map;
  }, [state.dailyLogs]);

  const values = LIFE_WHEEL_PILLARS.map((p) => state.year2027.wheel[p]);
  const avg = (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1);

  const evoRatio = Math.max(0, Math.min(1, (evolutionDay - 1) / 364));
  const previewValues = useMemo(
    () =>
      LIFE_WHEEL_PILLARS.map((p) => {
        const base = state.year2027.wheel[p];
        const target = Math.min(10, Math.max(base, base + 3));
        return Number((base + (target - base) * evoRatio).toFixed(1));
      }),
    [state.year2027.wheel, evoRatio]
  );
  const evoStage: XpBreakdown['stage'] =
    evolutionDay >= 270
      ? 'luminous'
      : evolutionDay >= 150
        ? 'canopy'
        : evolutionDay >= 45
          ? 'sapling'
          : 'seed';
  const evoDateLabel = useMemo(() => {
    const dt = new Date(2027, 0, 1 + (evolutionDay - 1));
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }, [evolutionDay]);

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

  const dataPts = previewValues.map((v, i) => getPt(i, (v / 10) * maxR));
  const polyPoints = dataPts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  const start2026 = new Date('2026-01-01T00:00:00');
  const effectivePixels = useMemo(
    () =>
      state.year2027.pixels.map((lvl, idx) => {
        const d = new Date(start2026.getTime() + idx * 86400000);
        const key = getLocalDateKey(d);
        return Math.max(lvl, pixelAutoLevels[key] ?? 0);
      }),
    [state.year2027.pixels, pixelAutoLevels]
  );
  const activePixelDays = effectivePixels.filter((v) => v > 0).length;

  return (
    <section className="space-y-5">
      {/* Interactive Day 1 -> Day 365 Evolution Preview Slider */}
      <div className="bento-card p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-3 flex items-center gap-3">
          <div className="shrink-0">
            <GrowthTreeArtwork stage={evoStage} size={86} />
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#22C55E]">
              Evolution Preview
            </div>
            <div className="text-xl font-bold font-mono text-white tabular-nums">
              Day {evolutionDay}
            </div>
            <div className="text-xs font-mono text-zinc-400">{evoDateLabel}, 2027</div>
          </div>
        </div>

        <div className="md:col-span-9 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
            <span>Jan 1 (Baseline)</span>
            <span className="text-[#22C55E]">
              Drag to preview compounding across your Life Wheel &amp; Growth Tree
            </span>
            <span>Dec 31 (Peak)</span>
          </div>
          <input
            type="range"
            min={1}
            max={365}
            value={evolutionDay}
            aria-label="2027 Day 1 to Day 365 evolution preview"
            onChange={(e) => setEvolutionDay(Number(e.target.value))}
            className="life-slider w-full"
          />
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {[
              { day: 1, label: 'Day 1 · Seed' },
              { day: 45, label: 'Day 45 · Sapling' },
              { day: 150, label: 'Day 150 · Canopy' },
              { day: 270, label: 'Day 270 · Luminous' },
              { day: 365, label: 'Day 365 · Mastery' },
            ].map((m) => {
              const reached = evolutionDay >= m.day;
              return (
                <button
                  key={m.day}
                  type="button"
                  onClick={() => setEvolutionDay(m.day)}
                  className={cn(
                    'px-2.5 py-1 rounded-full text-[10px] font-mono border transition-colors cursor-pointer',
                    reached
                      ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
                      : 'bg-[#0A0C0B] border-white/[0.08] text-zinc-500 hover:text-zinc-300'
                  )}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* 7-Axis Life Wheel Sliders + Radar Chart */}
        <div className="bento-card p-6 lg:col-span-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
            <div>
              <h1 className="editorial-serif text-3xl sm:text-4xl text-white">2027 Life Wheel</h1>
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
                        {pillarMomentum[pillar] > 0 && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#22C55E]/15 text-[#22C55E] font-mono text-[10px]">
                            +{pillarMomentum[pillar]}% 7d
                          </span>
                        )}
                      </span>
                      <span
                        className={cn(
                          'font-mono font-bold tabular-nums',
                          isLowest ? 'text-amber-400' : 'text-[#22C55E]'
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
                    <stop offset="0%" stopColor="var(--accent-primary)" stopOpacity="0.42" />
                    <stop offset="100%" stopColor="var(--accent-secondary)" stopOpacity="0.14" />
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
                    stroke="var(--border-subtle)"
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
                        stroke="var(--border-subtle)"
                        strokeWidth="1"
                      />
                      <text
                        x={lx}
                        y={ly}
                        textAnchor="middle"
                        dominantBaseline="middle"
                        fill={label === lowest.key ? '#F59E0B' : 'var(--text-muted)'}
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
                  stroke="var(--accent-primary)"
                  strokeWidth="2.2"
                  style={{ filter: 'drop-shadow(0 0 12px var(--accent-glow))' }}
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
                    fill={LIFE_WHEEL_PILLARS[i] === lowest.key ? '#F59E0B' : 'var(--accent-primary)'}
                    stroke="var(--bg-base)"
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

      {/* Closed-Loop Yearly Goals + Skill Tree & Habit Behavior */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Yearly Goals with Automatic Linked Progress */}
        <div className="bento-card p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-[#22C55E]" />
              <div>
                <h2 className="text-sm font-bold text-white">2027 Goals &amp; Live Velocity</h2>
                <p className="text-[11px] text-zinc-400">
                  Progress automatically recalculates from linked tasks, habits, and milestones
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-[#22C55E]">
              {(state.year2027.goals ?? []).length} active
            </span>
          </div>

          <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
            {(state.year2027.goals ?? []).length === 0 ? (
              <div className="py-6 text-center text-xs text-zinc-500">
                Add a 2027 goal below, then link daily tasks and habits to watch progress build live.
              </div>
            ) : (
              (state.year2027.goals ?? []).map((goal) => {
                const prog = computeGoalProgress(goal, state);
                return (
                  <div
                    key={goal.id}
                    className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.07] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-zinc-300">
                            {goal.pillar}
                          </span>
                          <span className="text-xs font-semibold text-white truncate">
                            {goal.title}
                          </span>
                        </div>
                        {goal.targetMetric && (
                          <div className="text-[11px] text-zinc-400 mt-0.5">{goal.targetMetric}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-mono font-bold text-[#22C55E] tabular-nums">
                          {prog.pct}%
                        </span>
                        <button
                          type="button"
                          onClick={() => dispatch({ type: 'DELETE_GOAL', id: goal.id })}
                          aria-label={`Delete goal ${goal.title}`}
                          className="text-zinc-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#22C55E] transition-[width] duration-300"
                        style={{ width: `${prog.pct}%` }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-zinc-400">
                      <span>
                        {prog.linkedTasksDone}/{prog.linkedTasksTotal} linked tasks
                      </span>
                      <span>
                        {prog.linkedHabitsCount} habits ({prog.avgHabitStrength}% strength)
                      </span>
                      {prog.linkedMilestonesTotal > 0 && (
                        <span>
                          {prog.linkedMilestonesDone}/{prog.linkedMilestonesTotal} milestones
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newGoalTitle.trim()) return;
              dispatch({
                type: 'ADD_GOAL',
                title: newGoalTitle.trim(),
                pillar: newGoalPillar,
                targetMetric: newGoalMetric.trim() || undefined,
              });
              setNewGoalTitle('');
              setNewGoalMetric('');
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-white/[0.06]"
          >
            <input
              type="text"
              value={newGoalTitle}
              onChange={(e) => setNewGoalTitle(e.target.value)}
              placeholder="+ New 2027 goal..."
              className="sm:col-span-5 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3 py-1.5 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
            />
            <select
              value={newGoalPillar}
              onChange={(e) => setNewGoalPillar(e.target.value as LifeWheelPillar)}
              aria-label="Goal pillar"
              className="sm:col-span-3 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-2 py-1.5 text-base sm:text-xs text-white"
            >
              {LIFE_WHEEL_PILLARS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newGoalMetric}
              onChange={(e) => setNewGoalMetric(e.target.value)}
              placeholder="Target metric"
              className="sm:col-span-2 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-2.5 py-1.5 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
            />
            <button type="submit" className="sm:col-span-2 app-btn-secondary py-1.5 text-xs">
              Add Goal
            </button>
          </form>
        </div>

        {/* Skill Tree & Habit Behavior Strength */}
        <div className="bento-card p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#22C55E]" />
              <div>
                <h2 className="text-sm font-bold text-white">Skill Tree &amp; Habit Behavior</h2>
                <p className="text-[11px] text-zinc-400">
                  Idempotent XP &amp; levels driven by real completed tasks, habits, and focus sessions
                </p>
              </div>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              {(state.skills ?? []).length} skills
            </span>
          </div>

          <div className="space-y-2 max-h-[160px] overflow-y-auto pr-1">
            {(state.skills ?? []).map((sk) => {
              const xpPct = Math.min(
                100,
                Math.round(((sk.xpInLevel ?? 0) / Math.max(1, sk.targetXpForNextLevel || 100)) * 100)
              );
              const linkedGoal = sk.linkedGoalId
                ? (state.year2027.goals ?? []).find((g) => g.id === sk.linkedGoalId)
                : undefined;
              return (
                <div
                  key={sk.id}
                  className="p-2.5 rounded-xl bg-[#0A0C0B] border border-white/[0.06] space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="px-1.5 py-0.5 rounded bg-[#22C55E]/15 border border-[#22C55E]/35 text-[#22C55E] font-mono text-[10px] font-bold shrink-0">
                        Lv {sk.level}
                      </span>
                      <span className="font-medium text-white truncate">{sk.name}</span>
                      <span className="text-[10px] font-mono text-zinc-500">
                        {CATEGORY_LABELS[sk.category]}
                      </span>
                      {linkedGoal && (
                        <span className="text-[10px] font-mono text-zinc-400 truncate max-w-[110px]">
                          → {linkedGoal.title}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono text-[10px] text-zinc-300 tabular-nums">
                      <span>
                        {sk.xpInLevel ?? 0}/{sk.targetXpForNextLevel} XP ({sk.xp} total)
                      </span>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'DELETE_SKILL', id: sk.id })}
                        aria-label={`Delete skill ${sk.name}`}
                        className="text-zinc-500 hover:text-rose-400"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#22C55E] transition-[width] duration-300"
                      style={{ width: `${xpPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newSkillName.trim()) return;
              dispatch({
                type: 'ADD_SKILL',
                name: newSkillName.trim(),
                category: newSkillCat,
                linkedGoalId: newSkillGoalId || undefined,
              });
              setNewSkillName('');
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1"
          >
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="+ Add skill..."
              className="sm:col-span-5 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3 py-1.5 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
            />
            <select
              value={newSkillCat}
              onChange={(e) => setNewSkillCat(e.target.value as TaskCategory)}
              aria-label="Skill category"
              className="sm:col-span-3 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-2 py-1.5 text-base sm:text-xs text-white"
            >
              <option value="deep">Deep Work</option>
              <option value="health">Health</option>
              <option value="personal">Personal</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={newSkillGoalId}
              onChange={(e) => setNewSkillGoalId(e.target.value)}
              aria-label="Link skill to goal"
              className="sm:col-span-2 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-2 py-1.5 text-base sm:text-xs text-white"
            >
              <option value="">No Goal</option>
              {(state.year2027.goals ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.title}
                </option>
              ))}
            </select>
            <button type="submit" className="sm:col-span-2 app-btn-secondary py-1.5 text-xs">
              Add Skill
            </button>
          </form>

          {state.today.habits.length > 0 && (
            <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-zinc-400">
                <Sparkles className="w-3 h-3 text-[#22C55E]" />
                <span>21-Day Habit Behavior Strength</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-28 overflow-y-auto pr-1">
                {state.today.habits.map((h) => {
                  const strength = Math.round(h.behaviorStrength ?? 0);
                  return (
                    <div
                      key={h.id}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0A0C0B] border border-white/[0.06] flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="text-zinc-200 truncate">{h.name}</span>
                      <span className="font-mono text-[#22C55E] shrink-0 tabular-nums">
                        {strength}% · {h.currentStreak ?? 0}d
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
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
                · Level {effectivePixels[hoveredPixelIdx] ?? 0}/4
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
            {effectivePixels.map((lvl, idx) => {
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
