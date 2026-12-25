import type {
  HabitFrequency,
  HabitItem,
  LifeOSState,
  LifeWheelPillar,
  SkillItem,
  TaskCategory,
  XpLedgerEntry,
  YearlyGoalItem,
} from '../types/lifeos';
import {
  buildDailySnapshot,
  calculateTaskXpEstimate,
  deriveHabitWeekStreak,
  diffDateKeys,
  getLocalDateKey,
  isScheduleDueOnDate,
  shiftDateKey,
} from './dailyRollover';

export const DEFAULT_SKILLS: Array<{
  id: string;
  name: string;
  category: TaskCategory;
  linkedIdentity: string;
}> = [
  {
    id: 'skill_deep_work',
    name: 'Deep Work',
    category: 'deep',
    linkedIdentity: 'I protect uninterrupted hours for high-leverage building.',
  },
  {
    id: 'skill_fitness',
    name: 'Fitness & Discipline',
    category: 'health',
    linkedIdentity: 'I train, move, and hydrate reliably every day.',
  },
  {
    id: 'skill_execution',
    name: 'Execution & Focus',
    category: 'deep',
    linkedIdentity: 'I close loops and finish what I commit to.',
  },
  {
    id: 'skill_learning',
    name: 'Learning & Craft',
    category: 'personal',
    linkedIdentity: 'I read, study, and compound my skills daily.',
  },
];

export function createStarterSkills(): SkillItem[] {
  return DEFAULT_SKILLS.map((s) => ({
    id: s.id,
    name: s.name,
    category: s.category,
    level: 1,
    xp: 0,
    xpInLevel: 0,
    targetXpForNextLevel: 100,
    linkedIdentity: s.linkedIdentity,
  }));
}

/**
 * Computes deterministic Skill level & level progress purely from total cumulative XP.
 * Level N requires N * 100 XP to advance (100, 200, 300, ...).
 */
export function computeSkillLevelFromXp(totalXp: number): {
  level: number;
  xp: number;
  xpInLevel: number;
  targetXpForNextLevel: number;
} {
  const safeXp = Math.max(0, Math.round(totalXp));
  let level = 1;
  let remaining = safeXp;
  while (remaining >= level * 100 && level < 99) {
    remaining -= level * 100;
    level += 1;
  }
  return {
    level,
    xp: safeXp,
    xpInLevel: remaining,
    targetXpForNextLevel: level * 100,
  };
}

export interface ComputedHabitMetrics {
  completedDates: string[];
  streak: boolean[];
  currentStreak: number;
  bestStreak: number;
  behaviorStrength: number; // 0..100
  neverMissTwice: boolean;
}

/**
 * Computes real streak, bestStreak, weighted 21-day behavior strength,
 * 7-day rolling booleans, and Never-Miss-Twice flag purely from completedDates[].
 */
export function computeHabitMetrics(
  habit: Pick<HabitItem, 'completedDates' | 'frequency' | 'streak'>,
  todayKey: string = getLocalDateKey()
): ComputedHabitMetrics {
  const freq: HabitFrequency = habit.frequency ?? 'daily';
  const rawDates = Array.isArray(habit.completedDates) ? habit.completedDates : [];
  const uniqueSet = new Set(rawDates.filter((d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)));
  const sortedDates = Array.from(uniqueSet).sort();

  // Weighted 21-day Behavior Strength (recent days weigh more: 1.0 -> 2.2)
  let totalWeight = 0;
  let earnedWeight = 0;
  let mostRecentPriorDueKey: string | null = null;

  for (let offset = 20; offset >= 0; offset--) {
    const dKey = shiftDateKey(todayKey, -offset);
    if (!isScheduleDueOnDate(freq, dKey)) continue;
    if (offset > 0) mostRecentPriorDueKey = dKey;
    const recency = (20 - offset) / 20;
    const weight = 1 + recency * 1.2;
    totalWeight += weight;
    if (uniqueSet.has(dKey)) {
      earnedWeight += weight;
    }
  }

  const behaviorStrength =
    totalWeight > 0 ? Math.min(100, Math.round((earnedWeight / totalWeight) * 100)) : 0;

  // Compute currentStreak: consecutive due dates working backwards from today (grace for incomplete today)
  let currentStreak = 0;
  const completedToday = uniqueSet.has(todayKey);
  for (let offset = completedToday ? 0 : 1; offset < 365; offset++) {
    const dKey = shiftDateKey(todayKey, -offset);
    if (!isScheduleDueOnDate(freq, dKey)) continue;
    if (uniqueSet.has(dKey)) {
      currentStreak += 1;
    } else {
      break;
    }
  }

  // Compute bestStreak across entire completedDates span
  let bestStreak = currentStreak;
  if (sortedDates.length > 0) {
    const firstKey = sortedDates[0];
    const spanDays = Math.min(400, Math.max(1, diffDateKeys(firstKey, todayKey) + 1));
    let running = 0;
    for (let i = 0; i < spanDays; i++) {
      const dKey = shiftDateKey(firstKey, i);
      if (!isScheduleDueOnDate(freq, dKey)) continue;
      if (uniqueSet.has(dKey)) {
        running += 1;
        if (running > bestStreak) bestStreak = running;
      } else {
        running = 0;
      }
    }
  }

  const neverMissTwice =
    sortedDates.length > 0 &&
    !completedToday &&
    isScheduleDueOnDate(freq, todayKey) &&
    mostRecentPriorDueKey !== null &&
    !uniqueSet.has(mostRecentPriorDueKey);

  return {
    completedDates: sortedDates,
    streak: deriveHabitWeekStreak(sortedDates, todayKey),
    currentStreak,
    bestStreak,
    behaviorStrength,
    neverMissTwice,
  };
}

