import type {
  DailyLogSnapshot,
  HabitFrequency,
  LifeOSState,
  PlanItem,
  TaskCompletionEntry,
  TaskItem,
  TaskRecurrence,
} from '../types/lifeos';
import { createId, formatHourCompact } from '../lib/utils';

const WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

/**
 * Returns strict LOCAL calendar date key YYYY-MM-DD (never UTC toISOString),
 * preventing midnight/timezone shift bugs in IST and other non-UTC zones.
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses YYYY-MM-DD cleanly into a local Date at midnight 00:00:00.
 */
export function parseLocalDateKey(dateKey: string): Date {
  const [yStr, mStr, dStr] = dateKey.split('-');
  const y = Number.parseInt(yStr ?? '', 10);
  const m = Number.parseInt(mStr ?? '', 10);
  const d = Number.parseInt(dStr ?? '', 10);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
  return new Date(y, m - 1, d);
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseLocalDateKey(dateKey);
  dt.setDate(dt.getDate() + deltaDays);
  return getLocalDateKey(dt);
}

export function diffDateKeys(fromKey: string, toKey: string): number {
  const a = parseLocalDateKey(fromKey).getTime();
  const b = parseLocalDateKey(toKey).getTime();
  return Math.round((b - a) / 86400000);
}

/** Returns 0 = Monday .. 6 = Sunday for any local YYYY-MM-DD key. */
export function getWeekdayIndex(dateKey: string): number {
  const jsDay = parseLocalDateKey(dateKey).getDay(); // 0=Sun..6=Sat
  return jsDay === 0 ? 6 : jsDay - 1;
}

export function isScheduleDueOnDate(
  rule: TaskRecurrence | HabitFrequency | string | undefined,
  dateKey: string
): boolean {
  if (!rule || rule === 'none') return false;
  if (rule === 'daily') return true;
  const weekday = getWeekdayIndex(dateKey); // 0=Mon..4=Fri, 5..6=Sat/Sun
  if (rule === 'weekdays') return weekday <= 4;
  if (rule === 'weekends') return weekday >= 5;
  return false;
}

/** Derives a 7-day boolean window [dateKey-6 .. dateKey] from completedDates. */
export function deriveHabitWeekStreak(completedDates: string[], anchorDateKey: string): boolean[] {
  const set = new Set(completedDates);
  return Array.from({ length: 7 }, (_, i) => set.has(shiftDateKey(anchorDateKey, i - 6)));
}

/** Calculates day index in 365-day Year in Pixels array (Jan 1 = 0 .. Dec 31 = 364). */
function getDayOfYearIndex(dateKey: string): number {
  const d = parseLocalDateKey(dateKey);
  const start = new Date(d.getFullYear(), 0, 1);
  const diff = Math.floor((d.getTime() - start.getTime()) / 86400000);
  return Math.max(0, Math.min(364, diff));
}

export function calculateTaskXpEstimate(task: TaskItem): number {
  const priBonus =
    task.priority === 'urgent' ? 20 : task.priority === 'high' ? 14 : task.priority === 'medium' ? 10 : 6;
  const durBonus = task.estimateMin ? Math.min(20, Math.round(task.estimateMin / 6)) : 5;
  return Math.max(10, Math.min(40, priBonus + durBonus));
}

