import React, { useMemo, useState } from 'react';
import {
  Dumbbell,
  HeartPulse,
  Moon,
  Plus,
  Trash2,
  Upload,
  Utensils,
} from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { WaterTracker3D } from '../ui/WaterTracker3D';
import { SleepArcDial } from '../ui/SleepArcDial';
import { Modal } from '../ui/Modal';
import { createId, formatTimeShort } from '../../lib/utils';
import { getLocalDateKey, getWeekdayIndex, shiftDateKey } from '../../utils/dailyRollover';
import { downscaleImageFileToDataUrl } from '../../utils/xpSystem';
import { soundEffects } from '../../utils/soundEffects';
import type { MealLogEntry, MealSlot, WorkoutType } from '../../types/lifeos';
import { cn } from '../../lib/utils';

const WORKOUT_TYPES: WorkoutType[] = ['Gym', 'Walk', 'Run', 'Stretch'];
const WORKOUT_COLORS: Record<WorkoutType, string> = {
  Gym: '#22C55E',
  Walk: '#38BDF8',
  Run: '#F59E0B',
  Stretch: '#A855F7',
};
const MEAL_SLOTS: MealSlot[] = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const ENERGY_TAGS: MealLogEntry['energyTag'][] = ['High Energy', 'Balanced', 'Light', 'Heavy'];