/**
 * Deterministically rebuilds the idempotent `xpLedger`, recalculates all Skill XP/Levels,
 * updates Habit strength/streaks, and refreshes `dailyLogs[todayKey]` from current state.
 * Unchecking any task or habit removes its ledger entry and reverses XP cleanly with 0 double-counting.
 */
export function reconcileProgression(
  state: LifeOSState,
  todayKey: string = getLocalDateKey()
): LifeOSState {
  const skills = state.skills.length > 0 ? state.skills : createStarterSkills();
  const validSkillIds = new Set(skills.map((s) => s.id));
  const nextLedger: Record<string, XpLedgerEntry> = {};

  const defaultDeepSkillId =
    skills.find((s) => s.category === 'deep')?.id ?? skills[0]?.id;

  // 1. Active completed tasks linked to a skill
  for (const task of state.tasks) {
    if (!task.done || !task.skillId || !validSkillIds.has(task.skillId)) continue;
    const compDate = task.completedDate || todayKey;
    const key = `task:${task.id}:${compDate}`;
    const xp = task.xpValue ?? calculateTaskXpEstimate(task);
    nextLedger[key] = {
      skillId: task.skillId,
      xp,
      date: compDate,
      reason: `Task: ${task.text}`,
    };
  }

  // 2. Archived recurring task completions from previous days
  for (const entry of state.taskCompletionHistory ?? []) {
    if (!entry.skillId || !validSkillIds.has(entry.skillId)) continue;
    const key = `task:${entry.taskId}:${entry.date}`;
    if (!nextLedger[key]) {
      nextLedger[key] = {
        skillId: entry.skillId,
        xp: Math.max(1, entry.xpAwarded),
        date: entry.date,
        reason: `Recurring: ${entry.text}`,
      };
    }
  }

  // 3. Habit check-ins (+15 XP per due completion date)
  const nextHabits: HabitItem[] = state.today.habits.map((h) => {
    const metrics = computeHabitMetrics(h, todayKey);
    if (h.linkedSkillId && validSkillIds.has(h.linkedSkillId)) {
      for (const dateKey of metrics.completedDates) {
        const key = `habit:${h.id}:${dateKey}`;
        nextLedger[key] = {
          skillId: h.linkedSkillId,
          xp: 15,
          date: dateKey,
          reason: `Habit: ${h.name}`,
        };
      }
    }
    return {
      ...h,
      completedDates: metrics.completedDates,
      streak: metrics.streak,
      currentStreak: metrics.currentStreak,
      bestStreak: metrics.bestStreak,
      behaviorStrength: metrics.behaviorStrength,
      neverMissTwice: metrics.neverMissTwice,
    };
  });

  // 4. Focus Room sessions (+1 XP per minute -> task skill or deep skill fallback)
  for (const session of state.today.focusHistory ?? []) {
    const linkedTask = state.tasks.find(
      (t) => t.text.trim().toLowerCase() === session.taskTitle.trim().toLowerCase()
    );
    const targetSkillId =
      linkedTask?.skillId && validSkillIds.has(linkedTask.skillId)
        ? linkedTask.skillId
        : defaultDeepSkillId;
    if (!targetSkillId) continue;
    nextLedger[`focus:${session.id}`] = {
      skillId: targetSkillId,
      xp: Math.max(1, session.minutes),
      date: session.date || todayKey,
      reason: `Focus: ${session.taskTitle}`,
    };
  }

  // Sum XP strictly per skill
  const xpBySkill: Record<string, number> = {};
  for (const entry of Object.values(nextLedger)) {
    xpBySkill[entry.skillId] = (xpBySkill[entry.skillId] ?? 0) + entry.xp;
  }

  const nextSkills: SkillItem[] = skills.map((s) => {
    const calc = computeSkillLevelFromXp(xpBySkill[s.id] ?? 0);
    return {
      ...s,
      level: calc.level,
      xp: calc.xp,
      xpInLevel: calc.xpInLevel,
      targetXpForNextLevel: calc.targetXpForNextLevel,
    };
  });

  const nextStateIntermediate: LifeOSState = {
    ...state,
    skills: nextSkills,
    xpLedger: nextLedger,
    today: {
      ...state.today,
      habits: nextHabits,
    },
  };

  // Keep today's live snapshot fresh in dailyLogs so Analytics reflects every click immediately
  const todaySnapshot = buildDailySnapshot(nextStateIntermediate, todayKey);
  const nextDailyLogs = {
    ...(state.dailyLogs ?? {}),
    [todayKey]: todaySnapshot,
  };

  return {
    ...nextStateIntermediate,
    dailyLogs: nextDailyLogs,
  };
}

