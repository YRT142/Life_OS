import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  ListTodo,
  Moon,
  PenLine,
  Play,
  Plus,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { calculateTripleRings } from '../../lib/analytics';
import { parseBrainDump, parseSinglePlanInput } from '../../lib/nlp';
import { WaterTracker3D } from '../ui/WaterTracker3D';
import { createId, cn } from '../../lib/utils';

const MOOD_LABELS = ['Rough', 'Low', 'Okay', 'Good', 'Great'];
const ENERGY_LABELS = ['Empty', 'Drained', 'Steady', 'High', 'Full'];
const DAY_INITIALS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const DAY_FULL = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

export const TodayView: React.FC = () => {
  const {
    state,
    dispatch,
    showToast,
    launchFocusForTask,
    openCopilotWithPrompt,
    openArchitectTab,
  } = useLifeOS();

  const [brainDump, setBrainDump] = useState('');
  const [planInput, setPlanInput] = useState('');
  const [habitInput, setHabitInput] = useState('');
  const [listInput, setListInput] = useState('');
  const [streakInput, setStreakInput] = useState('');
  const [journalInput, setJournalInput] = useState('');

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

  const rings = useMemo(() => calculateTripleRings(state), [state]);
  const nextTask = state.today.plan.find((p) => !p.done);
  const openTasks = state.tasks.filter((t) => !t.done);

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
    dispatch({ type: 'ADD_HABIT', name: habitInput });
    setHabitInput('');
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
        category: 'personal',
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

  // Triple concentric ring geometry
  const rOuter = 54;
  const rMid = 43;
  const rInner = 32;
  const cOuter = 2 * Math.PI * rOuter;
  const cMid = 2 * Math.PI * rMid;
  const cInner = 2 * Math.PI * rInner;

  return (
    <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4">
      {/* 1. HERO & COUNTDOWN CARD */}
      <div className="bento-card p-5 lg:col-span-5 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-16 -right-16 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-mono uppercase tracking-widest text-blue-400 mb-1 truncate">
              {greeting}, {state.profile.name}
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white font-mono tabular-nums">
              {dateBig}
            </h1>
            <div className="text-xs text-muted mt-1">{dateFull}</div>
          </div>
          <div className="text-right shrink-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11px] font-mono text-muted">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Next Up
            </span>
            <div className="mt-2 text-sm font-semibold text-white max-w-[160px] truncate">
              {nextTask ? nextTask.title : 'All clear today'}
            </div>
            <div className="text-xs font-mono text-blue-400">
              {nextTask ? `${nextTask.time} · ${nextTask.duration}` : 'Nice work'}
            </div>
          </div>
        </div>

        <div className="mt-5 pt-4 border-t border-white/[0.06]">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="text-muted">Countdown to 2027</span>
            <span className="font-mono font-semibold text-blue-400 tabular-nums">
              {diffDays === 0 ? 'Welcome to 2027!' : `${diffDays} days to 2027`}
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-700"
              style={{ width: `${pctYear.toFixed(1)}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2. TRIPLE ACTIVITY RINGS & DAILY PULSE */}
      <div className="bento-card p-5 lg:col-span-3 flex flex-col items-center justify-between">
        <div className="w-full flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            Daily Pulse
          </span>
          <span className="text-[11px] font-mono text-emerald-400">{rings.statusLabel}</span>
        </div>

        <div className="relative w-36 h-36 my-1 flex items-center justify-center">
          <svg
            className="w-full h-full -rotate-90"
            viewBox="0 0 132 132"
            role="img"
            aria-label={`Triple activity rings: Tasks ${rings.tasks}%, Habits ${rings.habits}%, Health ${rings.health}%`}
          >
            {/* Outer: Tasks */}
            <circle cx="66" cy="66" r={rOuter} fill="none" stroke="rgba(59,130,246,0.14)" strokeWidth="8.5" />
            <circle
              cx="66"
              cy="66"
              r={rOuter}
              fill="none"
              stroke="#3B82F6"
              strokeWidth="8.5"
              strokeLinecap="round"
              strokeDasharray={cOuter}
              strokeDashoffset={cOuter * (1 - rings.tasks / 100)}
              className="transition-all duration-700 ease-out"
              style={{ filter: 'drop-shadow(0 0 5px rgba(59,130,246,0.45))' }}
            />
            {/* Middle: Habits */}
            <circle cx="66" cy="66" r={rMid} fill="none" stroke="rgba(16,185,129,0.14)" strokeWidth="8.5" />
            <circle
              cx="66"
              cy="66"
              r={rMid}
              fill="none"
              stroke="#10B981"
              strokeWidth="8.5"
              strokeLinecap="round"
              strokeDasharray={cMid}
              strokeDashoffset={cMid * (1 - rings.habits / 100)}
              className="transition-all duration-700 ease-out"
              style={{ filter: 'drop-shadow(0 0 5px rgba(16,185,129,0.45))' }}
            />
            {/* Inner: Health/Vitals */}
            <circle cx="66" cy="66" r={rInner} fill="none" stroke="rgba(34,211,238,0.14)" strokeWidth="8.5" />
            <circle
              cx="66"
              cy="66"
              r={rInner}
              fill="none"
              stroke="#22D3EE"
              strokeWidth="8.5"
              strokeLinecap="round"
              strokeDasharray={cInner}
              strokeDashoffset={cInner * (1 - rings.health / 100)}
              className="transition-all duration-700 ease-out"
              style={{ filter: 'drop-shadow(0 0 5px rgba(34,211,238,0.45))' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-xl font-bold font-mono tabular-nums text-white">
              {rings.pulse}%
            </span>
            <span className="text-[9px] text-muted uppercase tracking-wider">Pulse</span>
          </div>
        </div>

        <div className="w-full grid grid-cols-3 gap-1 text-center text-[10px] font-mono">
          <div className="text-blue-400">T {rings.tasks}%</div>
          <div className="text-emerald-400">H {rings.habits}%</div>
          <div className="text-cyan-400">V {rings.health}%</div>
        </div>
      </div>

      {/* 3. CLEAR YOUR HEAD — SMART NLP BRAIN DUMP */}
      <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-blue-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              Clear Your Head
            </h2>
          </div>
          <span className="text-[10px] font-mono text-muted">NLP Auto-Sort</span>
        </div>
        <textarea
          rows={4}
          value={brainDump}
          onChange={(e) => setBrainDump(e.target.value)}
          placeholder={'dentist tue 4pm\ndeep work 9am 2h\nbuy groceries\ncall mom 6pm'}
          className="w-full flex-1 bg-[#090C12]/70 border border-white/[0.08] rounded-xl p-3 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/50 resize-none font-mono leading-relaxed"
        />
        <div className="flex items-center justify-between gap-2 mt-3">
          <span className="text-[11px] text-muted hidden sm:inline">Times → Plan/Week · Plain → Tasks</span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={() => openCopilotWithPrompt(brainDump)}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-200 text-xs font-semibold flex items-center gap-1.5 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Ask AI to Sort</span>
            </button>
            <button
              type="button"
              onClick={handleSortBrainDump}
              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-all shadow-lg shadow-blue-600/20"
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
            <Target className="w-4 h-4 text-amber-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              Top 3 Priorities
            </h2>
          </div>
          {allTop3Done && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono font-semibold">
              ALL 3 DONE
            </span>
          )}
        </div>
        <div className="space-y-2.5 flex-1">
          {state.today.top3.map((item, idx) => (
            <div
              key={item.id}
              className="flex items-center gap-3 p-2.5 rounded-xl bg-[#090C12]/60 border border-white/[0.06] hover:border-white/[0.12] transition-colors"
            >
              <button
                type="button"
                onClick={() => dispatch({ type: 'TOGGLE_TOP3', id: item.id })}
                aria-label={`Toggle priority ${idx + 1}`}
                className={cn(
                  'w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all',
                  item.done
                    ? 'bg-amber-500 border-amber-500 text-black'
                    : 'border-white/25 hover:border-amber-400'
                )}
              >
                {item.done ? (
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                ) : (
                  <span className="text-[10px] font-mono text-muted">{idx + 1}</span>
                )}
              </button>
              <input
                type="text"
                value={item.text}
                placeholder={`Priority #${idx + 1}...`}
                onChange={(e) => dispatch({ type: 'EDIT_TOP3', id: item.id, text: e.target.value })}
                className={cn(
                  'flex-1 min-w-0 bg-transparent text-xs sm:text-sm focus:outline-none placeholder-slate-600',
                  item.done ? 'task-done' : 'text-white'
                )}
              />
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => dispatch({ type: 'REORDER_TOP3', fromIndex: idx, toIndex: idx - 1 })}
                  aria-label={`Move priority ${idx + 1} up`}
                  className="p-1.5 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] disabled:opacity-25"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === state.today.top3.length - 1}
                  onClick={() => dispatch({ type: 'REORDER_TOP3', fromIndex: idx, toIndex: idx + 1 })}
                  aria-label={`Move priority ${idx + 1} down`}
                  className="p-1.5 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] disabled:opacity-25"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. TODAY'S PLAN */}
      <div className="bento-card p-5 lg:col-span-5 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              Today&apos;s Plan
            </h2>
          </div>
          <span className="text-[11px] font-mono text-muted tabular-nums">
            {planDone}/{state.today.plan.length}
          </span>
        </div>

        <div className="space-y-1.5 max-h-[240px] overflow-y-auto pr-1 flex-1">
          {state.today.plan.length === 0 ? (
            <div className="py-5 text-center space-y-2.5">
              <div className="text-xs text-muted italic">
                No blocks scheduled yet. Add one below like &quot;4pm Gym 60m&quot;.
              </div>
              <button
                type="button"
                onClick={openArchitectTab}
                className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Zap className="w-3.5 h-3.5 text-cyan-300" />
                <span>Architect Your Year &amp; Week</span>
              </button>
            </div>
          ) : (
            state.today.plan.map((p) => (
              <div
                key={p.id}
                className="group flex items-center gap-2.5 p-2 rounded-xl hover:bg-white/[0.04] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'TOGGLE_PLAN_ITEM', id: p.id })}
                  aria-label={`Toggle ${p.title}`}
                  className={cn(
                    'w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors',
                    p.done
                      ? 'bg-blue-500 border-blue-500 text-white'
                      : 'border-white/25 hover:border-blue-400'
                  )}
                >
                  {p.done && <Check className="w-3 h-3 stroke-[3]" />}
                </button>
                <span className="text-[11px] font-mono text-blue-400 w-14 shrink-0 tabular-nums">
                  {p.time}
                </span>
                <span
                  className={cn(
                    'text-xs sm:text-sm flex-1 truncate',
                    p.done ? 'task-done' : 'text-white'
                  )}
                >
                  {p.title}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-[10px] font-mono text-muted">
                  {p.duration}
                </span>
                <button
                  type="button"
                  onClick={() => launchFocusForTask(p.title)}
                  title="Start Focus Timer"
                  aria-label={`Focus on ${p.title}`}
                  className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 p-1 rounded-lg hover:bg-blue-500/20 text-blue-400 transition-opacity"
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
              </div>
            ))
          )}
        </div>

        <form onSubmit={handleAddPlan} className="mt-3 flex gap-2">
          <input
            type="text"
            value={planInput}
            onChange={(e) => setPlanInput(e.target.value)}
            placeholder="Add block: e.g. 4pm Gym 60m"
            className="flex-1 bg-[#090C12]/70 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/50"
          />
          <button
            type="submit"
            aria-label="Add plan block"
            className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-blue-600 text-white text-xs font-semibold transition-colors"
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
            <Moon className="w-4 h-4 text-indigo-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">Sleep</h2>
          </div>
          <span className="text-[11px] font-mono text-muted">
            7d avg: <strong className="text-indigo-300">{sleepAvg}h</strong>
          </span>
        </div>

        <div className="flex items-end justify-between my-2">
          <div>
            <div className="text-3xl font-bold font-mono tabular-nums text-white">
              {sleepDays[sleepSel].toFixed(1)}h
            </div>
            <div className="text-[11px] text-muted">Selected: {DAY_FULL[sleepSel]}</div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => dispatch({ type: 'ADJUST_SLEEP', delta: -0.5 })}
              className="px-2.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-mono text-white"
            >
              -0.5h
            </button>
            <button
              type="button"
              onClick={() => dispatch({ type: 'ADJUST_SLEEP', delta: 0.5 })}
              className="px-2.5 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-xs font-mono text-indigo-300"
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
                    'w-full rounded-t-md transition-all',
                    active
                      ? 'bg-indigo-400 shadow-[0_0_12px_rgba(129,140,248,0.5)]'
                      : hrs > 0
                        ? 'bg-white/[0.14] group-hover:bg-indigo-400/50'
                        : 'bg-white/[0.05]'
                  )}
                  style={{ height: `${hPct}%` }}
                />
                <span
                  className={cn(
                    'text-[10px] font-mono',
                    active ? 'text-indigo-300 font-bold' : 'text-muted'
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
            <Flame className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">Move</h2>
          </div>
          <span className="text-[11px] font-mono text-muted">Goal {moveGoal}m</span>
        </div>

        <div className="relative w-24 h-24 my-2 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="40" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="9" />
            <circle
              cx="50"
              cy="50"
              r="40"
              fill="none"
              stroke="#10B981"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={moveCirc}
              strokeDashoffset={moveCirc * (1 - moveRatio)}
              className="transition-all duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl font-bold font-mono tabular-nums text-white">
              {state.today.move}
            </span>
            <span className="text-[10px] text-muted">min</span>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1.5 w-full">
          {[-10, -5, 5, 10].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => dispatch({ type: 'UPDATE_MOVE', delta: d })}
              className={cn(
                'py-1.5 rounded-lg text-[11px] font-mono transition-colors',
                d > 0
                  ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300'
                  : 'bg-white/[0.04] hover:bg-white/[0.1] text-muted hover:text-white'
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
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">Habits</h2>
          </div>
          <span className="text-xs font-mono font-semibold text-emerald-400 tabular-nums">
            {habitsPct}%
          </span>
        </div>

        <div className="space-y-2 max-h-[185px] overflow-y-auto pr-1 flex-1">
          {state.today.habits.length === 0 ? (
            <div className="text-xs text-muted italic py-5 text-center">
              Add your first daily habit below.
            </div>
          ) : (
            state.today.habits.map((h) => (
              <div
                key={h.id}
                className="group flex items-center justify-between gap-2 p-2 rounded-xl bg-[#090C12]/50 border border-white/[0.05]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'TOGGLE_HABIT_DAY', id: h.id, dayIndex: 6 })}
                    aria-label={`Toggle ${h.name} today`}
                    className={cn(
                      'w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors',
                      h.streak[6]
                        ? 'bg-emerald-500 border-emerald-500 text-black'
                        : 'border-white/25 hover:border-emerald-400'
                    )}
                  >
                    {h.streak[6] && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                  <span
                    className={cn(
                      'text-xs sm:text-sm truncate',
                      h.streak[6] ? 'text-white' : 'text-slate-300'
                    )}
                  >
                    {h.name}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {h.streak.map((done, dIdx) => (
                    <button
                      key={dIdx}
                      type="button"
                      onClick={() => dispatch({ type: 'TOGGLE_HABIT_DAY', id: h.id, dayIndex: dIdx })}
                      title={`Toggle ${DAY_FULL[dIdx]}`}
                      className={cn(
                        'w-2.5 h-2.5 rounded-full transition-transform hover:scale-125',
                        done
                          ? 'bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.5)]'
                          : 'bg-white/[0.1]'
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
            ))
          )}
        </div>

        <form onSubmit={handleAddHabit} className="mt-3 flex gap-2">
          <input
            type="text"
            value={habitInput}
            onChange={(e) => setHabitInput(e.target.value)}
            placeholder="+ Add habit..."
            className="flex-1 bg-[#090C12]/70 border border-white/[0.08] rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-emerald-600 text-white text-xs font-semibold transition-colors"
          >
            Add
          </button>
        </form>
      </div>

      {/* 10. READING */}
      <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">Reading</h2>
          </div>
          <span className="text-[11px] font-mono text-muted">
            Week: <strong className="text-amber-300">{state.today.reading.pagesWeek}p</strong>
          </span>
        </div>

        <div className="my-2">
          <input
            type="text"
            value={state.today.reading.book}
            placeholder="Current book title..."
            onChange={(e) => dispatch({ type: 'UPDATE_BOOK_TITLE', book: e.target.value })}
            className="w-full bg-transparent text-base font-semibold text-white placeholder-slate-600 focus:outline-none border-b border-transparent focus:border-amber-400/50 pb-0.5"
          />
          <div className="flex items-center justify-between text-xs mt-2 mb-1.5">
            <span className="text-muted">Daily target</span>
            <span className="font-mono text-amber-400 tabular-nums">
              {state.today.reading.pagesToday} / {readGoal} pages
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500"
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
          <Activity className="w-4 h-4 text-blue-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
            Daily Check-In
          </h2>
        </div>

        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-muted">Mood</span>
              <span className="font-mono text-blue-400">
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
                    'py-2 rounded-lg text-xs font-mono font-semibold transition-all',
                    state.today.checkin.mood === n
                      ? 'bg-blue-500 text-white shadow-md shadow-blue-500/30'
                      : 'bg-white/[0.04] hover:bg-white/[0.09] text-muted'
                  )}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-muted">Energy</span>
              <span className="font-mono text-emerald-400">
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
                    'py-2 rounded-lg text-xs font-mono font-semibold transition-all',
                    state.today.checkin.energy === n
                      ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/30'
                      : 'bg-white/[0.04] hover:bg-white/[0.09] text-muted'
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
      <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -bottom-12 -right-12 w-36 h-36 bg-blue-500/15 rounded-full blur-2xl pointer-events-none" />
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted">
            2027 North Star
          </span>
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_VIEW', view: 'year2027' })}
            className="text-[11px] font-mono text-blue-400 hover:underline"
          >
            Open 2027 →
          </button>
        </div>
        <div className="my-2">
          <input
            type="text"
            value={state.year2027.theme}
            onChange={(e) => dispatch({ type: 'UPDATE_THEME', theme: e.target.value })}
            aria-label="2027 Theme Word"
            className="w-full bg-transparent text-3xl font-extrabold tracking-widest uppercase text-transparent bg-clip-text bg-gradient-to-r from-white via-blue-200 to-blue-400 focus:outline-none"
          />
          <input
            type="text"
            value={state.year2027.northStar}
            placeholder="Write your 2027 North Star goal..."
            onChange={(e) => dispatch({ type: 'UPDATE_NORTH_STAR', northStar: e.target.value })}
            className="w-full bg-transparent text-xs text-muted mt-1 focus:outline-none focus:text-white placeholder-slate-600 border-b border-transparent focus:border-blue-500/40 pb-0.5"
          />
        </div>
        <div className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">
          Synced with 2027 Dashboard
        </div>
      </div>

      {/* 12. THE LIST (UNSCHEDULED TO-DOS) */}
      <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <ListTodo className="w-4 h-4 text-blue-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">The List</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-muted">{openTasks.length} open</span>
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_VIEW', view: 'tasks' })}
              className="text-[10px] font-mono text-blue-400 hover:underline"
            >
              5 Views →
            </button>
          </div>
        </div>

        <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-1 flex-1">
          {state.tasks.length === 0 ? (
            <div className="text-xs text-muted italic py-5 text-center">
              Your inbox is clear. Add an unscheduled task below.
            </div>
          ) : (
            state.tasks.slice(0, 12).map((item) => (
              <div
                key={item.id}
                className="group flex items-center gap-2 p-2 rounded-xl hover:bg-white/[0.04] transition-colors"
              >
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'TOGGLE_TASK', id: item.id })}
                  aria-label={`Toggle ${item.text}`}
                  className={cn(
                    'w-4 h-4 rounded border flex items-center justify-center shrink-0',
                    item.done
                      ? 'bg-blue-500 border-blue-500 text-white'
                      : 'border-white/25 hover:border-blue-400'
                  )}
                >
                  {item.done && <Check className="w-3 h-3 stroke-[3]" />}
                </button>
                <span
                  className={cn(
                    'text-xs sm:text-sm flex-1 truncate',
                    item.done ? 'task-done' : 'text-white'
                  )}
                >
                  {item.text}
                </span>
                {!item.done && (
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'SCHEDULE_TASK_TODAY', id: item.id });
                      showToast(`Scheduled "${item.text}" at 4:00pm`, 'success');
                    }}
                    className="opacity-70 sm:opacity-0 sm:group-hover:opacity-100 px-2 py-0.5 rounded-md bg-blue-500/15 hover:bg-blue-500/30 text-blue-300 text-[10px] font-mono transition-opacity whitespace-nowrap"
                  >
                    Schedule →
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
            ))
          )}
        </div>

        <form onSubmit={handleAddTask} className="mt-3 flex gap-2">
          <input
            type="text"
            value={listInput}
            onChange={(e) => setListInput(e.target.value)}
            placeholder="Add unscheduled task..."
            className="flex-1 bg-[#090C12]/70 border border-white/[0.08] rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/50"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-blue-600 text-white text-xs font-semibold transition-colors"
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
            <div className="text-xs text-muted italic py-5 text-center">
              Track habits you&apos;re avoiding (e.g. No sugar).
            </div>
          ) : (
            state.today.streaks.map((s) => {
              const pct = Math.min(100, Math.round((s.days / Math.max(1, s.milestone)) * 100));
              return (
                <div
                  key={s.id}
                  className="group p-3 rounded-xl bg-[#090C12]/60 border border-white/[0.06]"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-medium text-white truncate">{s.name}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold font-mono text-rose-400 tabular-nums">
                        {s.days}d
                      </span>
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'DELETE_STREAK', id: s.id })}
                        aria-label={`Delete streak ${s.name}`}
                        className="opacity-0 group-hover:opacity-100 text-muted hover:text-rose-400 transition-opacity"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden mb-2.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono text-muted">
                      Milestone: {s.milestone}d
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => dispatch({ type: 'INC_STREAK', id: s.id })}
                        className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[10px] font-mono"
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
            className="flex-1 bg-[#090C12]/70 border border-white/[0.08] rounded-xl px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-rose-500/50"
          />
          <button
            type="submit"
            className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-rose-600 text-white text-xs font-semibold transition-colors"
          >
            Add
          </button>
        </form>
      </div>

      {/* 14. ONE LINE A DAY */}
      <div className="bento-card p-5 lg:col-span-4 flex flex-col justify-between">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <PenLine className="w-4 h-4 text-blue-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
              One Line a Day
            </h2>
          </div>
          <span className="text-[10px] font-mono text-muted">Micro-Journal</span>
        </div>

        <form onSubmit={handleAddJournal} className="mb-3 flex gap-2">
          <input
            type="text"
            value={journalInput}
            onChange={(e) => setJournalInput(e.target.value)}
            placeholder="One honest sentence about today..."
            className="flex-1 bg-[#090C12]/70 border border-white/[0.08] rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500/50"
          />
          <button
            type="submit"
            className="px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
          >
            Save
          </button>
        </form>

        <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1 flex-1">
          {state.today.journal.length === 0 ? (
            <div className="text-xs text-muted italic py-4 text-center">
              Your private reflections appear here.
            </div>
          ) : (
            state.today.journal.map((entry) => (
              <div
                key={entry.id}
                className="group p-2.5 rounded-xl bg-[#090C12]/50 border border-white/[0.05] relative"
              >
                <div className="flex items-center justify-between">
                  <div className="text-[10px] font-mono text-blue-400 mb-0.5">{entry.date}</div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'DELETE_JOURNAL', id: entry.id })}
                    aria-label="Delete journal entry"
                    className="opacity-0 group-hover:opacity-100 text-muted hover:text-rose-400 transition-opacity"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="text-xs text-slate-200 leading-relaxed">{entry.text}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
