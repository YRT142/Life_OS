import type { DailyLogSnapshot, LifeOSState, ShutdownLogEntry, TaskCategory, TaskItem } from '../types/lifeos';
import { getLocalDateKey, shiftDateKey } from '../utils/dailyRollover';

export interface TripleRingScores {
  tasks: number; // 0..100
  habits: number; // 0..100
  health: number; // 0..100
  pulse: number; // 0..100 composite
  statusLabel: string;
}

export function calculateTripleRings(state: LifeOSState): TripleRingScores {
  const { top3, plan, habits, water, move, reading } = state.today;
  const { targets } = state.profile;
  const todayKey = getLocalDateKey();

  const filledTop3 = top3.filter((t) => t.text.trim().length > 0);
  const top3Score =
    filledTop3.length > 0 ? filledTop3.filter((t) => t.done).length / filledTop3.length : 0;

  const planScore = plan.length > 0 ? plan.filter((p) => p.done).length / plan.length : 0;

  const taskDenom = (filledTop3.length > 0 ? 1 : 0) + (plan.length > 0 ? 1 : 0);
  const tasksRatio =
    taskDenom > 0
      ? ((filledTop3.length > 0 ? top3Score : 0) + (plan.length > 0 ? planScore : 0)) / taskDenom
      : 0;

  const habitsRatio =
    habits.length > 0
      ? habits.filter((h) =>
          h.completedDates.length > 0 ? h.completedDates.includes(todayKey) : h.streak[6]
        ).length / habits.length
      : 0;

  const waterRatio = Math.min(1, water / Math.max(1, targets.water));
  const moveRatio = Math.min(1, move / Math.max(1, targets.move));
  const readRatio = Math.min(1, reading.pagesToday / Math.max(1, targets.reading));
  const healthRatio = (waterRatio + moveRatio + readRatio) / 3;

  const pulse = Math.round(tasksRatio * 45 + habitsRatio * 25 + healthRatio * 30);

  const statusLabel =
    pulse >= 85
      ? 'Peak Output'
      : pulse >= 55
        ? 'On Track'
        : pulse >= 25
          ? 'Building Momentum'
          : 'Fresh Start';

  return {
    tasks: Math.round(tasksRatio * 100),
    habits: Math.round(habitsRatio * 100),
    health: Math.round(healthRatio * 100),
    pulse,
    statusLabel,
  };
}

export interface CategoryBreakdownItem {
  category: TaskCategory;
  label: string;
  hours: number;
  tasks: number;
  color: string;
}

export function getCategoryBreakdown(state: LifeOSState): CategoryBreakdownItem[] {
  const colors: Record<TaskCategory, string> = {
    deep: '#22C55E',
    health: '#38BDF8',
    personal: '#F59E0B',
    admin: '#A855F7',
  };
  const labels: Record<TaskCategory, string> = {
    deep: 'Deep Work',
    health: 'Health',
    personal: 'Personal',
    admin: 'Admin',
  };

  return (['deep', 'health', 'personal', 'admin'] as TaskCategory[]).map((cat) => ({
    category: cat,
    label: labels[cat],
    hours: state.week.blocks
      .filter((b) => b.category === cat)
      .reduce((acc, b) => acc + b.duration, 0),
    tasks: state.tasks.filter((t) => t.category === cat).length,
    color: colors[cat],
  }));
}

export function getHabitConsistencyPct(state: LifeOSState): number {
  const { habits } = state.today;
  if (habits.length === 0) return 0;
  const withStrength = habits.filter((h) => typeof h.behaviorStrength === 'number');
  if (withStrength.length === habits.length) {
    return Math.round(
      withStrength.reduce((acc, h) => acc + (h.behaviorStrength ?? 0), 0) / habits.length
    );
  }
  const totalSlots = habits.length * 7;
  const checked = habits.reduce((acc, h) => acc + h.streak.filter(Boolean).length, 0);
  return Math.round((checked / totalSlots) * 100);
}

