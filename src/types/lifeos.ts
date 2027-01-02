export type WorkspaceView =
  | 'today'
  | 'focus'
  | 'tasks'
  | 'week'
  | 'year2027'
  | 'maps'
  | 'analytics'
  | 'bookshelf'
  | 'budget'
  | 'health'
  | 'journal'
  | 'me';

export type ThemeId = 'obsidian' | 'plum' | 'twilight' | 'dawn';

export type SkyMode = 'auto' | 'sunrise' | 'daylight' | 'golden' | 'night';

export type TimeOfDaySlot = 'morning' | 'afternoon' | 'evening';

export interface SupplementItem {
  id: string;
  name: string;
  dose: string;
  takenDates: string[]; // local YYYY-MM-DD
}

export interface BookItem {
  id: string;
  title: string;
  author: string;
  totalPages: number;
  currentPage: number;
  color: string;
  status: 'reading' | 'finished' | 'queued';
  quote: string;
  notes: string;
  chapterNotes?: string;
  finishedAt?: string;
}

export type BudgetCategory = 'Food' | 'Tech' | 'Health' | 'Travel' | 'Learning' | 'Other';

export interface BudgetTransaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  category: BudgetCategory;
  title: string;
  date: string; // YYYY-MM-DD
}

export interface SavingsJar {
  id: string;
  name: string;
  target: number;
  saved: number;
  color: string;
  icon: 'shield' | 'laptop' | 'plane' | 'sparkles' | 'target';
}

export interface BudgetLedger {
  currency: 'INR' | 'USD';
  monthlyIncome: number;
  monthlyCaps?: Record<string, number>;
  transactions: BudgetTransaction[];
  jars: SavingsJar[];
}

export interface BudgetState extends BudgetLedger {
  selectedCurrency?: BudgetLedger['currency'];
  alternate?: BudgetLedger;
}

export type WorkoutType = 'Gym' | 'Walk' | 'Run' | 'Stretch';
export type BodySex = 'male' | 'female';
export type MuscleGroup = 'chest' | 'back' | 'shoulders' | 'biceps' | 'triceps' | 'forearms'
  | 'core' | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'full';

export interface WorkoutSession {
  muscleGroups?: MuscleGroup[];
  id: string;
  type: WorkoutType;
  minutes: number;
  date: string; // YYYY-MM-DD
  note?: string;
}

export type MealSlot = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export interface MealLogEntry {
  proteinG?: number;
  carbsG?: number;
  photoPath?: string;
  id: string;
  slot: MealSlot;
  title: string;
  energyTag: 'High Energy' | 'Balanced' | 'Heavy' | 'Light';
  photoDataUrl?: string;
  date: string; // YYYY-MM-DD
  time: string;
}

export interface HealthState {
  bodySex?: BodySex;
  bodySexLocked?: true;
  proteinGoalG?: number;
  carbsGoalG?: number;
  workouts: WorkoutSession[];
  weeklyTargetMin: number;
  meals: MealLogEntry[];
}

export interface DailyJournalEntry {
  date: string; // YYYY-MM-DD
  promptAnswer: string;
  gratitude: [string, string, string];
  gratitudeChecked: [boolean, boolean, boolean];
}

export interface MomentCard {
  id: string;
  date: string; // YYYY-MM-DD
  caption: string;
  photoDataUrl?: string;
  tint: string;
  favorite: boolean;
}

export interface JournalMomentsState {
  entries: Record<string, DailyJournalEntry>;
  moments: MomentCard[];
}

export type TaskCategory = 'deep' | 'health' | 'personal' | 'admin';

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type EisenhowerQuadrant = 'q1_do' | 'q2_schedule' | 'q3_delegate' | 'q4_eliminate';

export type DripQuadrant = 'delegate' | 'replace' | 'invest' | 'produce';

export type TaskEnergy = 'charging' | 'draining';

export type TaskLeverage = 'high_impact' | 'admin';

export type DailyRhythmStage = 'startup' | 'command' | 'shutdown';

export type TaskViewMode = 'list' | 'kanban' | 'matrix' | 'drip' | 'timeline' | 'focus';

export type TaskRecurrence = 'none' | 'daily' | 'weekdays' | 'weekends';

export type HabitFrequency = 'daily' | 'weekdays' | 'weekends';

