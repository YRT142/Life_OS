import type { LifeOSState, TaskCategory } from '../types/lifeos';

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

  const filledTop3 = top3.filter((t) => t.text.trim().length > 0);
  const top3Score =
    filledTop3.length > 0
      ? filledTop3.filter((t) => t.done).length / filledTop3.length
      : plan.length === 0
        ? 0
        : 0;

  const planScore =
    plan.length > 0 ? plan.filter((p) => p.done).length / plan.length : 0;

  const taskDenom = (filledTop3.length > 0 ? 1 : 0) + (plan.length > 0 ? 1 : 0);
  const tasksRatio =
    taskDenom > 0
      ? ((filledTop3.length > 0 ? top3Score : 0) + (plan.length > 0 ? planScore : 0)) / taskDenom
      : 0;

  const habitsRatio =
    habits.length > 0 ? habits.filter((h) => h.streak[6]).length / habits.length : 0;

  const waterRatio = Math.min(1, water / Math.max(1, targets.water));
  const moveRatio = Math.min(1, move / Math.max(1, targets.move));
  const readRatio = Math.min(1, reading.pagesToday / Math.max(1, targets.reading));
  const healthRatio = (waterRatio + moveRatio + readRatio) / 3;

  const pulse = Math.round(tasksRatio * 45 + habitsRatio * 25 + healthRatio * 30);

  const statusLabel =
    pulse >= 85
      ? 'Crushing It'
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
    deep: '#3B82F6',
    health: '#10B981',
    personal: '#F59E0B',
    admin: '#F43F5E',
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
  const totalSlots = habits.length * 7;
  const checked = habits.reduce((acc, h) => acc + h.streak.filter(Boolean).length, 0);
  return Math.round((checked / totalSlots) * 100);
}
