import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  GripVertical,
  ListTodo,
  Moon,
  PenLine,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  Sunrise,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useLifeOS } from '../../store/LifeOSContext';
import { calculateTripleRings } from '../../lib/analytics';
import { parseBrainDump, parseSinglePlanInput } from '../../lib/nlp';
import { WaterTracker3D } from '../ui/WaterTracker3D';
import { RollingNumber } from '../RollingNumber';
import { TactileCheckbox } from '../ui/TactileCheckbox';
import { SpotlightCard } from '../SpotlightCard';
import { soundEffects } from '../../utils/soundEffects';
import { createId, cn, getTodayKey } from '../../lib/utils';
import { shiftDateKey } from '../../utils/dailyRollover';
import { computeGoalProgress } from '../../utils/progressionEngine';
import type {
  DailyRhythmStage,
  HabitFrequency,
  HabitItem,
  PriorityItem,
  TaskItem,
  TaskRecurrence,
} from '../../types/lifeos';

const MOOD_LABELS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
const ENERGY_LABELS = ['Empty', 'Drained', 'Steady', 'High', 'Full'];
const DAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_FULL = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

interface SortableTop3Props {
  item: PriorityItem;
  index: number;
  total: number;
  onToggle: () => void;
  onEdit: (val: string) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

const SortablePriorityRow: React.FC<SortableTop3Props> = ({
  item,
  index,
  total,
  onToggle,
  onEdit,
  onMoveUp,
  onMoveDown,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 20 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'flex items-center gap-2.5 p-2.5 rounded-xl bg-[#0A0C0B] border border-white/[0.07] hover:border-white/[0.15] transition-[transform,border-color,box-shadow]',
        isDragging && 'border-[#22C55E]/60 scale-[1.03] rotate-[0.8deg] shadow-[0_12px_28px_rgba(34,197,94,0.2)] opacity-95'
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Drag priority ${index + 1}`}
        className="touch-none p-1 text-zinc-500 hover:text-zinc-200 cursor-grab active:cursor-grabbing shrink-0"
      >
        <GripVertical className="w-3.5 h-3.5" />
      </button>

      <TactileCheckbox
        checked={item.done}
        size="md"
        ariaLabel={`Toggle priority ${index + 1}`}
        onToggle={onToggle}
      >
        <span className="text-[10px] font-mono text-zinc-500">{index + 1}</span>
      </TactileCheckbox>

      <input
        type="text"
        value={item.text}
        placeholder={`Priority #${index + 1}...`}
        onChange={(e) => onEdit(e.target.value)}
        className={cn(
          'flex-1 min-w-0 bg-transparent text-xs sm:text-sm focus:outline-none placeholder-zinc-600',
          item.done ? 'task-done' : 'text-white'
        )}
      />

      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          disabled={index === 0}
          onClick={onMoveUp}
          aria-label={`Move priority ${index + 1} up`}
          className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.06] disabled:opacity-25"
        >
          <ArrowUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={onMoveDown}
          aria-label={`Move priority ${index + 1} down`}
          className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.06] disabled:opacity-25"
        >
          <ArrowDown className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const TodayView: React.FC = () => {
  const {
    state,
    dispatch,
    showToast,
    launchFocusForTask,
    openCopilotWithPrompt,
    openArchitectTab,
    setTodayHeaderRingsVisible,
  } = useLifeOS();

  const prefersReducedMotion = useReducedMotion();
  const rhythmStage: DailyRhythmStage = state.today.rhythmStage ?? 'command';
  const heroCardRef = useRef<HTMLDivElement | null>(null);
  const [shutdownSweepKey, setShutdownSweepKey] = useState(0);
  const [showShutdownSweep, setShowShutdownSweep] = useState(false);

  const [brainDump, setBrainDump] = useState('');
  const [planInput, setPlanInput] = useState('');
  const [habitInput, setHabitInput] = useState('');
  const [showHabitOptions, setShowHabitOptions] = useState(false);
  const [habitFreq, setHabitFreq] = useState<HabitFrequency>('daily');
  const [habitGoalId, setHabitGoalId] = useState('');
  const [habitSkillId, setHabitSkillId] = useState('');
  const [habitIdentity, setHabitIdentity] = useState('');
  const [listInput, setListInput] = useState('');
  const [streakInput, setStreakInput] = useState('');
  const [journalInput, setJournalInput] = useState('');

  // Evening Shutdown local draft synced with today log
  const todayKey = getTodayKey();
  const existingShutdown = (state.today.shutdownLogs ?? []).find((l) => l.date === todayKey);
  const [execScore, setExecScore] = useState<number>(existingShutdown?.executionScore ?? 8);
  const [energyWave, setEnergyWave] = useState<number>(existingShutdown?.energyWave ?? 7);
  const [dailyWin, setDailyWin] = useState<string>(existingShutdown?.win ?? '');
  const [dailySnag, setDailySnag] = useState<string>(existingShutdown?.snag ?? '');
  const [tomorrowDraft, setTomorrowDraft] = useState<string[]>(() => {
    const saved = state.today.tomorrowTop3 ?? [];
    return [saved[0] ?? '', saved[1] ?? '', saved[2] ?? ''];
  });

  useEffect(() => {
    if (rhythmStage !== 'command') {
      setTodayHeaderRingsVisible(false);
      return;
    }
    const el = heroCardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setTodayHeaderRingsVisible(!entry.isIntersecting);
      },
      { threshold: 0.08 }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      setTodayHeaderRingsVisible(false);
    };
  }, [rhythmStage, setTodayHeaderRingsVisible]);

  useEffect(() => {
    if (shutdownSweepKey === 0) return;
    setShowShutdownSweep(true);
    const t = window.setTimeout(() => setShowShutdownSweep(false), 2600);
    return () => window.clearTimeout(t);
  }, [shutdownSweepKey]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } })
  );

  const handleTop3DragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const fromIndex = state.today.top3.findIndex((i) => i.id === active.id);
    const toIndex = state.today.top3.findIndex((i) => i.id === over.id);
    if (fromIndex !== -1 && toIndex !== -1) {
      dispatch({ type: 'REORDER_TOP3', fromIndex, toIndex });
    }
  };

  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Good Morning' : hour < 18 ? 'Good Afternoon' : 'Good Evening';
  const dateBig = `${MONTHS[now.getMonth()]} ${now.getDate()}`;
  const dateFull = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const target2027 = new Date('2027-01-01T00:00:00');
  const start2026 = new Date('2026-01-01T00:00:00');
  const diffDays = Math.max(0, Math.ceil((target2027.getTime() - now.getTime()) / 86400000));
  const pctYear = Math.min(
    100,
    Math.max(0, ((now.getTime() - start2026.getTime()) / (target2027.getTime() - start2026.getTime())) * 100)
  );

  const yesterdayKey = shiftDateKey(todayKey, -1);
  const rings = useMemo(() => calculateTripleRings(state), [state]);
  const nextTask = state.today.plan.find((p) => !p.done);
  const todayListTasks = useMemo(
    () =>
      state.tasks.filter(
        (t) =>
          !(
            t.done &&
            (!t.recurrence || t.recurrence === ('none' as TaskRecurrence)) &&
            t.completedDate &&
            t.completedDate < todayKey
          )
      ),
    [state.tasks, todayKey]
  );
  const openTasks = state.tasks.filter((t) => !t.done);
  const unfinishedPlan = state.today.plan.filter((p) => !p.done);

  const filledTop3 = state.today.top3.filter((t) => t.text.trim().length > 0);
  const allTop3Done = filledTop3.length > 0 && filledTop3.every((t) => t.done);
  const planDone = state.today.plan.filter((p) => p.done).length;
  const habitsDoneToday = state.today.habits.filter((h) => h.streak[6]).length;
  const habitsPct = state.today.habits.length
    ? Math.round((habitsDoneToday / state.today.habits.length) * 100)
    : 0;

  const sleepDays = state.today.sleep.days;
  const sleepSel = state.today.sleep.selectedIndex;
  const loggedSleepDays = sleepDays.filter((d) => d > 0);
  const sleepAvg = loggedSleepDays.length
    ? (loggedSleepDays.reduce((a, b) => a + b, 0) / loggedSleepDays.length).toFixed(1)
    : '0.0';

  const moveGoal = Math.max(1, state.profile.targets.move);
  const moveCirc = 2 * Math.PI * 40;
  const moveRatio = Math.min(1, state.today.move / moveGoal);

  const readGoal = Math.max(1, state.profile.targets.reading);
  const readPct = Math.min(100, (state.today.reading.pagesToday / readGoal) * 100);

  const handleSortBrainDump = () => {
    if (!brainDump.trim()) {
      showToast('Write a few thoughts first to sort them.', 'warn');
      return;
    }
    const { toPlan, toWeek, toTasks } = parseBrainDump(brainDump);
    dispatch({ type: 'ADD_BRAIN_DUMP', plan: toPlan, blocks: toWeek, tasks: toTasks });
    setBrainDump('');
    const parts: string[] = [];
    if (toPlan.length) parts.push(`${toPlan.length} to Today's Plan`);
    if (toWeek.length) parts.push(`${toWeek.length} to Week Calendar`);
    if (toTasks.length) parts.push(`${toTasks.length} to Tasks`);
    showToast(`Sorted: ${parts.join(', ')}`, 'success');
  };

  const handleAddPlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!planInput.trim()) return;
    dispatch({ type: 'ADD_PLAN_ITEM', item: parseSinglePlanInput(planInput) });
    setPlanInput('');
  };

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitInput.trim()) return;
    dispatch({
      type: 'ADD_HABIT',
      name: habitInput,
      frequency: habitFreq,
      linkedGoalId: habitGoalId || undefined,
      linkedSkillId: habitSkillId || undefined,
      identityStatement: habitIdentity.trim() || undefined,
    });
    setHabitInput('');
    setHabitIdentity('');
  };

  const notifyHabitToggleFeedback = (habit: HabitItem) => {
    if (habit.streak[6]) return;
    const parts: string[] = [];
    if (habit.linkedSkillId) {
      const sk = (state.skills ?? []).find((s) => s.id === habit.linkedSkillId);
      if (sk) parts.push(`+20 XP · ${sk.name}`);
    }
    if (habit.linkedGoalId) {
      const g = (state.year2027.goals ?? []).find((goal) => goal.id === habit.linkedGoalId);
      if (g) {
        const simulatedHabits = state.today.habits.map((h) => {
          if (h.id !== habit.id) return h;
          const nextDates = Array.from(new Set([...(h.completedDates ?? []), todayKey]));
          const nextStreak = [...h.streak];
          nextStreak[6] = true;
          return { ...h, completedDates: nextDates, streak: nextStreak };
        });
        const nextProg = computeGoalProgress(g, {
          ...state,
          today: { ...state.today, habits: simulatedHabits },
        });
        parts.push(`Goal ${nextProg.pct}%`);
      }
    }
    if (parts.length > 0) {
      showToast(parts.join(' · '), 'success');
    }
  };

  const notifyTaskToggleFeedback = (task: TaskItem) => {
    if (task.done) return;
    const parts: string[] = [];
    const xp = task.xpValue ?? 20;
    if (task.skillId) {
      const sk = (state.skills ?? []).find((s) => s.id === task.skillId);
      if (sk) parts.push(`+${xp} XP · ${sk.name}`);
    }
    if (task.goalId) {
      const g = (state.year2027.goals ?? []).find((goal) => goal.id === task.goalId);
      if (g) {
        const prevProg = computeGoalProgress(g, state);
        const simulatedTasks = state.tasks.map((x) =>
          x.id === task.id ? { ...x, done: true, status: 'done' as const } : x
        );
        const nextProg = computeGoalProgress(g, { ...state, tasks: simulatedTasks });
        if (nextProg.pct !== prevProg.pct) {
          parts.push(`Goal ${prevProg.pct}% → ${nextProg.pct}%`);
        } else {
          parts.push(`Goal ${nextProg.pct}%`);
        }
      }
    }
    if (parts.length > 0) {
      showToast(parts.join(' · '), 'success');
    }
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!listInput.trim()) return;
    dispatch({
      type: 'ADD_TASK',
      task: {
        id: createId('t'),
        text: listInput.trim(),
        done: false,
        status: 'todo',
        priority: 'medium',
        quadrant: 'q2_schedule',
        drip: 'invest',
        category: 'personal',
        scheduledDate: todayKey,
        tags: [],
        subtasks: [],
        createdAt: new Date().toISOString(),
      },
    });
    setListInput('');
  };

  const handleAddStreak = (e: React.FormEvent) => {
    e.preventDefault();
    if (!streakInput.trim()) return;
    dispatch({ type: 'ADD_STREAK', name: streakInput });
    setStreakInput('');
  };

  const handleAddJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!journalInput.trim()) return;
    dispatch({ type: 'ADD_JOURNAL', text: journalInput });
    setJournalInput('');
    showToast('Saved to One Line a Day', 'success');
  };

  const rOuter = 54;
  const rMid = 43;
  const rInner = 32;
  const cOuter = 2 * Math.PI * rOuter;
  const cMid = 2 * Math.PI * rMid;
  const cInner = 2 * Math.PI * rInner;

  const top3Block = (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleTop3DragEnd}>
      <SortableContext items={state.today.top3.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <div className="space-y-2.5 flex-1">
          {state.today.top3.map((item, idx) => (
            <SortablePriorityRow
              key={item.id}
              item={item}
              index={idx}
              total={state.today.top3.length}
              onToggle={() => dispatch({ type: 'TOGGLE_TOP3', id: item.id })}
              onEdit={(val) => dispatch({ type: 'EDIT_TOP3', id: item.id, text: val })}
              onMoveUp={() =>
                dispatch({ type: 'REORDER_TOP3', fromIndex: idx, toIndex: idx - 1 })
              }
              onMoveDown={() =>
                dispatch({ type: 'REORDER_TOP3', fromIndex: idx, toIndex: idx + 1 })
              }
            />
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );

  return (
    <div className="space-y-4">
      {/* Guided 3-Stage Daily Rhythm Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
        <div
          role="tablist"
          aria-label="Daily Rhythm Stages"
          className="inline-flex items-center bg-[#0E1110] p-1 rounded-xl border border-white/[0.08] overflow-x-auto no-scrollbar"
        >
          {(
            [
              { id: 'startup', label: 'Morning Startup', icon: Sunrise },
              { id: 'command', label: 'Command Center', icon: Sun },
              { id: 'shutdown', label: 'Evening Shutdown', icon: Moon },
            ] as const
          ).map((stage) => {
            const Icon = stage.icon;
            const active = rhythmStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  soundEffects.playSoftClick();
                  dispatch({ type: 'SET_RHYTHM_STAGE', stage: stage.id });
                }}
                className={cn(
                  'relative px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer',
                  active ? 'text-[#05120A] font-semibold' : 'text-zinc-400 hover:text-white'
                )}
              >
                {active && (
                  <motion.span
                    layoutId={prefersReducedMotion ? undefined : 'today-rhythm-pill'}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-lg bg-[#22C55E]"
                  />
                )}
                <Icon className="w-3.5 h-3.5 relative z-10" />
                <span className="relative z-10">{stage.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
          <span>{dateFull}</span>
          {allTop3Done && (
            <span className="px-2 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/35 text-[#22C55E] text-[10px] font-semibold">
              Top 3 Complete
            </span>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait" initial={false}>
      {/* STAGE 1: MORNING STARTUP (30-SECOND PRIMING) */}
      {rhythmStage === 'startup' && (
        <motion.section
          key="stage-startup"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
          className="max-w-4xl mx-auto space-y-4"
        >
          <div className="bento-card p-6 grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
            <div className="md:col-span-7 space-y-2">
              <div className="text-xs font-mono text-[#22C55E]">30-Second Daily Priming</div>
              <h1 className="obsidian-display text-2xl sm:text-3xl text-white">
                {greeting}, {state.profile.name}.
              </h1>
              <label htmlFor="weekly-intention" className="block text-xs text-zinc-400 pt-2">
                Current Weekly Intention
              </label>
              <input
                id="weekly-intention"
                type="text"
                value={state.today.weeklyIntention ?? ''}
                onChange={(e) =>
                  dispatch({ type: 'UPDATE_WEEKLY_INTENTION', text: e.target.value })
                }
                placeholder="One focus theme steering this week..."
                className="w-full bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
              />
            </div>

            <div className="md:col-span-5 p-4 rounded-xl bg-[#0A0C0B] border border-white/[0.08] space-y-1.5">
              <div className="text-[11px] font-mono text-zinc-500 uppercase tracking-wider">
                2027 North Star Anchor
              </div>
              <div className="text-xl font-bold font-mono text-[#22C55E]">
                {state.year2027.theme}
              </div>
              <p className="text-xs text-zinc-300 leading-relaxed">
                {state.year2027.northStar || 'Define your 2027 North Star in the 2027 Vision tab.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Morning Top 3 Drag-Reorderable */}
            <div className="bento-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="w-4 h-4 text-[#22C55E]" />
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                    Lock Today&apos;s Top 3 Priorities
                  </h2>
                </div>
                <span className="text-[11px] font-mono text-zinc-500">Drag to rank</span>
              </div>
              {top3Block}
            </div>

            {/* Morning Habits + 2-line Morning Check-in */}
            <div className="space-y-4">
              <div className="bento-card p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                      Morning Habits Checklist
                    </h2>
                  </div>
                  <span className="text-xs font-mono text-[#22C55E]">{habitsPct}%</span>
                </div>
                {state.today.habits.length === 0 ? (
                  <p className="text-xs text-zinc-500">Add habits inside Command Center or Master Architect.</p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {state.today.habits.map((h) => (
                      <div
                        key={h.id}
                        className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-[#0A0C0B] border border-white/[0.06] text-left hover:border-white/[0.15]"
                      >
                        <TactileCheckbox
                          variant="habit"
                          checked={h.streak[6]}
                          ariaLabel={`Toggle ${h.name} today`}
                          onToggle={() => {
                            notifyHabitToggleFeedback(h);
                            dispatch({ type: 'TOGGLE_HABIT_DAY', id: h.id, dayIndex: 6 });
                          }}
                        />
                        <span className={cn('text-xs', h.streak[6] ? 'text-white' : 'text-zinc-300')}>
                          {h.name}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bento-card p-5 space-y-3">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                  Morning Check-In
                </h2>
                <div>
                  <label htmlFor="morning-grateful" className="block text-xs text-zinc-400 mb-1">
                    Grateful for
                  </label>
                  <input
                    id="morning-grateful"
                    type="text"
                    value={state.today.morningCheckin?.gratitude ?? ''}
                    onChange={(e) =>
                      dispatch({ type: 'UPDATE_MORNING_CHECKIN', key: 'gratitude', text: e.target.value })
                    }
                    placeholder="One grounding thing this morning..."
                    className="w-full bg-[#0A0C0B] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-[#22C55E]/50"
                  />
                </div>
                <div>
                  <label htmlFor="morning-win-move" className="block text-xs text-zinc-400 mb-1">
                    One move that makes today a win
                  </label>
                  <input
                    id="morning-win-move"
                    type="text"
                    value={state.today.morningCheckin?.winMove ?? ''}
                    onChange={(e) =>
                      dispatch({ type: 'UPDATE_MORNING_CHECKIN', key: 'winMove', text: e.target.value })
                    }
                    placeholder="If only this ships, today succeeded..."
                    className="w-full bg-[#0A0C0B] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-[#22C55E]/50"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_VIEW', view: 'focus' })}
              className="obsidian-btn-secondary min-h-[44px] px-5 text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4 text-[#22C55E]" />
              <span>Launch Focus Room</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEffects.playSoftClick();
                dispatch({ type: 'COMPLETE_MORNING_STARTUP' });
                dispatch({ type: 'SET_RHYTHM_STAGE', stage: 'command' });
              }}
              className="obsidian-btn-primary min-h-[44px] px-6 text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Enter Command Center</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </motion.section>
      )}

      {/* STAGE 2: COMMAND CENTER (FULL OBSIDIAN BENTO GRID) */}
      {rhythmStage === 'command' && (
        <motion.section
          key="stage-command"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4"
        >
          {/* 1. HERO & COUNTDOWN CARD */}
          <SpotlightCard
            liftOnHover={false}
            className="p-5 lg:col-span-5"
          >
            <div ref={heroCardRef} className="flex flex-col justify-between h-full">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs font-mono text-[#22C55E] mb-1 truncate">
                  {greeting}, {state.profile.name}
                </div>
                <h1 className="obsidian-display text-4xl sm:text-5xl text-white font-mono tabular-nums">
                  {dateBig}
                </h1>
                <div className="text-xs text-zinc-400 mt-1">{dateFull}</div>
              </div>
              <div className="text-right shrink-0">
                <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#0A0C0B] border border-white/[0.08] text-[11px] font-mono text-zinc-400">
                  Next Up
                </span>
                <div className="mt-2 text-sm font-semibold text-white max-w-[160px] truncate">
                  {nextTask ? nextTask.title : 'All clear today'}
                </div>
                <div className="text-xs font-mono text-[#22C55E]">
                  {nextTask ? `${nextTask.time} · ${nextTask.duration}` : 'Ready'}
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-white/[0.06]">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-zinc-400">Countdown to 2027</span>
                <span className="font-mono font-semibold text-[#22C55E] tabular-nums inline-flex items-center gap-1">
                  {diffDays === 0 ? (
                    'Welcome to 2027!'
                  ) : (
                    <>
                      <RollingNumber value={diffDays} />
                      <span>days to 2027</span>
                    </>
                  )}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#22C55E] transition-opacity duration-500"
                  style={{ width: `${pctYear.toFixed(1)}%` }}
                />
              </div>
            </div>
            </div>
          </SpotlightCard>

          {/* 2. TRIPLE ACTIVITY RINGS & DAILY PULSE */}
          <div className="bento-card p-5 lg:col-span-3 flex flex-col items-center justify-between">
            <div className="w-full flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Daily Pulse
              </span>
              <span className="text-[11px] font-mono text-[#22C55E]">{rings.statusLabel}</span>
            </div>

            <div className="relative w-36 h-36 my-1 flex items-center justify-center">
              <svg
                className="w-full h-full -rotate-90"
                viewBox="0 0 132 132"
                role="img"
                aria-label={`Triple activity rings: Tasks ${rings.tasks}%, Habits ${rings.habits}%, Health ${rings.health}%`}
              >
                <circle cx="66" cy="66" r={rOuter} fill="none" stroke="rgba(34,197,94,0.14)" strokeWidth="8.5" />
                <circle
                  cx="66"
                  cy="66"
                  r={rOuter}
                  fill="none"
                  stroke="#22C55E"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  strokeDasharray={cOuter}
                  strokeDashoffset={cOuter * (1 - rings.tasks / 100)}
                  style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
                />
                <circle cx="66" cy="66" r={rMid} fill="none" stroke="rgba(168,85,247,0.16)" strokeWidth="8.5" />
                <circle
                  cx="66"
                  cy="66"
                  r={rMid}
                  fill="none"
                  stroke="#A855F7"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  strokeDasharray={cMid}
                  strokeDashoffset={cMid * (1 - rings.habits / 100)}
                  style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
                />
                <circle cx="66" cy="66" r={rInner} fill="none" stroke="rgba(56,189,248,0.16)" strokeWidth="8.5" />
                <circle
                  cx="66"
                  cy="66"
                  r={rInner}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  strokeDasharray={cInner}
                  strokeDashoffset={cInner * (1 - rings.health / 100)}
                  style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-xl font-bold font-mono tabular-nums text-white inline-flex items-baseline">
                  <RollingNumber value={rings.pulse} />
                  <span>%</span>
                </span>
                <span className="text-[10px] text-zinc-400">Pulse</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 w-full text-center text-[10px] font-mono">
              <div className="text-[#22C55E]">Tasks {rings.tasks}%</div>
              <div className="text-purple-400">Habits {rings.habits}%</div>
              <div className="text-sky-400">Health {rings.health}%</div>
            </div>
          </div>

          {/* 3. QUICK BRAIN DUMP */}
          <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#22C55E]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                  Clear Your Head
                </h2>
              </div>
              <span className="text-[10px] font-mono text-zinc-500">Auto-router</span>
            </div>

            <textarea
              rows={4}
              value={brainDump}
              onChange={(e) => setBrainDump(e.target.value)}
              placeholder={'dentist tue 4pm\ndeep work 9am 2h\nbuy groceries\ncall mom 6pm'}
              className="w-full flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-xl p-3 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50 resize-none font-mono leading-relaxed"
            />
            <div className="flex items-center justify-between gap-2 mt-3">
              <span className="text-[11px] text-zinc-500 hidden sm:inline">Times sync to schedule</span>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={() => openCopilotWithPrompt(brainDump)}
                  className="app-btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#22C55E]" />
                  <span>Ask AI to Sort</span>
                </button>
                <button
                  type="button"
                  onClick={handleSortBrainDump}
                  className="app-btn-primary px-3.5 py-1.5 text-xs flex items-center gap-1.5"
                >
                  <span>Sort</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 4. TOP 3 PRIORITIES */}
          <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#22C55E]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                  Top 3 Priorities
                </h2>
              </div>
              {allTop3Done && (
                <span className="px-2 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/30 text-[#22C55E] text-[10px] font-mono font-semibold">
                  ALL 3 DONE
                </span>
              )}
            </div>
            {top3Block}
          </div>

          {/* 5. TODAY'S PLAN */}
          <div className="bento-card p-5 lg:col-span-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#22C55E]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                  Today&apos;s Plan
                </h2>
              </div>
              <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                {planDone}/{state.today.plan.length}
              </span>
            </div>

            <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1 flex-1">
              {state.today.plan.length === 0 ? (
                <div className="py-5 text-center space-y-2.5">
                  <div className="text-xs text-zinc-500">
                    No blocks scheduled yet. Add one below like &quot;4pm Gym 60m&quot;.
                  </div>
                  <button
                    type="button"
                    onClick={openArchitectTab}
                    className="app-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1.5"
                  >
                    <Zap className="w-3.5 h-3.5 text-[#22C55E]" />
                    <span>Architect Your Year &amp; Week</span>
                  </button>
                </div>
              ) : (
                state.today.plan.map((p) => (
                  <motion.div
                    layout={!prefersReducedMotion}
                    key={p.id}
                    className="group flex items-center gap-2.5 p-2 rounded-xl hover:bg-white/[0.04] transition-colors"
                  >
                    <TactileCheckbox
                      checked={p.done}
                      ariaLabel={`Toggle ${p.title}`}
                      onToggle={() => dispatch({ type: 'TOGGLE_PLAN_ITEM', id: p.id })}
                    />
                    <span className="text-[11px] font-mono text-[#22C55E] w-14 shrink-0 tabular-nums">
                      {p.time}
                    </span>
                    <span
                      className={cn(
                        'text-xs sm:text-sm flex-1 truncate transition-colors',
                        p.done ? 'task-done' : 'text-white'
                      )}
                    >
                      {p.title}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-[10px] font-mono text-zinc-400">
                      {p.duration}
                    </span>
                    <button
                      type="button"
                      onClick={() => launchFocusForTask(p.title)}
                      title="Open Focus Room"
                      aria-label={`Focus on ${p.title}`}
                      className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg hover:bg-[#22C55E]/20 text-[#22C55E] transition-opacity"
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'DELETE_PLAN_ITEM', id: p.id })}
                      title="Delete"
                      aria-label={`Delete ${p.title}`}
                      className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg hover:bg-rose-500/20 text-rose-400 transition-opacity"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </motion.div>
                ))
              )}
            </div>

            <form onSubmit={handleAddPlan} className="mt-3 flex gap-2">
              <input
                type="text"
                value={planInput}
                onChange={(e) => setPlanInput(e.target.value)}
                placeholder="Add block: e.g. 4pm Gym 60m"
                className="flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3 py-2 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
              />
              <button
                type="submit"
                aria-label="Add plan block"
                className="app-btn-primary px-3 py-2 text-xs"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </div>

          {/* 6. SIGNATURE 3D SVG WATER TRACKER */}
          <div className="lg:col-span-3">
            <WaterTracker3D />
          </div>

          {/* 7. SLEEP TRACKER */}
          <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Moon className="w-4 h-4 text-purple-400" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">Sleep</h2>
              </div>
              <span className="text-[11px] font-mono text-zinc-400">
                7d avg: <strong className="text-purple-300">{sleepAvg}h</strong>
              </span>
            </div>

            <div className="flex items-end justify-between my-2">
              <div>
                <div className="text-3xl font-bold font-mono tabular-nums text-white inline-flex items-baseline">
                  <RollingNumber value={sleepDays[sleepSel].toFixed(1)} />
                  <span className="text-xl ml-0.5 text-zinc-400">h</span>
                </div>
                <div className="text-[11px] text-zinc-400">Selected: {DAY_FULL[sleepSel]}</div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'ADJUST_SLEEP', delta: -0.5 })}
                  className="app-btn-secondary px-2.5 py-1.5 text-xs font-mono"
                >
                  -0.5h
                </button>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'ADJUST_SLEEP', delta: 0.5 })}
                  className="px-2.5 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 border border-purple-500/40 text-xs font-mono text-purple-300 transition-colors"
                >
                  +0.5h
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-2 items-end h-20 pt-2 mt-1 border-t border-white/[0.06]">
              {sleepDays.map((hrs, idx) => {
                const hPct = hrs > 0 ? Math.min(100, Math.max(15, (hrs / 10) * 100)) : 8;
                const active = idx === sleepSel;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => dispatch({ type: 'SELECT_SLEEP_DAY', index: idx })}
                    aria-label={`${DAY_FULL[idx]}: ${hrs} hours`}
                    className="flex flex-col items-center gap-1 h-full justify-end group"
                  >
                    <div
                      className={cn(
                        'w-full rounded-t-md transition-opacity',
                        active
                          ? 'bg-purple-400'
                          : hrs > 0
                            ? 'bg-white/[0.16] group-hover:bg-purple-400/50'
                            : 'bg-white/[0.05]'
                      )}
                      style={{ height: `${hPct}%` }}
                    />
                    <span
                      className={cn(
                        'text-[10px] font-mono',
                        active ? 'text-purple-300 font-bold' : 'text-zinc-500'
                      )}
                    >
                      {DAY_INITIALS[idx]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 8. MOVE RING */}
          <div className="bento-card p-5 lg:col-span-3 flex flex-col items-center justify-between">
            <div className="w-full flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-[#22C55E]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">Move</h2>
              </div>
              <span className="text-[11px] font-mono text-zinc-400">Goal {moveGoal}m</span>
            </div>

            <div className="relative w-24 h-24 my-2 flex items-center justify-center">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="9" />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#22C55E"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={moveCirc}
                  strokeDashoffset={moveCirc * (1 - moveRatio)}
                  style={{ transition: 'stroke-dashoffset 500ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <RollingNumber value={state.today.move} className="text-xl font-bold text-white" />
                <span className="text-[10px] text-zinc-400">min</span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 w-full">
              {[-10, -5, 5, 10].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => dispatch({ type: 'UPDATE_MOVE', delta: d })}
                  className={cn(
                    'py-1.5 rounded-lg text-[11px] font-mono border transition-colors',
                    d > 0
                      ? 'bg-[#22C55E]/15 hover:bg-[#22C55E]/25 border-[#22C55E]/35 text-[#22C55E]'
                      : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-zinc-400 hover:text-white'
                  )}
                >
                  {d > 0 ? `+${d}` : d}
                </button>
              ))}
            </div>
          </div>

          {/* 9. HABITS */}
          <div className="bento-card p-5 lg:col-span-5 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#22C55E]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">Habits</h2>
              </div>
              <span className="text-xs font-mono font-semibold text-[#22C55E] tabular-nums">
                {habitsPct}%
              </span>
            </div>

                <div className="space-y-2 max-h-[185px] overflow-y-auto pr-1 flex-1">
              {state.today.habits.length === 0 ? (
                <div className="text-xs text-zinc-500 py-5 text-center">
                  Add your first daily habit below.
                </div>
              ) : (
                state.today.habits.map((h) => {
                  const streakDays = h.currentStreak ?? h.streak.filter(Boolean).length;
                  const strength = Math.round(
                    h.behaviorStrength ?? Math.min(100, (h.streak.filter(Boolean).length / 7) * 100)
                  );
                  return (
                    <div
                      key={h.id}
                      className="group flex items-center justify-between gap-2 p-2 rounded-xl bg-[#0A0C0B] border border-white/[0.06]"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <TactileCheckbox
                          variant="habit"
                          checked={h.streak[6]}
                          ariaLabel={`Toggle ${h.name} today`}
                          onToggle={() => {
                            notifyHabitToggleFeedback(h);
                            dispatch({ type: 'TOGGLE_HABIT_DAY', id: h.id, dayIndex: 6 });
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className={cn(
                                'text-xs sm:text-sm truncate',
                                h.streak[6] ? 'text-white' : 'text-zinc-300'
                              )}
                            >
                              {h.name}
                            </span>
                            <motion.span
                              key={streakDays}
                              initial={prefersReducedMotion ? false : { scale: 1.32 }}
                              animate={{ scale: 1 }}
                              transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                              className="text-[10px] font-mono text-[#22C55E] shrink-0"
                            >
                              <RollingNumber value={streakDays} />d
                            </motion.span>
                            <span
                              className="text-[10px] font-mono text-zinc-400 shrink-0 tabular-nums"
                              title="21-day behavior strength"
                            >
                              {strength}%
                            </span>
                          </div>
                          {h.neverMissTwice && !h.streak[6] && (
                            <div className="text-[10px] font-mono text-amber-300">
                              Never miss twice
                            </div>
                          )}
                        </div>
                      </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {h.streak.map((done, dIdx) => (
                        <button
                          key={dIdx}
                          type="button"
                          onClick={() =>
                            dispatch({ type: 'TOGGLE_HABIT_DAY', id: h.id, dayIndex: dIdx })
                          }
                          title={`Toggle ${DAY_FULL[dIdx]}`}
                          className={cn(
                            'w-2.5 h-2.5 rounded-full transition-transform hover:scale-125',
                            done ? 'bg-[#22C55E]' : 'bg-white/[0.1]'
                          )}
                        />
                      ))}
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'DELETE_HABIT', id: h.id })}
                        aria-label={`Delete habit ${h.name}`}
                        className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 ml-1 text-rose-400 hover:text-rose-300 transition-opacity"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleAddHabit} className="mt-3 space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={habitInput}
                  onChange={(e) => setHabitInput(e.target.value)}
                  placeholder="+ Add habit..."
                  className="flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3 py-1.5 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
                />
                <button
                  type="button"
                  onClick={() => setShowHabitOptions((v) => !v)}
                  className={cn(
                    'px-2.5 py-1.5 rounded-xl border text-[11px] font-mono transition-colors',
                    showHabitOptions
                      ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
                      : 'bg-[#0A0C0B] border-white/[0.08] text-zinc-400 hover:text-white'
                  )}
                  title="Schedule frequency & links"
                >
                  Links
                </button>
                <button
                  type="submit"
                  className="app-btn-secondary px-3 py-1.5 text-xs"
                >
                  Add
                </button>
              </div>
              {showHabitOptions && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 p-2 rounded-xl bg-[#0A0C0B] border border-white/[0.06]">
                  <select
                    value={habitFreq}
                    onChange={(e) => setHabitFreq(e.target.value as HabitFrequency)}
                    aria-label="Habit frequency"
                    className="bg-[#0E1110] border border-white/[0.08] rounded-lg px-2 py-1 text-[11px] text-white"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekdays">Weekdays</option>
                    <option value="weekends">Weekends</option>
                  </select>
                  <select
                    value={habitGoalId}
                    onChange={(e) => setHabitGoalId(e.target.value)}
                    aria-label="Link goal"
                    className="bg-[#0E1110] border border-white/[0.08] rounded-lg px-2 py-1 text-[11px] text-white"
                  >
                    <option value="">No Goal</option>
                    {(state.year2027.goals ?? []).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={habitSkillId}
                    onChange={(e) => setHabitSkillId(e.target.value)}
                    aria-label="Builds skill"
                    className="bg-[#0E1110] border border-white/[0.08] rounded-lg px-2 py-1 text-[11px] text-white"
                  >
                    <option value="">No Skill</option>
                    {(state.skills ?? []).map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={habitIdentity}
                    onChange={(e) => setHabitIdentity(e.target.value)}
                    placeholder="Identity (optional, e.g. I ship daily)"
                    className="sm:col-span-3 bg-[#0E1110] border border-white/[0.08] rounded-lg px-2 py-1 text-[11px] text-white placeholder-zinc-500"
                  />
                </div>
              )}
            </form>
          </div>

          {/* 10. READING */}
          <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-400" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">Reading</h2>
              </div>
              <span className="text-[11px] font-mono text-zinc-400">
                Week: <strong className="text-amber-300">{state.today.reading.pagesWeek}p</strong>
              </span>
            </div>

            <div className="my-2">
              <input
                type="text"
                value={state.today.reading.book}
                placeholder="Current book title..."
                onChange={(e) => dispatch({ type: 'UPDATE_BOOK_TITLE', book: e.target.value })}
                className="w-full bg-transparent text-base font-semibold text-white placeholder-zinc-600 focus:outline-none border-b border-transparent focus:border-amber-400/50 pb-0.5"
              />
              <div className="flex items-center justify-between text-xs mt-2 mb-1.5">
                <span className="text-zinc-400">Daily target</span>
                <span className="font-mono text-amber-400 tabular-nums">
                  {state.today.reading.pagesToday} / {readGoal} pages
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-amber-400 transition-opacity duration-500"
                  style={{ width: `${readPct}%` }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 mt-3">
              {[1, 5, 10].map((pages) => (
                <button
                  key={pages}
                  type="button"
                  onClick={() => dispatch({ type: 'LOG_READING', pages })}
                  className="py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-xs font-mono text-amber-300 transition-colors"
                >
                  +{pages}p
                </button>
              ))}
            </div>
          </div>

          {/* 11. DAILY CHECK-IN */}
          <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-3">
              <Activity className="w-4 h-4 text-[#22C55E]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                Daily Check-In
              </h2>
            </div>

            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-zinc-400">Mood</span>
                  <span className="font-mono text-[#22C55E]">
                    {MOOD_LABELS[state.today.checkin.mood - 1]}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => dispatch({ type: 'SET_CHECKIN', key: 'mood', value: n })}
                      className={cn(
                        'py-2 rounded-lg text-xs font-mono font-semibold transition-colors',
                        state.today.checkin.mood === n
                          ? 'bg-[#22C55E] text-[#05120A]'
                          : 'bg-white/[0.04] hover:bg-white/[0.09] text-zinc-400'
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-zinc-400">Energy</span>
                  <span className="font-mono text-blue-400">
                    {ENERGY_LABELS[state.today.checkin.energy - 1]}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => dispatch({ type: 'SET_CHECKIN', key: 'energy', value: n })}
                      className={cn(
                        'py-2 rounded-lg text-xs font-mono font-semibold transition-colors',
                        state.today.checkin.energy === n
                          ? 'bg-blue-500 text-white'
                          : 'bg-white/[0.04] hover:bg-white/[0.09] text-zinc-400'
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* 15. 2027 ANCHOR CARD */}
          <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                2027 North Star
              </span>
              <button
                type="button"
                onClick={() => dispatch({ type: 'SET_VIEW', view: 'year2027' })}
                className="text-[11px] font-mono text-[#22C55E] hover:underline"
              >
                Open 2027
              </button>
            </div>
            <div className="my-2">
              <input
                type="text"
                value={state.year2027.theme}
                onChange={(e) => dispatch({ type: 'UPDATE_THEME', theme: e.target.value })}
                aria-label="2027 Theme Word"
                className="obsidian-display w-full bg-transparent text-3xl uppercase text-[#22C55E] focus:outline-none"
              />
              <input
                type="text"
                value={state.year2027.northStar}
                placeholder="Write your 2027 North Star goal..."
                onChange={(e) => dispatch({ type: 'UPDATE_NORTH_STAR', northStar: e.target.value })}
                className="w-full bg-transparent text-xs text-zinc-400 mt-1 focus:outline-none focus:text-white placeholder-zinc-600"
              />
            </div>
            <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider">
              Saved with 2027 Dashboard
            </div>
          </div>

          {/* 12. THE LIST (UNSCHEDULED TO-DOS) */}
          <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ListTodo className="w-4 h-4 text-[#22C55E]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                  The List
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-zinc-400">{openTasks.length} open</span>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'SET_VIEW', view: 'tasks' })}
                  className="text-[10px] font-mono text-[#22C55E] hover:underline"
                >
                  Open Views
                </button>
              </div>
            </div>

            <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-1 flex-1">
              {todayListTasks.length === 0 ? (
                <div className="text-xs text-zinc-500 py-5 text-center">
                  Your inbox is clear. Add an unscheduled task below.
                </div>
              ) : (
                todayListTasks.slice(0, 12).map((item) => {
                  const rowBody = (
                    <div className="group flex items-center gap-2 p-2 rounded-xl bg-[#0E1110] hover:bg-[#141816] transition-colors relative z-10">
                      <TactileCheckbox
                        checked={item.done}
                        ariaLabel={`Toggle ${item.text}`}
                        onToggle={() => {
                          notifyTaskToggleFeedback(item);
                          dispatch({ type: 'TOGGLE_TASK', id: item.id });
                        }}
                      />
                      <span
                        className={cn(
                          'text-xs sm:text-sm flex-1 truncate transition-colors',
                          item.done ? 'task-done' : 'text-white'
                        )}
                      >
                        {item.text}
                      </span>
                      {!item.done && item.rolledOverFromDate === yesterdayKey && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-mono shrink-0">
                          From Yesterday
                        </span>
                      )}
                      {!item.done && (
                        <button
                          type="button"
                          onClick={() => {
                            soundEffects.playSoftClick();
                            dispatch({ type: 'SCHEDULE_TASK_TODAY', id: item.id });
                            showToast(`Scheduled "${item.text}" at 4:00pm`, 'success');
                          }}
                          className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 px-2 py-0.5 rounded-md bg-[#22C55E]/15 hover:bg-[#22C55E]/25 text-[#22C55E] text-[10px] font-mono transition-opacity whitespace-nowrap"
                        >
                          Schedule
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'DELETE_TASK', id: item.id })}
                        aria-label={`Delete ${item.text}`}
                        className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 text-rose-400 hover:text-rose-300 transition-opacity"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );

                  if (prefersReducedMotion) {
                    return <div key={item.id}>{rowBody}</div>;
                  }

                  return (
                    <div key={item.id} className="relative overflow-hidden rounded-xl">
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 flex items-center justify-between px-3 bg-[#070908] rounded-xl"
                      >
                        <span className="text-[10px] font-mono text-[#22C55E]">Complete</span>
                        <span className="text-[10px] font-mono text-amber-400">Push Tomorrow</span>
                      </div>
                      <motion.div
                        drag="x"
                        dragConstraints={{ left: -82, right: 82 }}
                        dragElastic={0.28}
                        dragSnapToOrigin
                        style={{ touchAction: 'pan-y' }}
                        onDragEnd={(_, info) => {
                          if (info.offset.x > 58) {
                            soundEffects.playTaskComplete();
                            notifyTaskToggleFeedback(item);
                            dispatch({ type: 'TOGGLE_TASK', id: item.id });
                          } else if (info.offset.x < -58) {
                            soundEffects.playSoftClick();
                            dispatch({ type: 'PUSH_TASK_TOMORROW', id: item.id });
                            showToast(`Pushed "${item.text}" to tomorrow`, 'warn');
                          }
                        }}
                      >
                        {rowBody}
                      </motion.div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleAddTask} className="mt-3 flex gap-2">
              <input
                type="text"
                value={listInput}
                onChange={(e) => setListInput(e.target.value)}
                placeholder="Add unscheduled task..."
                className="flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3 py-1.5 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
              />
              <button
                type="submit"
                className="app-btn-secondary px-3 py-1.5 text-xs"
              >
                Add
              </button>
            </form>
          </div>

          {/* 13. STREAKS (DAYS SINCE) */}
          <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
            <div className="flex items-center gap-2 mb-3">
              <ShieldCheck className="w-4 h-4 text-rose-400" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                Streaks (Days Since)
              </h2>
            </div>

            <div className="space-y-3 max-h-[210px] overflow-y-auto pr-1 flex-1">
              {state.today.streaks.length === 0 ? (
                <div className="text-xs text-zinc-500 py-5 text-center">
                  Track habits you&apos;re avoiding (e.g. No scrolling in bed).
                </div>
              ) : (
                state.today.streaks.map((s) => {
                  const pct = Math.min(100, Math.round((s.days / Math.max(1, s.milestone)) * 100));
                  return (
                    <div
                      key={s.id}
                      className="group p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.06]"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-xs font-medium text-white truncate">{s.name}</span>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold font-mono text-rose-400 tabular-nums inline-flex items-baseline">
                            <RollingNumber value={s.days} />
                            <span>d</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => dispatch({ type: 'DELETE_STREAK', id: s.id })}
                            aria-label={`Delete streak ${s.name}`}
                            className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-rose-400 transition-opacity"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden mb-2.5">
                        <div
                          className="h-full rounded-full bg-amber-400 transition-opacity"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono text-zinc-500">
                          Milestone: {s.milestone}d
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              soundEffects.playHabitStreak();
                              dispatch({ type: 'INC_STREAK', id: s.id });
                              showToast(`${s.name}: ${s.days + 1} days`, 'success');
                            }}
                            className="px-2 py-0.5 rounded bg-[#22C55E]/15 hover:bg-[#22C55E]/25 text-[#22C55E] text-[10px] font-mono"
                          >
                            +1d
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              dispatch({ type: 'SLIP_STREAK', id: s.id });
                              showToast('Streak reset. Tomorrow is Day 1.', 'warn');
                            }}
                            className="px-2 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[10px] font-mono"
                          >
                            Slipped
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleAddStreak} className="mt-3 flex gap-2">
              <input
                type="text"
                value={streakInput}
                onChange={(e) => setStreakInput(e.target.value)}
                placeholder="+ Add streak (e.g. No caffeine after 2pm)"
                className="flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3 py-1.5 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500/50"
              />
              <button
                type="submit"
                className="app-btn-secondary px-3 py-1.5 text-xs"
              >
                Add
              </button>
            </form>
          </div>

          {/* 14. ONE LINE A DAY */}
          <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <PenLine className="w-4 h-4 text-[#22C55E]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                  One Line a Day
                </h2>
              </div>
              <span className="text-[10px] font-mono text-zinc-500">Micro-Journal</span>
            </div>

            <form onSubmit={handleAddJournal} className="mb-3 flex gap-2">
              <input
                type="text"
                value={journalInput}
                onChange={(e) => setJournalInput(e.target.value)}
                placeholder="One honest sentence about today..."
                className="flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3 py-2 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
              />
              <button
                type="submit"
                className="app-btn-primary px-3 py-2 text-xs"
              >
                Save
              </button>
            </form>

            <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1 flex-1">
              {state.today.journal.length === 0 ? (
                <div className="text-xs text-zinc-500 py-4 text-center">
                  Your private reflections appear here.
                </div>
              ) : (
                state.today.journal.map((entry) => (
                  <div
                    key={entry.id}
                    className="group p-2.5 rounded-xl bg-[#0A0C0B] border border-white/[0.06] relative"
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-[10px] font-mono text-[#22C55E] mb-0.5">{entry.date}</div>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'DELETE_JOURNAL', id: entry.id })}
                        aria-label="Delete journal entry"
                        className="opacity-0 group-hover:opacity-100 text-zinc-500 hover:text-rose-400 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="text-xs text-zinc-200 leading-relaxed">{entry.text}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </motion.section>
      )}

      {/* STAGE 3: EVENING SHUTDOWN (GUIDED 3-STEP CLOSE-OUT) */}
      {rhythmStage === 'shutdown' && (
        <motion.section
          key="stage-shutdown"
          initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
          className="max-w-4xl mx-auto space-y-4 relative overflow-hidden rounded-2xl"
        >
          {showShutdownSweep && (
            <div
              key={shutdownSweepKey}
              className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4"
            >
              <div className="relative overflow-hidden px-6 py-3 rounded-full bg-[#0E1110]/95 border border-[#22C55E]/60 shadow-[0_0_40px_rgba(34,197,94,0.35)]">
                <div
                  aria-hidden="true"
                  className="horizon-sweep pointer-events-none absolute inset-y-0 w-32 bg-gradient-to-r from-transparent via-[#22C55E]/40 to-transparent"
                />
                <span className="relative z-10 text-xs sm:text-sm font-medium text-[#22C55E] inline-flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" />
                  All open loops closed — rest well
                </span>
              </div>
            </div>
          )}
          {/* Step 1: Open Loop Clear */}
          <div className="bento-card p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-mono text-amber-400">Step 1 of 3</span>
                <h2 className="text-lg font-bold text-white">Open Loop Clear</h2>
              </div>
              <span className="text-xs font-mono text-zinc-400">
                {unfinishedPlan.length + openTasks.length} open items
              </span>
            </div>

            {unfinishedPlan.length === 0 && openTasks.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#0A0C0B] border border-white/[0.06] text-xs text-[#22C55E]">
                Zero open loops left from today.
              </div>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {unfinishedPlan.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.07]"
                  >
                    <div className="text-xs text-white truncate flex-1">
                      <span className="font-mono text-[#22C55E] mr-2">{p.time}</span>
                      {p.title}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'TOGGLE_PLAN_ITEM', id: p.id })}
                        className="px-2.5 py-1 rounded-lg bg-[#22C55E]/15 text-[#22C55E] text-[11px] font-medium"
                      >
                        Complete
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dispatch({
                            type: 'ADD_TASK',
                            task: {
                              id: createId('t'),
                              text: p.title,
                              done: false,
                              status: 'todo',
                              priority: 'medium',
                              quadrant: 'q2_schedule',
                              drip: 'invest',
                              category: p.category,
                              rolloverCount: 1,
                              tags: [],
                              subtasks: [],
                              createdAt: new Date().toISOString(),
                            },
                          });
                          dispatch({ type: 'DELETE_PLAN_ITEM', id: p.id });
                          showToast('Moved block to backlog inbox', 'info');
                        }}
                        className="app-btn-secondary px-2.5 py-1 text-[11px]"
                      >
                        Move to Inbox
                      </button>
                    </div>
                  </div>
                ))}

                {openTasks.slice(0, 12).map((t) => (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.07]"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="text-xs text-white truncate">{t.text}</span>
                      {(t.rolloverCount ?? 0) >= 2 && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-mono shrink-0">
                          Pushed {t.rolloverCount}x
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          notifyTaskToggleFeedback(t);
                          dispatch({ type: 'TOGGLE_TASK', id: t.id });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#22C55E]/15 text-[#22C55E] text-[11px] font-medium"
                      >
                        Complete
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dispatch({ type: 'PUSH_TASK_TOMORROW', id: t.id });
                          showToast(`Pushed "${t.text}" to tomorrow`, 'warn');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-300 text-[11px] font-medium"
                      >
                        Push to Tomorrow
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          dispatch({ type: 'MOVE_TASK_STATUS', id: t.id, status: 'backlog' })
                        }
                        className="app-btn-secondary px-2.5 py-1 text-[11px]"
                      >
                        Move to Inbox
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Step 2: Execution Score & Emotional Energy Wave */}
          <div className="bento-card p-6 space-y-4">
            <div>
              <span className="text-xs font-mono text-[#22C55E]">Step 2 of 3</span>
              <h2 className="text-lg font-bold text-white">Daily Scores &amp; Reflection</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-zinc-400">Execution Score</span>
                  <span className="font-mono text-[#22C55E] font-semibold">{execScore}/10</span>
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setExecScore(n)}
                      className={cn(
                        'py-2 rounded-lg text-xs font-mono transition-colors',
                        execScore === n
                          ? 'bg-[#22C55E] text-[#05120A] font-bold'
                          : 'bg-[#0A0C0B] border border-white/[0.06] text-zinc-400 hover:text-white'
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="text-zinc-400">Emotional Energy Wave</span>
                  <span className="font-mono text-purple-400 font-semibold">{energyWave}/10</span>
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setEnergyWave(n)}
                      className={cn(
                        'py-2 rounded-lg text-xs font-mono transition-colors',
                        energyWave === n
                          ? 'bg-purple-500 text-white font-bold'
                          : 'bg-[#0A0C0B] border border-white/[0.06] text-zinc-400 hover:text-white'
                      )}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label htmlFor="shutdown-win" className="block text-xs text-zinc-400 mb-1">
                  Daily Win
                </label>
                <input
                  id="shutdown-win"
                  type="text"
                  value={dailyWin}
                  onChange={(e) => setDailyWin(e.target.value)}
                  placeholder="Best completed move today..."
                  className="w-full bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-[#22C55E]/50"
                />
              </div>
              <div>
                <label htmlFor="shutdown-snag" className="block text-xs text-zinc-400 mb-1">
                  Daily Snag
                </label>
                <input
                  id="shutdown-snag"
                  type="text"
                  value={dailySnag}
                  onChange={(e) => setDailySnag(e.target.value)}
                  placeholder="What slowed you down or drained focus..."
                  className="w-full bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-amber-400/50"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  dispatch({
                    type: 'SAVE_SHUTDOWN_LOG',
                    executionScore: execScore,
                    energyWave,
                    win: dailyWin,
                    snag: dailySnag,
                  });
                  showToast('Evening close-out scores logged', 'success');
                }}
                className="app-btn-secondary px-4 py-2 text-xs"
              >
                Save Daily Reflection
              </button>
            </div>
          </div>

          {/* Step 3: Lock Tomorrow's Top 3 */}
          <div className="bento-card p-6 space-y-4">
            <div>
              <span className="text-xs font-mono text-blue-400">Step 3 of 3</span>
              <h2 className="text-lg font-bold text-white">Lock Tomorrow&apos;s Top 3</h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Decide tonight so tomorrow starts without decision fatigue.
              </p>
            </div>

            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-2.5">
                  <span className="text-xs font-mono text-zinc-500 w-6">#{i + 1}</span>
                  <input
                    type="text"
                    value={tomorrowDraft[i] ?? ''}
                    onChange={(e) =>
                      setTomorrowDraft((prev) => {
                        const next = [...prev];
                        next[i] = e.target.value;
                        return next;
                      })
                    }
                    placeholder={`Tomorrow priority #${i + 1}...`}
                    className="flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3.5 py-2 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-[#22C55E]/50"
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'SET_TOMORROW_TOP3', titles: tomorrowDraft });
                  dispatch({
                    type: 'SAVE_SHUTDOWN_LOG',
                    executionScore: execScore,
                    energyWave,
                    win: dailyWin,
                    snag: dailySnag,
                  });
                  soundEffects.playSuccessChord();
                  setShutdownSweepKey((k) => k + 1);
                  showToast('All open loops closed — rest well.', 'success');
                }}
                className="obsidian-btn-primary min-h-[44px] px-6 text-sm cursor-pointer"
              >
                Complete Evening Shutdown
              </button>
            </div>
          </div>
        </motion.section>
      )}
      </AnimatePresence>
    </div>
  );
};
