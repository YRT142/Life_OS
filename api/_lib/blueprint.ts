export type TaskCategory = 'deep' | 'health' | 'personal' | 'admin';
export type CopilotPriority = 'urgent-important' | 'important' | 'urgent' | 'normal';

export interface CopilotTimeBlock {
  title: string;
  startTime: string;
  durationMin: number;
  category: TaskCategory;
  notes?: string;
}

export interface CopilotTask {
  title: string;
  project?: string;
  category: TaskCategory;
  priority: CopilotPriority;
  estimateMin?: number;
  subtasks: string[];
}

export interface CopilotTargetsPatch {
  moveTargetMin?: number;
  sleepTargetHrs?: number;
  waterTargetMl?: number;
}

export interface CopilotSuggestion {
  type: 'warning' | 'optimization' | 'energy';
  title: string;
  detail: string;
}

export interface CopilotAnalysis {
  totalPlannedMinutes: number;
  estimatedBedtime: string;
  estimatedSleepHours: number;
  overloadWarning: string | null;
}

export interface CopilotProposedChanges {
  timeBlocks: CopilotTimeBlock[];
  tasks: CopilotTask[];
  topThree?: string[];
  habitsOrTargets?: CopilotTargetsPatch;
}

export interface CopilotOptimizedAlternative {
  reason: string;
  timeBlocks: CopilotTimeBlock[];
  tasks: CopilotTask[];
}

export interface CopilotResponse {
  reply: string;
  analysis: CopilotAnalysis;
  proposedChanges: CopilotProposedChanges;
  suggestions: CopilotSuggestion[];
  optimizedAlternative?: CopilotOptimizedAlternative;
}

export interface CopilotContextPayload {
  localTime: string;
  todayDate: string;
  existingPlan: Array<{ time: string; title: string; duration: string; done: boolean }>;
  existingTasks: Array<{ title: string; category: TaskCategory; priority: string; done: boolean }>;
  activeHabits: string[];
  topThree: Array<{ text: string; done: boolean }>;
  targets: {
    moveMin: number;
    sleepHrs: number;
    waterMl: number;
  };
}

export interface CopilotHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface CopilotRequestBody {
  message: string;
  history?: CopilotHistoryTurn[];
  context?: CopilotContextPayload;
}

export type BlueprintDayKey = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
export type BlueprintQuarter = 'Q1' | 'Q2' | 'Q3' | 'Q4';

export interface BlueprintSummary {
  headline: string;
  coachingNotes: string[];
  overloadWarnings: string[];
}

export interface BlueprintLifeWheel {
  mind: number;
  money: number;
  family: number;
  growth: number;
  body: number;
  work: number;
  love: number;
}

export interface BlueprintQuarterGoal {
  quarter: BlueprintQuarter;
  milestone: string;
  monthlyTargets: string[];
}

export interface BlueprintYearlyGoal {
  title: string;
  pillar: string;
  targetMetric: string;
  quarters: BlueprintQuarterGoal[];
}

export interface BlueprintTimeBlock {
  title: string;
  startTime: string;
  durationMin: number;
  category: TaskCategory;
  notes?: string;
}

export interface BlueprintTaskItem {
  title: string;
  project?: string;
  category: TaskCategory;
  priority: CopilotPriority;
  deadline?: string;
  estimateMin: number;
  linkedGoalTitle?: string;
  subtasks: string[];
  recurring?: 'daily' | 'weekly' | 'none';
}

export interface BlueprintHabit {
  name: string;
  frequency: 'daily' | 'weekdays' | 'weekends';
  category: TaskCategory;
}

export interface BlueprintAvoidanceStreak {
  name: string;
  targetDays: number;
}

export interface BlueprintTargets {
  waterTargetMl: number;
  glassSizeMl: number;
  sleepTargetHrs: number;
  moveTargetMin: number;
  readingBookTitle: string;
  readingDailyPages: number;
}

export interface BlueprintMindMapNode {
  title: string;
  color?: string;
  children: BlueprintMindMapNode[];
}