export interface ProjectProgressSummary {
  name: string;
  goalId?: string;
  completed: number;
  total: number;
  pct: number;
}

export function computeProjectProgress(projectKey: string, state: LifeOSState): ProjectProgressSummary {
  const norm = projectKey.trim().toLowerCase();
  const projectObj = (state.projects ?? []).find(
    (p) => p.id === projectKey || p.name.trim().toLowerCase() === norm
  );
  const matchName = projectObj?.name ?? projectKey;
  const matchNorm = matchName.trim().toLowerCase();

  const matchingTasks = state.tasks.filter(
    (t) =>
      t.projectId === projectKey ||
      (projectObj && t.projectId === projectObj.id) ||
      (t.project && t.project.trim().toLowerCase() === matchNorm)
  );

  const completed = matchingTasks.filter((t) => t.done).length;
  const total = matchingTasks.length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    name: matchName,
    goalId: projectObj?.goalId,
    completed,
    total,
    pct,
  };
}

export interface GoalProgressSummary {
  goalId: string;
  pct: number;
  autoPct: number;
  linkedTasksDone: number;
  linkedTasksTotal: number;
  linkedHabitsCount: number;
  avgHabitStrength: number;
  linkedMilestonesDone: number;
  linkedMilestonesTotal: number;
}

export function computeGoalProgress(goal: YearlyGoalItem, state: LifeOSState): GoalProgressSummary {
  const goalTitleNorm = goal.title.trim().toLowerCase();
  const linkedProjectNames = new Set(
    (state.projects ?? [])
      .filter((p) => p.goalId === goal.id)
      .map((p) => p.name.trim().toLowerCase())
  );

  const linkedTasks = state.tasks.filter(
    (t) =>
      t.goalId === goal.id ||
      (t.project && linkedProjectNames.has(t.project.trim().toLowerCase()))
  );
  const linkedTasksTotal = linkedTasks.length;
  const linkedTasksDone = linkedTasks.filter((t) => t.done).length;

  const linkedHabits = state.today.habits.filter((h) => h.linkedGoalId === goal.id);
  const linkedHabitsCount = linkedHabits.length;
  const avgHabitStrength =
    linkedHabitsCount > 0
      ? Math.round(
          linkedHabits.reduce((sum, h) => sum + (h.behaviorStrength ?? 0), 0) / linkedHabitsCount
        )
      : 0;

  const milestoneItems = state.year2027.quarters.flatMap((q) =>
    q.items.filter(
      (it) => goalTitleNorm.length > 0 && it.text.toLowerCase().includes(goalTitleNorm)
    )
  );
  const linkedMilestonesTotal = milestoneItems.length;
  const linkedMilestonesDone = milestoneItems.filter((it) => it.done).length;

  // Weighted auto-progress across any linked signals present
  const signals: Array<{ ratio: number; weight: number }> = [];
  if (linkedTasksTotal > 0) {
    signals.push({ ratio: linkedTasksDone / linkedTasksTotal, weight: 0.55 });
  }
  if (linkedHabitsCount > 0) {
    signals.push({ ratio: avgHabitStrength / 100, weight: 0.25 });
  }
  if (linkedMilestonesTotal > 0) {
    signals.push({ ratio: linkedMilestonesDone / linkedMilestonesTotal, weight: 0.35 });
  }

  let autoPct = 0;
  if (signals.length > 0) {
    const totalW = signals.reduce((s, x) => s + x.weight, 0);
    const weighted = signals.reduce((s, x) => s + x.ratio * x.weight, 0);
    autoPct = Math.round((weighted / totalW) * 100);
  }

  const pct =
    typeof goal.manualOverridePct === 'number'
      ? Math.max(0, Math.min(100, Math.round(goal.manualOverridePct)))
      : autoPct;

  return {
    goalId: goal.id,
    pct,
    autoPct,
    linkedTasksDone,
    linkedTasksTotal,
    linkedHabitsCount,
    avgHabitStrength,
    linkedMilestonesDone,
    linkedMilestonesTotal,
  };
}

