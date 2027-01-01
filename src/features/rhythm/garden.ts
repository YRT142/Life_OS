import type { HabitItem, SkyMode, ThemeId } from '../../types/lifeos';
import { getLocalDateKey, isScheduleDueOnDate, parseLocalDateKey } from '../../utils/dailyRollover';
import { getTreeStageFromLevel } from '../../utils/xpSystem';

export type Plant = Pick<HabitItem, 'id' | 'name' | 'frequency' | 'completedDates'>;
export type Atmosphere = { theme: ThemeId; skyMode: SkyMode };
export type Check = { id: string; date: string; done: boolean };
export const reward = 15;

export function due(plant: Plant, date: string) {
  return isScheduleDueOnDate(plant.frequency ?? 'daily', date);
}

export function bloomStage(plant: Plant, today: string) {
  if (due(plant, today) && plant.completedDates.includes(today)) return 'flower';
  return plant.completedDates.some(date => date < today && due(plant, date)) ? 'bud' : 'sprout';
}

export function applyCheck(plants: Plant[], check: Check) {
  const { id, date, done } = check;
  return plants.map(plant => {
    if (plant.id !== id || !due(plant, date) || plant.completedDates.includes(date) === done) return plant;
    return { ...plant, completedDates: done ? [...plant.completedDates, date]
      : plant.completedDates.filter(day => day !== date) };
  });
}

export function gardenStats(plants: readonly Plant[], today: string) {
  const days = new Map<string, Set<string>>();
  const scheduled = new Set<string>();
  let count = 0;
  for (const plant of plants) {
    if (due(plant, today)) scheduled.add(plant.id);
    for (const date of plant.completedDates) {
      if (date > today || getLocalDateKey(parseLocalDateKey(date)) !== date || !due(plant, date)) continue;
      const ids = days.get(date) ?? new Set<string>();
      if (!ids.has(plant.id)) count++;
      days.set(date, ids.add(plant.id));
    }
  }
  return { days, xp: count * reward, completed: days.get(today)?.size ?? 0, scheduled: scheduled.size };
}

export function growth(xp: number) {
  let level = 1, target = 100, remaining = xp;
  while (level < 99 && remaining >= target) {
    remaining -= target;
    level++;
    target += 50;
  }
  return { level, target, progress: level === 99 ? target : remaining, ...getTreeStageFromLevel(level) };
}