export interface HydrationDayPoint {
  date: string;
  label: string;
  waterMl: number;
  targetMl: number;
  met: boolean;
}

export function get7DayHydrationSeries(state: LifeOSState): HydrationDayPoint[] {
  const todayKey = getLocalDateKey();
  const mlPerGlass = state.profile.targets.waterMlPerGlass || 250;
  const fallbackTarget = (state.profile.targets.water || 8) * mlPerGlass;

  return Array.from({ length: 7 }, (_, idx) => {
    const dKey = shiftDateKey(todayKey, idx - 6);
    const snap = state.dailyLogs?.[dKey];
    const [y, m, d] = dKey.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const label = dt.toLocaleDateString('en-US', { weekday: 'short' });

    if (idx === 6) {
      const liveWaterMl = state.today.water * mlPerGlass;
      return {
        date: dKey,
        label: 'Today',
        waterMl: liveWaterMl,
        targetMl: fallbackTarget,
        met: liveWaterMl >= fallbackTarget,
      };
    }

    return {
      date: dKey,
      label,
      waterMl: snap?.waterMl ?? 0,
      targetMl: snap?.waterTargetMl ?? fallbackTarget,
      met: snap?.waterGoalMet ?? false,
    };
  });
}

export function getRecentDailyLogs(state: LifeOSState, count = 7): DailyLogSnapshot[] {
  return Object.values(state.dailyLogs ?? {})
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-count);
}

export interface WeeklyPerformanceReview {
  habitConsistencyPct: number;
  avgExecutionScore: number | null;
  avgEnergyWave: number | null;
  timeAccuracyPct: number | null;
  chargingHours: number;
  drainingHours: number;
  untaggedHours: number;
  chronicRolloverTasks: TaskItem[];
  shutdownHistory: ShutdownLogEntry[];
  focusSessionsCount: number;
  focusTotalMinutes: number;
  activeProjects: string[];
  tasksCompletedCount: number;
  tasksOpenCount: number;
}

export function getWeeklyPerformanceReview(state: LifeOSState): WeeklyPerformanceReview {
  const habitConsistencyPct = getHabitConsistencyPct(state);
  const dailySnapshots = getRecentDailyLogs(state, 7);

  // Combine archived shutdown logs + dailyLog snapshots cleanly
  const byDateShutdown = new Map<string, ShutdownLogEntry>();
  for (const l of state.today.shutdownLogs ?? []) {
    byDateShutdown.set(l.date, l);
  }
  for (const snap of dailySnapshots) {
    if (snap.executionScore !== null && !byDateShutdown.has(snap.date)) {
      byDateShutdown.set(snap.date, {
        date: snap.date,
        executionScore: snap.executionScore,
        energyWave: snap.emotionalWave ?? 7,
        win: snap.dailyWin ?? '',
        snag: snap.dailySnag ?? '',
      });
    }
  }
  const shutdownHistory = Array.from(byDateShutdown.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-7);

  const avgExecutionScore =
    shutdownHistory.length > 0
      ? Number(
          (
            shutdownHistory.reduce((acc, item) => acc + item.executionScore, 0) /
            shutdownHistory.length
          ).toFixed(1)
        )
      : null;

  const avgEnergyWave =
    shutdownHistory.length > 0
      ? Number(
          (
            shutdownHistory.reduce((acc, item) => acc + item.energyWave, 0) /
            shutdownHistory.length
          ).toFixed(1)
        )
      : null;

  // Time Accuracy % strictly from tasks that have both estimateMin & actualMinutes > 0
  const trackedTasks = state.tasks.filter(
    (t) => (t.estimateMin ?? 0) > 0 && (t.actualMinutes ?? 0) > 0
  );
  let timeAccuracyPct: number | null = null;
  if (trackedTasks.length > 0) {
    const estTotal = trackedTasks.reduce((acc, t) => acc + (t.estimateMin ?? 0), 0);
    const actTotal = trackedTasks.reduce((acc, t) => acc + (t.actualMinutes ?? 0), 0);
    if (estTotal > 0 && actTotal > 0) {
      const accuracy = Math.min(estTotal, actTotal) / Math.max(estTotal, actTotal);
      timeAccuracyPct = Math.round(accuracy * 100);
    }
  }

  let chargingMin = 0;
  let drainingMin = 0;
  let untaggedMin = 0;
  for (const t of state.tasks) {
    const mins = (t.actualMinutes ?? 0) > 0 ? t.actualMinutes! : t.estimateMin ?? 30;
    if (t.energy === 'charging') chargingMin += mins;
    else if (t.energy === 'draining') drainingMin += mins;
    else untaggedMin += mins;
  }

  const chronicRolloverTasks = state.tasks.filter(
    (t) => !t.done && (t.rolloverCount ?? 0) >= 2
  );

  const projectSet = new Set<string>();
  for (const t of state.tasks) {
    if (!t.done && t.project?.trim()) {
      projectSet.add(t.project.trim());
    }
  }

  return {
    habitConsistencyPct,
    avgExecutionScore,
    avgEnergyWave,
    timeAccuracyPct,
    chargingHours: Number((chargingMin / 60).toFixed(1)),
    drainingHours: Number((drainingMin / 60).toFixed(1)),
    untaggedHours: Number((untaggedMin / 60).toFixed(1)),
    chronicRolloverTasks,
    shutdownHistory,
    focusSessionsCount: state.today.focusHistory.length,
    focusTotalMinutes: state.profile.focusMinutes,
    activeProjects: Array.from(projectSet),
    tasksCompletedCount: state.tasks.filter((t) => t.done).length,
    tasksOpenCount: state.tasks.filter((t) => !t.done).length,
  };
}