export type PillarMomentumMap = Record<LifeWheelPillar, number>;

/**
 * Computes real 7-day execution momentum (0..100) for every 2027 Life Wheel pillar
 * strictly from logged habits, completed tasks, water/move/reading/sleep logs, and skill XP.
 */
export function computePillarMomentum(
  state: LifeOSState,
  todayKey: string = getLocalDateKey()
): PillarMomentumMap {
  const recentKeys = Array.from({ length: 7 }, (_, i) => shiftDateKey(todayKey, -i));
  const recentLogs = recentKeys
    .map((k) => state.dailyLogs?.[k])
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const avg = (nums: number[]) =>
    nums.length > 0 ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0;

  // Task completion ratio in category
  const catPct = (cat: TaskCategory) => {
    const list = state.tasks.filter((t) => t.category === cat);
    if (list.length === 0) return null;
    return Math.round((list.filter((t) => t.done).length / list.length) * 100);
  };

  // Health / Body metrics
  const bodySignals: number[] = [];
  if (recentLogs.length > 0) {
    const waterPct = avg(
      recentLogs.map((l) => Math.min(100, Math.round((l.waterMl / Math.max(1, l.waterTargetMl)) * 100)))
    );
    const movePct = avg(
      recentLogs.map((l) =>
        Math.min(100, Math.round((l.moveMin / Math.max(1, state.profile.targets.move)) * 100))
      )
    );
    bodySignals.push(waterPct, movePct);
  }
  const healthCat = catPct('health');
  if (healthCat !== null) bodySignals.push(healthCat);
  const healthHabits = state.today.habits.filter((h) => h.category === 'health');
  if (healthHabits.length > 0) {
    bodySignals.push(avg(healthHabits.map((h) => h.behaviorStrength ?? 0)));
  }

  // Work & Money metrics
  const deepCat = catPct('deep');
  const workGoals = (state.year2027.goals ?? []).filter((g) => g.pillar === 'Work' || g.pillar === 'Money');
  const focusScore =
    recentLogs.length > 0
      ? Math.min(100, Math.round((avg(recentLogs.map((l) => l.focusMinutes)) / 90) * 100))
      : 0;
  const workSignals = [deepCat, recentLogs.length > 0 ? focusScore : null].filter(
    (v): v is number => v !== null
  );
  if (workGoals.length > 0) {
    workSignals.push(avg(workGoals.map((g) => computeGoalProgress(g, state).pct)));
  }

  // Mind & Growth metrics
  const readScore =
    recentLogs.length > 0
      ? Math.min(
          100,
          Math.round(
            (avg(recentLogs.map((l) => l.readingPages)) / Math.max(1, state.profile.targets.reading)) *
              100
          )
        )
      : 0;
  const execScorePct = recentLogs
    .map((l) => l.executionScore)
    .filter((v): v is number => v !== null);
  const mindSignals = [
    recentLogs.length > 0 ? readScore : null,
    execScorePct.length > 0 ? avg(execScorePct) * 10 : null,
  ].filter((v): v is number => v !== null);

  const skillAvgLevelPct =
    state.skills.length > 0
      ? Math.min(
          100,
          Math.round(
            avg(state.skills.map((s) => Math.min(100, (s.level - 1) * 25 + Math.round((s.xpInLevel / s.targetXpForNextLevel) * 25))))
          )
        )
      : 0;

  const personalCat = catPct('personal');
  const personalHabits = state.today.habits.filter((h) => h.category === 'personal');
  const personalSignals = [
    personalCat,
    personalHabits.length > 0 ? avg(personalHabits.map((h) => h.behaviorStrength ?? 0)) : null,
  ].filter((v): v is number => v !== null);

  const moneyGoals = (state.year2027.goals ?? []).filter((g) => g.pillar === 'Money');
  const familyGoals = (state.year2027.goals ?? []).filter((g) => g.pillar === 'Family');
  const loveGoals = (state.year2027.goals ?? []).filter((g) => g.pillar === 'Love');

  return {
    Body: avg(bodySignals),
    Work: avg(workSignals),
    Mind: avg(mindSignals),
    Growth: skillAvgLevelPct > 0 || readScore > 0 ? avg([skillAvgLevelPct, readScore]) : 0,
    Money: moneyGoals.length > 0 ? avg(moneyGoals.map((g) => computeGoalProgress(g, state).pct)) : avg(workSignals),
    Family: familyGoals.length > 0 ? avg(familyGoals.map((g) => computeGoalProgress(g, state).pct)) : avg(personalSignals),
    Love: loveGoals.length > 0 ? avg(loveGoals.map((g) => computeGoalProgress(g, state).pct)) : avg(personalSignals),
  };
}