export const HealthView: React.FC = () => {
  const { state, dispatch, showToast, triggerXpPopup } = useLifeOS();
  const health = state.health ?? { workouts: [], weeklyTargetMin: 180, meals: [] };
  const todayKey = getLocalDateKey();
  const todayIdx = getWeekdayIndex(todayKey);
  const currentSleepHrs = state.today.sleep.days[todayIdx] ?? state.profile.targets.sleep ?? 7.5;

  const [workoutModalOpen, setWorkoutModalOpen] = useState(false);
  const [wType, setWType] = useState<WorkoutType>('Gym');
  const [wMinutes, setWMinutes] = useState('45');
  const [wNote, setWNote] = useState('');

  const [mealModalOpen, setMealModalOpen] = useState(false);
  const [mSlot, setMSlot] = useState<MealSlot>('Lunch');
  const [mTitle, setMTitle] = useState('');
  const [mEnergy, setMEnergy] = useState<MealLogEntry['energyTag']>('Balanced');
  const [mPhoto, setMPhoto] = useState<string | undefined>(undefined);

  const { weekBars, weekTotalMin, byType } = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const dk = shiftDateKey(todayKey, i - 6);
      const mins = health.workouts
        .filter((w) => w.date === dk)
        .reduce((s, w) => s + w.minutes, 0);
      const [y, m, d] = dk.split('-').map(Number);
      const label = new Date(y, (m || 1) - 1, d || 1).toLocaleDateString('en-US', {
        weekday: 'short',
      });
      return { dk, label, mins };
    });
    const total = days.reduce((s, d) => s + d.mins, 0);
    const typeTotals: Record<WorkoutType, number> = { Gym: 0, Walk: 0, Run: 0, Stretch: 0 };
    const weekSet = new Set(days.map((d) => d.dk));
    for (const w of health.workouts) {
      if (weekSet.has(w.date)) typeTotals[w.type] = (typeTotals[w.type] ?? 0) + w.minutes;
    }
    return { weekBars: days, weekTotalMin: total, byType: typeTotals };
  }, [health.workouts, todayKey]);

  const maxBar = Math.max(30, ...weekBars.map((b) => b.mins));

  const handleSleepChange = (nextHrs: number) => {
    if (state.today.sleep.selectedIndex !== todayIdx) {
      dispatch({ type: 'SELECT_SLEEP_DAY', index: todayIdx });
    }
    const delta = Number((nextHrs - currentSleepHrs).toFixed(1));
    if (delta !== 0) {
      dispatch({ type: 'ADJUST_SLEEP', delta });
    }
  };

  const handleAddWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    const minutes = Math.max(5, Number(wMinutes) || 30);
    dispatch({
      type: 'ADD_WORKOUT',
      session: {
        id: createId('wk'),
        type: wType,
        minutes,
        date: todayKey,
        note: wNote.trim() || undefined,
      },
    });
    soundEffects.playHabitStreak();
    triggerXpPopup('+20 XP');
    showToast(`Logged ${minutes}m ${wType} session`, 'success');
    setWNote('');
    setWorkoutModalOpen(false);
  };

  const handleMealPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await downscaleImageFileToDataUrl(file, 480);
      setMPhoto(dataUrl);
    } catch {
      showToast('Could not read image file', 'error');
    }
  };

  const handleAddMeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mTitle.trim()) return;
    dispatch({
      type: 'ADD_MEAL',
      meal: {
        id: createId('meal'),
        slot: mSlot,
        title: mTitle.trim(),
        energyTag: mEnergy,
        photoDataUrl: mPhoto,
        date: todayKey,
        time: formatTimeShort(new Date().toISOString()),
      },
    });
    soundEffects.playTaskComplete();
    triggerXpPopup('+5 XP');
    showToast(`Logged ${mSlot}`, 'success');
    setMTitle('');
    setMPhoto(undefined);
    setMealModalOpen(false);
  };

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="editorial-serif text-3xl sm:text-4xl text-white flex items-center gap-2.5">
            <HeartPulse className="w-6 h-6 text-[#22C55E]" />
            <span>Health OS &amp; Body</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Synced live with Today hydration, sleep arc, movement studio, and meal energy log
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setMealModalOpen(true)}
            className="app-btn-secondary min-h-[40px] px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Utensils className="w-3.5 h-3.5 text-amber-400" />
            <span>Log Meal</span>
          </button>
          <button
            type="button"
            onClick={() => setWorkoutModalOpen(true)}
            className="obsidian-btn-primary min-h-[40px] px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Session</span>
          </button>
        </div>
      </div>

      {/* Row 1: Synced Hydration + Sleep Dial + Weekly Movement Target */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-4">
          <WaterTracker3D />
        </div>

        <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Moon className="w-4 h-4 text-purple-400" />
              Sleep Arc Dial
            </span>
            <span className="text-[11px] font-mono text-zinc-500">
              Goal {state.profile.targets.sleep}h
            </span>
          </div>
          <div className="my-auto py-2">
            <SleepArcDial
              hours={currentSleepHrs}
              targetHours={state.profile.targets.sleep}
              onChange={handleSleepChange}
            />
          </div>
          <p className="text-[11px] text-zinc-400 text-center">
            Drag the glowing handle to sync directly with Today&apos;s sleep log
          </p>
        </div>

        <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Dumbbell className="w-4 h-4 text-[#22C55E]" />
              Movement Studio
            </span>
            <span className="text-xs font-mono font-bold text-[#22C55E] tabular-nums">
              {weekTotalMin} / {health.weeklyTargetMin}m
            </span>
          </div>

          {/* 7-day bar chart */}
          <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
            {weekBars.map((bar) => {
              const hPct = bar.mins > 0 ? Math.max(16, (bar.mins / maxBar) * 100) : 8;
              return (
                <div key={bar.dk} className="flex flex-col items-center gap-1 h-full justify-end">
                  <div
                    className="w-full rounded-t-md transition-[height] duration-300"
                    style={{
                      height: `${hPct}%`,
                      backgroundColor:
                        bar.mins > 0 ? 'var(--color-accent)' : 'rgba(255,255,255,0.07)',
                    }}
                    title={`${bar.label}: ${bar.mins}m`}
                  />
                  <span className="text-[10px] font-mono text-zinc-500">{bar.label.slice(0, 2)}</span>
                </div>
              );
            })}
          </div>

          {/* Category breakdown */}
          <div className="grid grid-cols-2 gap-2">
            {WORKOUT_TYPES.map((t) => (
              <div
                key={t}
                className="px-2.5 py-1.5 rounded-lg bg-[#0A0C0B] border border-white/[0.06] flex items-center justify-between text-[11px] font-mono"
              >
                <span className="flex items-center gap-1.5 text-zinc-300">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: WORKOUT_COLORS[t] }}
                  />
                  {t}
                </span>
                <span className="text-white">{byType[t]}m</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Row 2: Workouts List + Meal & Energy Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="bento-card p-5 lg:col-span-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Recent Movement Sessions
            </h2>
            <span className="text-[11px] font-mono text-zinc-500">{health.workouts.length}</span>
          </div>
          {health.workouts.length === 0 ? (
            <p className="text-xs text-zinc-500 py-8 text-center">
              Log your first Gym, Walk, Run, or Stretch session above.
            </p>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {health.workouts.map((w) => (
                <div
                  key={w.id}
                  className="px-3 py-2.5 rounded-xl bg-[#0A0C0B] border border-white/[0.06] flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-7 rounded-full shrink-0"
                      style={{ backgroundColor: WORKOUT_COLORS[w.type] }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white">
                        {w.type} · <span className="font-mono">{w.minutes}m</span>
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500 truncate">
                        {w.date}
                        {w.note ? ` · ${w.note}` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'DELETE_WORKOUT', id: w.id })}
                    aria-label="Delete workout"
                    className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bento-card p-5 lg:col-span-7">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Meal &amp; Energy Log
            </h2>
            <span className="text-[11px] font-mono text-zinc-500">{health.meals.length} logged</span>
          </div>

          {health.meals.length === 0 ? (
            <p className="text-xs text-zinc-500 py-8 text-center">
              Track Breakfast, Lunch, Dinner, or Snacks with energy tags and optional photos.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[340px] overflow-y-auto pr-1">
              {health.meals.map((meal) => (
                <div
                  key={meal.id}
                  className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.07] space-y-2 relative"
                >
                  {meal.photoDataUrl && (
                    <img
                      src={meal.photoDataUrl}
                      alt={meal.title}
                      className="w-full h-28 object-cover rounded-lg border border-white/10"
                    />
                  )}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-[#22C55E]">
                        {meal.slot} · {meal.time}
                      </span>
                      <h3 className="text-xs font-semibold text-white truncate">{meal.title}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'DELETE_MEAL', id: meal.id })}
                      aria-label={`Delete ${meal.title}`}
                      className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="inline-block px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.08] text-[10px] font-mono text-zinc-300">
                    {meal.energyTag}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Log Session Modal */}
      <Modal
        open={workoutModalOpen}
        onClose={() => setWorkoutModalOpen(false)}
        title="Log Movement Session"
        subtitle="Automatically updates Today's Move ring and adds +20 XP."
      >
        <form onSubmit={handleAddWorkout} className="space-y-3.5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {WORKOUT_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setWType(t)}
                className={cn(
                  'py-2 rounded-xl text-xs font-mono border cursor-pointer',
                  wType === t
                    ? 'bg-[#22C55E]/20 border-[#22C55E]/50 text-[#22C55E]'
                    : 'bg-[#0A0C0B] border-white/[0.1] text-zinc-400'
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <input
            type="number"
            min={5}
            max={300}
            value={wMinutes}
            onChange={(e) => setWMinutes(e.target.value)}
            placeholder="Duration (minutes)"
            className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm font-mono text-white"
          />
          <input
            type="text"
            value={wNote}
            onChange={(e) => setWNote(e.target.value)}
            placeholder="Session note (optional, e.g. Upper Push)"
            className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
          />
          <button type="submit" className="obsidian-btn-primary w-full min-h-[44px] text-sm cursor-pointer">
            Save Session
          </button>
        </form>
      </Modal>

      {/* Log Meal Modal */}
      <Modal
        open={mealModalOpen}
        onClose={() => setMealModalOpen(false)}
        title="Log Meal & Energy"
        subtitle="Notice which meals boost focus vs make you sluggish."
      >
        <form onSubmit={handleAddMeal} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <select
              value={mSlot}
              onChange={(e) => setMSlot(e.target.value as MealSlot)}
              className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
            >
              {MEAL_SLOTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={mEnergy}
              onChange={(e) => setMEnergy(e.target.value as MealLogEntry['energyTag'])}
              className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
            >
              {ENERGY_TAGS.map((tag) => (
                <option key={tag} value={tag}>
                  {tag}
                </option>
              ))}
            </select>
          </div>
          <input
            type="text"
            required
            value={mTitle}
            onChange={(e) => setMTitle(e.target.value)}
            placeholder="e.g. Grilled paneer bowl + greens"
            className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
          />
          <label className="flex items-center justify-center gap-2 p-3 rounded-xl border border-dashed border-white/20 bg-[#0A0C0B] text-xs text-zinc-400 hover:text-white cursor-pointer">
            <Upload className="w-4 h-4 text-[#22C55E]" />
            <span>{mPhoto ? 'Photo attached (click to replace)' : 'Attach meal photo (optional)'}</span>
            <input type="file" accept="image/*" onChange={handleMealPhoto} className="sr-only" />
          </label>
          <button type="submit" className="obsidian-btn-primary w-full min-h-[44px] text-sm cursor-pointer">
            Log Meal
          </button>
        </form>
      </Modal>
    </section>
  );
};