export interface Subtask {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskItem {
  creationXp?: 1;
  id: string;
  text: string;
  notes?: string;
  done: boolean;
  status: TaskStatus;
  priority: TaskPriority;
  quadrant: EisenhowerQuadrant;
  drip?: DripQuadrant;
  energy?: TaskEnergy;
  leverage?: TaskLeverage;
  project?: string;
  projectId?: string;
  goalId?: string;
  skillId?: string;
  recurrence?: TaskRecurrence;
  xpValue?: number;
  rolloverCount?: number;
  lastRolloverDate?: string; // YYYY-MM-DD guard against double-incrementing on same day
  rolledOverFromDate?: string; // YYYY-MM-DD if carried over from yesterday
  actualMinutes?: number;
  scheduledDate?: string;
  timeOfDay?: TimeOfDaySlot;
  category: TaskCategory;
  dueDate?: string; // YYYY-MM-DD
  estimateMin?: number;
  tags: string[];
  subtasks: Subtask[];
  createdAt: string;
  completedAt?: string;
  completedDate?: string; // YYYY-MM-DD local calendar day
}

export interface TaskCompletionEntry {
  id: string;
  taskId: string;
  text: string;
  date: string; // YYYY-MM-DD
  completedAt: string;
  skillId?: string;
  goalId?: string;
  project?: string;
  xpAwarded: number;
}

export interface SkillItem {
  id: string;
  name: string;
  category: TaskCategory;
  level: number;
  xp: number; // total cumulative XP
  xpInLevel: number;
  targetXpForNextLevel: number;
  linkedGoalId?: string;
  linkedIdentity?: string;
}

export interface YearlyGoalItem {
  id: string;
  title: string;
  pillar: LifeWheelPillar;
  targetMetric?: string;
  manualOverridePct?: number;
}

export interface ProjectItem {
  id: string;
  name: string;
  goalId?: string;
  category: TaskCategory;
}

export interface XpLedgerEntry {
  skillId: string;
  xp: number;
  date: string; // YYYY-MM-DD
  reason: string;
}

export interface DailyLogSnapshot {
  date: string; // YYYY-MM-DD
  tasksCompleted: number;
  tasksPlanned: number;
  taskCompletionPct: number;
  habitsCompleted: number;
  habitsDue: number;
  habitCompletionPct: number;
  waterMl: number;
  waterGlasses?: number;
  waterTargetMl: number;
  waterGoalMet: boolean;
  focusMinutes: number;
  timeAccuracyPct: number | null;
  executionScore: number | null;
  emotionalWave: number | null;
  mood: number;
  sleepHrs: number | null;
  moveMin: number;
  readingPages: number;
  morningGratitude?: string;
  oneLineADay?: string;
  dailyWin?: string;
  dailySnag?: string;
}

export interface ShutdownLogEntry {
  date: string; // YYYY-MM-DD
  executionScore: number; // 1-10
  energyWave: number; // 1-10
  win: string;
  snag: string;
}

export interface PriorityItem {
  id: string;
  text: string;
  done: boolean;
}

export interface PlanItem {
  taskId?: string;
  id: string;
  time: string;
  hour: number;
  duration: string;
  title: string;
  category: TaskCategory;
  done: boolean;
}

export interface WaterLogEntry {
  id: string;
  timestamp: string; // ISO string
  amount: number; // glasses delta (+1, -1)
  ml: number;
}

export interface HabitItem {
  id: string;
  name: string;
  streak: boolean[]; // derived 7-day rolling window [today-6..today]
  completedDates: string[]; // canonical YYYY-MM-DD local dates
  frequency?: HabitFrequency;
  currentStreak?: number;
  bestStreak?: number;
  behaviorStrength?: number; // 0..100
  neverMissTwice?: boolean;
  linkedGoalId?: string;
  linkedSkillId?: string;
  identityStatement?: string;
  category?: TaskCategory;
}

export interface StreakItem {
  id: string;
  name: string;
  days: number;
  milestone: number;
}

export interface JournalEntry {
  id: string;
  date: string;
  isoDate?: string;
  text: string;
}

export interface CheckinLogEntry {
  date: string; // YYYY-MM-DD
  mood: number; // 1-5
  energy: number; // 1-5
}

export interface FocusSessionEntry {
  id: string;
  date: string; // YYYY-MM-DD
  minutes: number;
  taskTitle: string;
  completedAt: string;
}

export interface CalendarBlock {
  scheduledDate?: string; // Dated appointments only. Legacy weekday blocks remain weekly.
  taskId?: string;
  id: string;
  day: number; // 0 (Mon) - 6 (Sun)
  startHour: number; // e.g., 8, 8.5, 9
  duration: number; // hours, e.g., 0.5, 1, 1.5, 2
  title: string;
  category: TaskCategory;
  done: boolean;
}

export interface LifeWheelScores {
  Mind: number;
  Money: number;
  Family: number;
  Growth: number;
  Body: number;
  Work: number;
  Love: number;
}

export type LifeWheelPillar = keyof LifeWheelScores;

export interface CascadeAction {
  id: string;
  text: string;
  done: boolean;
}

export interface QuarterMilestone {
  id: string;
  q: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  title?: string;
  items: { id: string; text: string; done: boolean; actions?: CascadeAction[] }[];
}

export interface MindMapNode {
  id: string;
  label: string;
  done: boolean;
  parentId: string | null;
  children: string[];
  offsetX?: number;
  offsetY?: number;
  color?: string;
}

export interface ProfileTargets {
  water: number; // glasses
  waterMlPerGlass: number;
  reading: number; // pages
  move: number; // minutes
  sleep: number; // hours
}

export interface LifeOSMeta {
  schemaVersion: number;
  updatedAt: string; // ISO
  onboarded: boolean;
  isSampleData: boolean;
  lastSyncedAt?: string;
}

export interface LifeOSState {
  meta: LifeOSMeta;
  lastActiveDate: string; // YYYY-MM-DD local calendar day
  activeView: WorkspaceView;
  profile: {
    name: string;
    targets: ProfileTargets;
    focusMinutes: number;
    theme?: ThemeId;
  };
  skills: SkillItem[];
  projects: ProjectItem[];
  xpLedger: Record<string, XpLedgerEntry>;
  dailyLogs: Record<string, DailyLogSnapshot>;
  taskCompletionHistory: TaskCompletionEntry[];
  weeklyTemplate?: Record<string, PlanItem[]>;
  bookshelf?: BookItem[];
  budget?: BudgetState;
  health?: HealthState;
  journalMoments?: JournalMomentsState;
  today: {
    dateKey: string; // YYYY-MM-DD mirror of lastActiveDate
    skyMode?: SkyMode;
    energyPct?: number;
    steps?: number;
    supplements?: SupplementItem[];
    top3: PriorityItem[];
    plan: PlanItem[];
    water: number;
    waterHistory: WaterLogEntry[];
    waterStreak: number;
    lastWaterGoalDate?: string;
    sleep: {
      days: number[];
      selectedIndex: number;
    };
    dailySleepHrs?: number | null;
    move: number;
    habits: HabitItem[];
    reading: {
      book: string;
      pagesToday: number;
      pagesWeek: number;
    };
    checkin: {
      mood: number;
      energy: number;
    };
    checkinHistory: CheckinLogEntry[];
    streaks: StreakItem[];
    journal: JournalEntry[];
    focusHistory: FocusSessionEntry[];
    rhythmStage?: DailyRhythmStage;
    morningStartupCompleted?: boolean;
    eveningShutdownCompleted?: boolean;
    dailyExecutionScore?: number | null;
    dailyEmotionalWave?: number | null;
    weeklyIntention?: string;
    morningCheckin?: {
      gratitude: string;
      winMove: string;
    };
    shutdownLogs?: ShutdownLogEntry[];
    tomorrowTop3?: string[];
    focusPlaylistUrl?: string;
  };
  tasks: TaskItem[];
  week: {
    showWeekend: boolean;
    sidebarOpen: boolean;
    blocks: CalendarBlock[];
  };
  year2027: {
    theme: string;
    northStar: string;
    wheel: LifeWheelScores;
    lowestAction: string;
    pixels: number[]; // 365 values (0-4)
    quarters: QuarterMilestone[];
    goals?: YearlyGoalItem[];
  };
  maps: {
    currentNodeId: string;
    zoom: number;
    panX: number;
    panY: number;
    nodes: Record<string, MindMapNode>;
  };
}

export type SyncStatus = 'synced' | 'saving' | 'offline' | 'error';

export type ToastType = 'info' | 'success' | 'warn' | 'error';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
  actionLabel?: string;
  onAction?: () => void;
}

export const LIFE_WHEEL_PILLARS: LifeWheelPillar[] = [
  'Mind',
  'Money',
  'Family',
  'Growth',
  'Body',
  'Work',
  'Love',
];

export const CATEGORY_LABELS: Record<TaskCategory, string> = {
  deep: 'Deep Work',
  health: 'Health',
  personal: 'Personal',
  admin: 'Admin',
};

export const CATEGORY_STYLES: Record<TaskCategory, string> = {
  deep: 'bg-blue-500/20 border-blue-500/50 text-blue-200',
  health: 'bg-emerald-500/20 border-emerald-500/50 text-emerald-200',
  personal: 'bg-amber-500/20 border-amber-500/50 text-amber-200',
  admin: 'bg-rose-500/20 border-rose-500/50 text-rose-200',
};