/** Builds an immutable daily log snapshot for `snapshotDateKey` before resetting today counters. */
export function buildDailySnapshot(state: LifeOSState, snapshotDateKey: string): DailyLogSnapshot {
  const mlPerGlass = state.profile.targets.waterMlPerGlass || 250;
  const waterGoalGlasses = Math.max(1, state.profile.targets.water);
  const waterMl = state.today.water * mlPerGlass;
  const waterTargetMl = waterGoalGlasses * mlPerGlass;
  const waterGoalMet = state.today.water >= waterGoalGlasses;

  const filledTop3 = state.today.top3.filter((t) => t.text.trim().length > 0);
  const top3Done = filledTop3.filter((t) => t.done).length;
  const standalonePlan = state.today.plan.filter((p) => !p.taskId);
  const planDone = standalonePlan.filter((p) => p.done).length;

  const dueTasks = state.tasks.filter((t) => {
    if (t.completedDate === snapshotDateKey) return true;
    if (state.today.plan.some(p => p.taskId === t.id)) return true;
    if (t.scheduledDate === snapshotDateKey) return true;
    if (t.dueDate === snapshotDateKey) return true;
    return isScheduleDueOnDate(t.recurrence, snapshotDateKey);
  });
  const dueTasksCompleted = dueTasks.filter(
    (t) => t.done && (!t.completedDate || t.completedDate === snapshotDateKey)
  ).length;

  const tasksPlanned = filledTop3.length + standalonePlan.length + dueTasks.length;
  const tasksCompleted = top3Done + planDone + dueTasksCompleted;
  const taskCompletionPct =
    tasksPlanned > 0 ? Math.min(100, Math.round((tasksCompleted / tasksPlanned) * 100)) : 0;

  const dueHabits = state.today.habits.filter((h) =>
    isScheduleDueOnDate(h.frequency ?? 'daily', snapshotDateKey)
  );
  const habitsDue = dueHabits.length;
  const habitsCompleted = dueHabits.filter((h) =>
    h.completedDates.length > 0 ? h.completedDates.includes(snapshotDateKey) : Boolean(h.streak[6])
  ).length;
  const habitCompletionPct =
    habitsDue > 0 ? Math.round((habitsCompleted / habitsDue) * 100) : 0;

  const focusMinutes = state.today.focusHistory
    .filter((f) => f.date === snapshotDateKey)
    .reduce((sum, f) => sum + f.minutes, 0);

  const timedTasks = state.tasks.filter(
    (t) =>
      (t.estimateMin ?? 0) > 0 &&
      (t.actualMinutes ?? 0) > 0 &&
      (t.completedDate === snapshotDateKey || t.scheduledDate === snapshotDateKey)
  );
  let timeAccuracyPct: number | null = null;
  if (timedTasks.length > 0) {
    const est = timedTasks.reduce((a, t) => a + (t.estimateMin ?? 0), 0);
    const act = timedTasks.reduce((a, t) => a + (t.actualMinutes ?? 0), 0);
    if (est > 0 && act > 0) {
      timeAccuracyPct = Math.round((Math.min(est, act) / Math.max(est, act)) * 100);
    }
  }

  const shutdownLog = (state.today.shutdownLogs ?? []).find((l) => l.date === snapshotDateKey);
  const executionScore = shutdownLog?.executionScore ?? state.today.dailyExecutionScore ?? null;
  const emotionalWave = shutdownLog?.energyWave ?? state.today.dailyEmotionalWave ?? null;

  const weekdaySlot = getWeekdayIndex(snapshotDateKey);
  const slot = state.today.sleep.days[weekdaySlot];
  const sleepFromSlots = state.today.dailySleepHrs ?? (slot > 0 ? slot : null);

  const journalNotes = state.today.journal
    .filter((j) => j.isoDate === snapshotDateKey)
    .map((j) => j.text.trim())
    .filter(Boolean);

  return {
    date: snapshotDateKey,
    tasksCompleted,
    tasksPlanned,
    taskCompletionPct,
    habitsCompleted,
    habitsDue,
    habitCompletionPct,
    waterMl,
    waterGlasses: state.today.water,
    waterTargetMl,
    waterGoalMet,
    focusMinutes,
    timeAccuracyPct,
    executionScore,
    emotionalWave,
    mood: state.today.checkin.mood,
    sleepHrs: sleepFromSlots,
    moveMin: state.today.move,
    readingPages: state.today.reading.pagesToday,
    morningGratitude: state.today.morningCheckin?.gratitude?.trim() || undefined,
    oneLineADay: journalNotes.length > 0 ? journalNotes.join(' · ') : undefined,
    dailyWin: shutdownLog?.win?.trim() || undefined,
    dailySnag: shutdownLog?.snag?.trim() || undefined,
  };
}

export interface RolloverResult {
  state: LifeOSState;
  rolledOver: boolean;
  previousDate: string;
  newDate: string;
}

/**
 * Deterministically archives `lastActiveDate` into `dailyLogs`,
 * updates streaks, resets daily trackers, promotes Tomorrow's Top 3,
 * resets recurring daily tasks cleanly, marks unfinished yesterday tasks
 * with rolloverCount += 1 (idempotent per day), and populates today's weekday schedule.
 */
