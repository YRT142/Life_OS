import type { CalendarBlock, LifeOSState, PlanItem, TaskItem } from '../../types/lifeos';
import { createId, formatHourCompact } from '../../lib/utils';
import { getWeekdayIndex, shiftDateKey } from '../../utils/dailyRollover';

export const weekdays = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
export const hourHeight = 96;

export function weekDate(today: string, day: number) {
  return shiftDateKey(today, day - getWeekdayIndex(today));
}

export function dropHour(y: number, duration: number) {
  if (!Number.isFinite(y) || y < 0 || y >= 24 * hourHeight) return null;
  return Math.min(Math.floor(y * 2 / hourHeight) / 2, 24 - duration);
}

export function taskDuration(task: TaskItem) {
  return Math.max(.5, Math.min(8, Math.round((task.estimateMin ?? 60) / 30) / 2));
}

export function dailyTasks(state: LifeOSState) {
  const date = state.today.dateKey;
  return state.tasks.filter(t => t.done ? t.completedDate === date :
    (t.scheduledDate ?? t.dueDate ?? date) <= date);
}

export function schedule(state: LifeOSState, id: string, date: string, hour: number,
  duration?: number, blockId?: string) {
  const task = state.tasks.find(t => t.id === id);
  if (!task || !/^\d{4}-\d\d-\d\d$/.test(date) || shiftDateKey(date,0) !== date) return state;
  const day = getWeekdayIndex(date);
  const linked = state.week.blocks.filter(b => b.taskId === id);
  const previous = blockId ? linked.find(b => b.id === blockId) :
    linked.find(b => b.day === day) ?? linked[0];
  if (blockId && !previous) return state;
  const length = duration ?? previous?.duration ?? taskDuration(task);
  if (!Number.isFinite(hour + length) || hour < 0 || length < .5 || length > 8 || hour + length > 24)
    return state;
  const shared = {taskId:id, title:task.text, category:task.category, done:task.done};
  const block = {...previous, ...shared, id:previous?.id ?? createId('wb'), day, scheduledDate:date,
    startHour:hour, duration:length};
  const blocks = previous ? state.week.blocks.map(b => b === previous ? block : b) :
    [...state.week.blocks, block];
  const old = state.today.plan.find(p => p.taskId === id &&
    (linked.length <= 1 || previous?.startHour === p.hour));
  const plan = state.today.plan.filter(p => p !== old);
  if (date === state.today.dateKey) {
    plan.push({...old, ...shared, id:old?.id ?? createId('p'), time:formatHourCompact(hour),
      hour, duration:Math.round(length * 60) + 'm'});
    plan.sort((a,b) => a.hour - b.hour);
  }
  const timeOfDay: TaskItem['timeOfDay'] = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  return {...state, tasks:state.tasks.map(t => t === task ? {...t, scheduledDate:date, timeOfDay} : t),
    week:{...state.week, blocks}, today:{...state.today, plan}};
}

export interface Removed {
  task?: TaskItem;
  index: number;
  date: string;
  plan: PlanItem[];
  blocks: CalendarBlock[];
}

export function restore(state: LifeOSState, removed: Removed) {
  const {task, index, date, plan, blocks} = removed;
  if (date !== state.today.dateKey || (task && state.tasks.some(t => t.id === task.id)) ||
    blocks.some(b => state.week.blocks.some(x => x.id === b.id)) ||
    plan.some(p => state.today.plan.some(x => x.id === p.id))) return state;
  const tasks = [...state.tasks];
  if (task) tasks.splice(index, 0, task);
  return {...state, tasks, today:{...state.today,
    plan:[...state.today.plan,...plan].sort((a,b) => a.hour - b.hour)},
    week:{...state.week,blocks:[...state.week.blocks,...blocks]}};
}
