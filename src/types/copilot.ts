import type { TaskCategory } from './lifeos';

export type CopilotPriority = 'urgent-important' | 'important' | 'urgent' | 'normal';

export interface CopilotTimeBlock {
  title: string;
  startTime: string; // "HH:MM" 24-hour format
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
  estimatedBedtime: string; // "HH:MM"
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