export function runDailyRollover(
  state: LifeOSState,
  targetTodayKey: string = getLocalDateKey(),
  force = false
): RolloverResult {
  const prevDate = state.lastActiveDate || state.today.dateKey || targetTodayKey;

  if (!force && prevDate >= targetTodayKey) {
    if (state.lastActiveDate === targetTodayKey && state.today.dateKey === targetTodayKey) {
      return { state, rolledOver: false, previousDate: prevDate, newDate: targetTodayKey };
    }
    return {
      state: {
        ...state,
        lastActiveDate: targetTodayKey,
        today: { ...state.today, dateKey: targetTodayKey },
      },
      rolledOver: false,
      previousDate: prevDate,
      newDate: targetTodayKey,
    };
  }

  const nowIso = new Date().toISOString();
  const daysElapsed = Math.max(1, diffDateKeys(prevDate, targetTodayKey));
  const todayWeekdayIdx = getWeekdayIndex(targetTodayKey);
  const todayWeekdayKey = WEEKDAY_KEYS[todayWeekdayIdx] ?? 'mon';

  // 1. Archive yesterday's snapshot
  const snapshot = buildDailySnapshot(state, prevDate);
  const nextDailyLogs: Record<string, DailyLogSnapshot> = {
    ...(state.dailyLogs ?? {}),
    [prevDate]: snapshot,
  };

  // Update Year in Pixels intensity for archived day cleanly from real snapshot score
  const nextPixels = [...state.year2027.pixels];
  if (
    snapshot.tasksCompleted > 0 ||
    snapshot.habitsCompleted > 0 ||
    snapshot.waterGoalMet ||
    snapshot.focusMinutes > 0 ||
    snapshot.executionScore !== null
  ) {
    const composite =
      snapshot.taskCompletionPct * 0.45 +
      snapshot.habitCompletionPct * 0.35 +
      (snapshot.waterGoalMet ? 20 : 0);
    const level = composite >= 80 ? 4 : composite >= 55 ? 3 : composite >= 30 ? 2 : 1;
    const pixelIdx = getDayOfYearIndex(prevDate);
    nextPixels[pixelIdx] = Math.max(nextPixels[pixelIdx] ?? 0, level);
  }

  // 2. Roll over tasks & preserve taskCompletionHistory
  const nextCompletionHistory: TaskCompletionEntry[] = [...(state.taskCompletionHistory ?? [])];
  const nextTasks: TaskItem[] = state.tasks.map((task) => {
    const rec = task.recurrence ?? 'none';

    if (rec !== 'none') {
      if (task.done) {
        const compDate = task.completedDate || prevDate;
        const alreadyLogged = nextCompletionHistory.some(
          (e) => e.taskId === task.id && e.date === compDate
        );
        if (!alreadyLogged) {
          nextCompletionHistory.unshift({
            id: createId('tch'),
            taskId: task.id,
            text: task.text,
            date: compDate,
            completedAt: task.completedAt ?? nowIso,
            skillId: task.skillId,
            goalId: task.goalId,
            project: task.project,
            xpAwarded: task.xpValue ?? calculateTaskXpEstimate(task),
          });
        }
      }

      const dueToday = isScheduleDueOnDate(rec, targetTodayKey);
      return {
        ...task,
        done: false,
        status: dueToday ? 'todo' : 'backlog',
        completedAt: undefined,
        completedDate: undefined,
        scheduledDate: dueToday ? targetTodayKey : undefined,
        subtasks: task.subtasks.map((st) => ({ ...st, done: false })),
      };
    }

    // One-off task completed on a previous day -> keep archived as completed
    if (task.done) {
      return {
        ...task,
        completedDate: task.completedDate ?? prevDate,
      };
    }

    // One-off task scheduled on or before prevDate & unfinished -> carry forward with amber rolloverCount
    if (task.scheduledDate && task.scheduledDate > prevDate) return task;
    const isDueOnOrBeforePrev =
      (task.scheduledDate && task.scheduledDate <= prevDate) ||
      (task.dueDate && task.dueDate <= prevDate) ||
      task.status === 'in_progress';

    if (isDueOnOrBeforePrev && task.lastRolloverDate !== targetTodayKey) {
      return {
        ...task,
        rolloverCount: (task.rolloverCount ?? 0) + 1,
        lastRolloverDate: targetTodayKey,
        rolledOverFromDate: prevDate,
        scheduledDate: targetTodayKey,
      };
    }

    return task;
  });

  // 3. Re-sync date-indexed habits for targetTodayKey
  const nextHabits = state.today.habits.map((habit) => {
    const completedDates = Array.isArray(habit.completedDates) ? [...habit.completedDates] : [];
    // Ensure legacy boolean yesterday checked is mirrored if completedDates had omitted it
    if (habit.streak[6] && !completedDates.includes(prevDate)) {
      completedDates.push(prevDate);
    }
    return {
      ...habit,
      completedDates: Array.from(new Set(completedDates)).sort(),
      streak: deriveHabitWeekStreak(completedDates, targetTodayKey),
    };
  });

  // 4. Water streak rollover
  let nextWaterStreak = state.today.waterStreak;
  if (daysElapsed > 1 || !snapshot.waterGoalMet) {
    nextWaterStreak = 0;
  } else if (snapshot.waterGoalMet && state.today.lastWaterGoalDate !== prevDate) {
    nextWaterStreak += 1;
  }

  // 5. Promote Tomorrow's Top 3 if set during Evening Shutdown
  const pendingTomorrow = (state.today.tomorrowTop3 ?? []).map((t) => t.trim());
  const hasTomorrowLocked = pendingTomorrow.some((t) => t.length > 0);
  const nextTop3 = [0, 1, 2].map((idx) => ({
    id: state.today.top3[idx]?.id ?? `t${idx + 1}`,
    text: hasTomorrowLocked ? pendingTomorrow[idx] ?? '' : '',
    done: false,
  }));

  // 6. Auto-load today's time blocks from matching weekday template OR Week Planner blocks
  const templateBlocks = state.weeklyTemplate?.[todayWeekdayKey] ?? [];
  const nextTodayPlan: PlanItem[] = [
    ...templateBlocks.map(b => ({...b,id:createId('p'),done:false})),
    ...state.week.blocks
      .filter(b => {
        if (b.day !== todayWeekdayIdx || (b.scheduledDate && b.scheduledDate !== targetTodayKey)) return false;
        if (!b.taskId) return !templateBlocks.length;
        return !templateBlocks.some(t => t.taskId === b.taskId);
      })
      .map(b => ({
        id:createId('p'), taskId:b.taskId, time:formatHourCompact(b.startHour), hour:b.startHour,
        duration:Number.isInteger(b.duration) ? b.duration + 'h' : Math.round(b.duration * 60) + 'm',
        title:b.title, category:b.category,
        done:!!nextTasks.find(t => t.id === b.taskId)?.done,
      })),
  ].sort((a,b) => a.hour - b.hour);

  // 7. Reset reading pagesWeek cleanly if crossing into a new Mon..Sun week
  const prevWeekdayIdx = getWeekdayIndex(prevDate);
  const crossedNewWeek = daysElapsed >= 7 || todayWeekdayIdx < prevWeekdayIdx;
  const nextSleepDays = crossedNewWeek ? [0, 0, 0, 0, 0, 0, 0] : [...state.today.sleep.days];
  nextSleepDays[todayWeekdayIdx] = 0;

  const rolledState: LifeOSState = {
    ...state,
    meta: {
      ...state.meta,
      updatedAt: nowIso,
    },
    lastActiveDate: targetTodayKey,
    dailyLogs: nextDailyLogs,
    taskCompletionHistory: nextCompletionHistory,
    tasks: nextTasks,
    year2027: {
      ...state.year2027,
      pixels: nextPixels,
    },
    today: {
      ...state.today,
      dateKey: targetTodayKey,
      top3: nextTop3,
      tomorrowTop3: ['', '', ''],
      plan: nextTodayPlan,
      water: 0,
      waterHistory: [],
      waterStreak: nextWaterStreak,
      lastWaterGoalDate: snapshot.waterGoalMet ? prevDate : state.today.lastWaterGoalDate,
      sleep: {
        days: nextSleepDays,
        selectedIndex: todayWeekdayIdx,
      },
      dailySleepHrs: null,
      move: 0,
      steps: 0,
      habits: nextHabits,
      reading: {
        ...state.today.reading,
        pagesToday: 0,
        pagesWeek: crossedNewWeek ? 0 : state.today.reading.pagesWeek,
      },
      checkin: {
        mood: 3,
        energy: 3,
      },
      morningStartupCompleted: false,
      eveningShutdownCompleted: false,
      dailyExecutionScore: null,
      dailyEmotionalWave: null,
      morningCheckin: {
        gratitude: '',
        winMove: '',
      },
    },
  };

  return {
    state: rolledState,
    rolledOver: true,
    previousDate: prevDate,
    newDate: targetTodayKey,
  };
}
