export type WorkspaceView =
  | 'today'
  | 'focus'
  | 'tasks'
  | 'week'
  | 'year2027'
  | 'maps'
  | 'analytics'
  | 'me';

export type TaskCategory = 'deep' | 'health' | 'personal' | 'admin';

export type TaskStatus = 'backlog' | 'todo' | 'in_progress' | 'done';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type EisenhowerQuadrant = 'q1_do' | 'q2_schedule' | 'q3_delegate' | 'q4_eliminate';

export type DripQuadrant = 'delegate' | 'replace' | 'invest' | 'produce';

export type TaskEnergy = 'charging' | 'draining';

export type TaskLeverage = 'high_impact' | 'admin';

export type DailyRhythmStage = 'startup' | 'command' | 'shutdown';

export type TaskViewMode = 'list' | 'kanban' | 'matrix' | 'drip' | 'timeline' | 'focus';

export interface Subtask {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskItem {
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
  rolloverCount?: number;
  actualMinutes?: number;
  scheduledDate?: string;
  category: TaskCategory;
  dueDate?: string; // YYYY-MM-DD
  estimateMin?: number;
  tags: string[];
  subtasks: Subtask[];
  createdAt: string;
  completedAt?: string;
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
  streak: boolean[]; // 7 booleans [Mon..Sun], index 6 = today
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
  activeView: WorkspaceView;
  profile: {
    name: string;
    targets: ProfileTargets;
    focusMinutes: number;
  };
  today: {
    dateKey: string; // YYYY-MM-DD for auto-reset awareness
    top3: PriorityItem[];
    plan: PlanItem[];
    water: number;
    waterHistory: WaterLogEntry[];
    waterStreak: number;
    sleep: {
      days: number[];
      selectedIndex: number;
    };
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