export interface LifeOSBlueprintV1 {
  schemaVersion: 'LIFEOS_BLUEPRINT_V1';
  summary: BlueprintSummary;
  year2027: {
    anchorWord: string;
    northStar: string;
    lifeWheel: BlueprintLifeWheel;
    yearlyGoals: BlueprintYearlyGoal[];
  };
  weeklyTemplate: {
    days: Record<BlueprintDayKey, BlueprintTimeBlock[]>;
  };
  tasksAndProjects: BlueprintTaskItem[];
  topThreeToday: string[];
  habits: BlueprintHabit[];
  avoidanceStreaks: BlueprintAvoidanceStreak[];
  targets: BlueprintTargets;
  mindMap: BlueprintMindMapNode;
}

const BLUEPRINT_DAY_KEYS: BlueprintDayKey[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function asString(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.trim() : fallback;
}

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((s) => s.trim());
}

function asClampedNumber(v: unknown, fallback: number, min: number, max: number): number {
  const num = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function asCategory(v: unknown): TaskCategory {
  return v === 'deep' || v === 'health' || v === 'personal' || v === 'admin' ? v : 'deep';
}

function asPriority(v: unknown): CopilotPriority {
  return v === 'urgent-important' || v === 'important' || v === 'urgent' || v === 'normal'
    ? v
    : 'normal';
}

function asQuarter(v: unknown, idx: number): BlueprintQuarter {
  if (v === 'Q1' || v === 'Q2' || v === 'Q3' || v === 'Q4') return v;
  return (['Q1', 'Q2', 'Q3', 'Q4'][idx % 4] ?? 'Q1') as BlueprintQuarter;
}

function normalizeStartTime(v: unknown): string {
  if (typeof v !== 'string') return '09:00';
  const m = v.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!m) return '09:00';
  const h = Math.max(0, Math.min(23, Number.parseInt(m[1], 10)));
  const min = Math.max(0, Math.min(59, Number.parseInt(m[2], 10)));
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function normalizeMindMapNode(raw: unknown, depth = 0): BlueprintMindMapNode {
  if (!isRecord(raw) || depth > 5) {
    return { title: '2027 Focus', children: [] };
  }
  const childrenRaw = Array.isArray(raw.children) ? raw.children : [];
  return {
    title: asString(raw.title || raw.label, depth === 0 ? '2027 Focus' : 'Node'),
    color: typeof raw.color === 'string' ? raw.color : undefined,
    children: childrenRaw.slice(0, 12).map((c) => normalizeMindMapNode(c, depth + 1)),
  };
}

export function normalizeBlueprintObject(raw: unknown): LifeOSBlueprintV1 | null {
  if (!isRecord(raw)) return null;

  const hasBlueprintMarkers =
    raw.schemaVersion === 'LIFEOS_BLUEPRINT_V1' ||
    isRecord(raw.year2027) ||
    isRecord(raw.weeklyTemplate) ||
    Array.isArray(raw.tasksAndProjects);

  if (!hasBlueprintMarkers) return null;

  const summaryRaw = isRecord(raw.summary) ? raw.summary : {};
  const yearRaw = isRecord(raw.year2027) ? raw.year2027 : {};
  const wheelRaw = isRecord(yearRaw.lifeWheel) ? yearRaw.lifeWheel : {};
  const weeklyRaw = isRecord(raw.weeklyTemplate) ? raw.weeklyTemplate : {};
  const daysRaw = isRecord(weeklyRaw.days) ? weeklyRaw.days : {};
  const targetsRaw = isRecord(raw.targets) ? raw.targets : {};

  const days = {} as Record<BlueprintDayKey, BlueprintTimeBlock[]>;
  for (const key of BLUEPRINT_DAY_KEYS) {
    const list = Array.isArray(daysRaw[key]) ? daysRaw[key] : [];
    days[key] = list.filter(isRecord).map((b) => ({
      title: asString(b.title, 'Focus Block'),
      startTime: normalizeStartTime(b.startTime),
      durationMin: Math.round(asClampedNumber(b.durationMin, 60, 15, 480)),
      category: asCategory(b.category),
      notes: asString(b.notes) || undefined,
    }));
  }

  const yearlyGoals: BlueprintYearlyGoal[] = Array.isArray(yearRaw.yearlyGoals)
    ? yearRaw.yearlyGoals.filter(isRecord).map((g) => ({
        title: asString(g.title, '2027 Goal'),
        pillar: asString(g.pillar, 'Growth'),
        targetMetric: asString(g.targetMetric, ''),
        quarters: Array.isArray(g.quarters)
          ? g.quarters.filter(isRecord).map((q, idx) => ({
              quarter: asQuarter(q.quarter, idx),
              milestone: asString(q.milestone, ''),
              monthlyTargets: asStringArray(q.monthlyTargets),
            }))
          : [],
      }))
    : [];

  const tasksAndProjects: BlueprintTaskItem[] = Array.isArray(raw.tasksAndProjects)
    ? raw.tasksAndProjects.filter(isRecord).map((t) => ({
        title: asString(t.title, 'Task'),
        project: asString(t.project) || undefined,
        category: asCategory(t.category),
        priority: asPriority(t.priority),
        deadline: asString(t.deadline) || undefined,
        estimateMin: Math.round(asClampedNumber(t.estimateMin, 30, 5, 480)),
        linkedGoalTitle: asString(t.linkedGoalTitle) || undefined,
        subtasks: asStringArray(t.subtasks),
        recurring:
          t.recurring === 'daily' || t.recurring === 'weekly' || t.recurring === 'none'
            ? t.recurring
            : 'none',
      }))
    : [];

  const habits: BlueprintHabit[] = Array.isArray(raw.habits)
    ? raw.habits.filter(isRecord).map((h) => ({
        name: asString(h.name, 'Daily Habit'),
        frequency:
          h.frequency === 'daily' || h.frequency === 'weekdays' || h.frequency === 'weekends'
            ? h.frequency
            : 'daily',
        category: asCategory(h.category),
      }))
    : [];

  const avoidanceStreaks: BlueprintAvoidanceStreak[] = Array.isArray(raw.avoidanceStreaks)
    ? raw.avoidanceStreaks.filter(isRecord).map((s) => ({
        name: asString(s.name, 'Clean Streak'),
        targetDays: Math.round(asClampedNumber(s.targetDays, 30, 1, 365)),
      }))
    : [];

  return {
    schemaVersion: 'LIFEOS_BLUEPRINT_V1',
    summary: {
      headline: asString(summaryRaw.headline, 'Your 2027 Full-Life OS Blueprint'),
      coachingNotes: asStringArray(summaryRaw.coachingNotes),
      overloadWarnings: asStringArray(summaryRaw.overloadWarnings),
    },
    year2027: {
      anchorWord: (asString(yearRaw.anchorWord, 'STEADY') || 'STEADY').toUpperCase(),
      northStar: asString(yearRaw.northStar, ''),
      lifeWheel: {
        mind: Math.round(asClampedNumber(wheelRaw.mind ?? wheelRaw.Mind, 6, 1, 10)),
        money: Math.round(asClampedNumber(wheelRaw.money ?? wheelRaw.Money, 6, 1, 10)),
        family: Math.round(asClampedNumber(wheelRaw.family ?? wheelRaw.Family, 6, 1, 10)),
        growth: Math.round(asClampedNumber(wheelRaw.growth ?? wheelRaw.Growth, 6, 1, 10)),
        body: Math.round(asClampedNumber(wheelRaw.body ?? wheelRaw.Body, 6, 1, 10)),
        work: Math.round(asClampedNumber(wheelRaw.work ?? wheelRaw.Work, 6, 1, 10)),
        love: Math.round(asClampedNumber(wheelRaw.love ?? wheelRaw.Love, 6, 1, 10)),
      },
      yearlyGoals,
    },
    weeklyTemplate: { days },
    tasksAndProjects,
    topThreeToday: asStringArray(raw.topThreeToday).slice(0, 3),
    habits,
    avoidanceStreaks,
    targets: {
      waterTargetMl: Math.round(asClampedNumber(targetsRaw.waterTargetMl, 2500, 500, 6000)),
      glassSizeMl: Math.round(asClampedNumber(targetsRaw.glassSizeMl, 250, 100, 1000)),
      sleepTargetHrs: Number(asClampedNumber(targetsRaw.sleepTargetHrs, 7.5, 4, 12).toFixed(1)),
      moveTargetMin: Math.round(asClampedNumber(targetsRaw.moveTargetMin, 45, 10, 300)),
      readingBookTitle: asString(targetsRaw.readingBookTitle, ''),
      readingDailyPages: Math.round(asClampedNumber(targetsRaw.readingDailyPages, 20, 1, 200)),
    },
    mindMap: normalizeMindMapNode(raw.mindMap, 0),
  };
}