export function buildWeeklyAuditPrompt(state: LifeOSState): string {
  const review = getWeeklyPerformanceReview(state);
  const rolloverLines =
    review.chronicRolloverTasks.length > 0
      ? review.chronicRolloverTasks
          .map((t) => `- "${t.text}" (pushed ${t.rolloverCount ?? 0}x)`)
          .join('\n')
      : '- None';

  const latestLogs =
    review.shutdownHistory.length > 0
      ? review.shutdownHistory
          .slice(-5)
          .map(
            (l) =>
              `- ${l.date}: Execution ${l.executionScore}/10, Energy ${l.energyWave}/10 | Win: ${l.win || '—'} | Snag: ${l.snag || '—'}`
          )
          .join('\n')
      : '- No shutdown logs recorded yet';

  return `Act as my Principal Performance Strategist. Audit my real 7-day Life OS metrics below and give me 3 blunt adjustments for next week:

Weekly Intention: ${state.today.weeklyIntention || 'Not set'}
2027 North Star: ${state.year2027.northStar || 'Not set'} (${state.year2027.theme})

Real Logged Metrics:
- Habit consistency (7d): ${review.habitConsistencyPct}%
- Avg Execution Score: ${review.avgExecutionScore !== null ? `${review.avgExecutionScore}/10` : 'No shutdown logs yet'}
- Avg Emotional Energy Wave: ${review.avgEnergyWave !== null ? `${review.avgEnergyWave}/10` : 'No shutdown logs yet'}
- Time Estimate Accuracy: ${review.timeAccuracyPct !== null ? `${review.timeAccuracyPct}%` : 'No timed focus sessions yet'}
- Energy Split: ${review.chargingHours}h Charging vs ${review.drainingHours}h Draining (${review.untaggedHours}h untagged)
- Focus Room Total Logged: ${review.focusTotalMinutes} min across ${review.focusSessionsCount} sessions
- Active Projects (${review.activeProjects.length}): ${review.activeProjects.join(', ') || 'None'}

Chronic Rollover Tasks (pushed 2+ times):
${rolloverLines}

Recent Shutdown Notes:
${latestLogs}

Give me:
1. One bottleneck hurting my momentum most right now
2. Which draining or rolled-over tasks to Delegate, Replace, or Delete
3. A sharper Weekly Intention + Top 3 focus blocks for tomorrow.`;
}
