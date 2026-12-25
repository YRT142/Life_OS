import type { CalendarBlock, PlanItem, TaskCategory, TaskItem, TaskPriority } from '../types/lifeos';
import { createId, getTodayKey } from './utils';

const DAY_MAP: Record<string, number> = {
  mon: 0,
  monday: 0,
  tue: 1,
  tuesday: 1,
  wed: 2,
  wednesday: 2,
  thu: 3,
  thursday: 3,
  fri: 4,
  friday: 4,
  sat: 5,
  saturday: 5,
  sun: 6,
  sunday: 6,
};

export interface ParsedLineResult {
  toWeek: CalendarBlock[];
  toPlan: PlanItem[];
  toTasks: TaskItem[];
}

export function parseSinglePlanInput(raw: string): PlanItem {
  const timeMatch = raw.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  const durMatch = raw.match(/\b(\d+(?:\.\d+)?)\s*(h|hr|hrs|m|min|mins)\b/i);

  let hour24 = 12;
  let timeStr = '12:00pm';
  if (timeMatch) {
    let h = parseInt(timeMatch[1], 10);
    const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const mer = timeMatch[3].toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    hour24 = h + m / 60;
    timeStr = `${timeMatch[1]}:${String(m).padStart(2, '0')}${mer}`;
  }

  const durLabel = durMatch
    ? `${durMatch[1]}${durMatch[2].toLowerCase().startsWith('h') ? 'h' : 'm'}`
    : '45m';

  const title =
    raw
      .replace(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/gi, '')
      .replace(/\b(\d+(?:\.\d+)?)\s*(h|hr|hrs|m|min|mins)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim() || raw.trim();

  return {
    id: createId('p'),
    time: timeStr,
    hour: hour24,
    duration: durLabel,
    title,
    category: 'deep',
    done: false,
  };
}

export function parseBrainDump(text: string): ParsedLineResult {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const toWeek: CalendarBlock[] = [];
  const toPlan: PlanItem[] = [];
  const toTasks: TaskItem[] = [];
  const nowIso = new Date().toISOString();

  for (const line of lines) {
    const dayMatch = line.match(
      /\b(mon|monday|tue|tuesday|wed|wednesday|thu|thursday|fri|friday|sat|saturday|sun|sunday)\b/i
    );
    const timeMatch = line.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
    const durMatch = line.match(/\b(\d+(?:\.\d+)?)\s*(h|hr|hrs|m|min|mins)\b/i);

    let cleanTitle = line
      .replace(
        /\b(mon|monday|tue|tuesday|wed|wednesday|thu|thursday|fri|friday|sat|saturday|sun|sunday)\b/gi,
        ''
      )
      .replace(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/gi, '')
      .replace(/\b(\d+(?:\.\d+)?)\s*(h|hr|hrs|m|min|mins)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanTitle) cleanTitle = line;

    let hour24 = 9;
    let timeStr = '9:00am';
    if (timeMatch) {
      let h = parseInt(timeMatch[1], 10);
      const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
      const mer = timeMatch[3].toLowerCase();
      if (mer === 'pm' && h < 12) h += 12;
      if (mer === 'am' && h === 12) h = 0;
      hour24 = h + m / 60;
      timeStr = `${timeMatch[1]}:${String(m).padStart(2, '0')}${mer}`;
    }

    let durHours = 1;
    let durLabel = '60m';
    if (durMatch) {
      const val = parseFloat(durMatch[1]);
      const unit = durMatch[2].toLowerCase();
      if (unit.startsWith('h')) {
        durHours = val;
        durLabel = `${val}h`;
      } else {
        durHours = Math.max(0.5, Math.round((val / 60) * 2) / 2);
        durLabel = `${val}m`;
      }
    }

    if (dayMatch) {
      const dayIdx = DAY_MAP[dayMatch[1].toLowerCase()] ?? 0;
      toWeek.push({
        id: createId('wb'),
        day: dayIdx,
        startHour: Math.max(6, Math.min(21, Math.floor(hour24))),
        duration: Math.max(0.5, Math.min(6, durHours)),
        title: cleanTitle,
        category: 'deep',
        done: false,
      });
    } else if (timeMatch) {
      toPlan.push({
        id: createId('p'),
        time: timeStr,
        hour: hour24,
        duration: durLabel,
        title: cleanTitle,
        category: 'deep',
        done: false,
      });
    } else {
      toTasks.push({
        id: createId('t'),
        text: cleanTitle,
        done: false,
        status: 'todo',
        priority: 'medium',
        quadrant: 'q2_schedule',
        category: 'personal',
        tags: [],
        subtasks: [],
        createdAt: nowIso,
      });
    }
  }

  return { toWeek, toPlan, toTasks };
}

export interface LiveToken {
  kind: 'date' | 'time' | 'category' | 'priority' | 'duration';
  label: string;
}

export interface ParsedQuickCapture {
  cleanTitle: string;
  dueDate?: string;
  timeStr?: string;
  hour24?: number;
  estimateMin?: number;
  category: TaskCategory;
  priority: TaskPriority;
  tokens: LiveToken[];
}

export function parseLiveQuickCapture(raw: string): ParsedQuickCapture {
  let working = raw;
  const tokens: LiveToken[] = [];

  let category: TaskCategory = 'personal';
  const catMatch = working.match(/#(deep|work|health|gym|personal|life|admin)\b/i);
  if (catMatch) {
    const tag = catMatch[1].toLowerCase();
    if (tag === 'deep' || tag === 'work') category = 'deep';
    else if (tag === 'health' || tag === 'gym') category = 'health';
    else if (tag === 'admin') category = 'admin';
    else category = 'personal';
    tokens.push({ kind: 'category', label: `#${tag}` });
    working = working.replace(catMatch[0], '');
  }

  let priority: TaskPriority = 'medium';
  const priMatch = working.match(/!(urgent|high|medium|med|low)\b/i);
  if (priMatch) {
    const p = priMatch[1].toLowerCase();
    priority = p === 'urgent' ? 'urgent' : p === 'high' ? 'high' : p === 'low' ? 'low' : 'medium';
    tokens.push({ kind: 'priority', label: `!${priority}` });
    working = working.replace(priMatch[0], '');
  }

  let dueDate: string | undefined;
  const todayMatch = working.match(/\btoday\b/i);
  const tomorrowMatch = working.match(/\btomorrow\b/i);
  const dayMatch = working.match(/\b(mon|monday|tue|tuesday|wed|wednesday|thu|thursday|fri|friday|sat|saturday|sun|sunday)\b/i);

  if (todayMatch) {
    dueDate = getTodayKey();
    tokens.push({ kind: 'date', label: 'Today' });
    working = working.replace(todayMatch[0], '');
  } else if (tomorrowMatch) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    dueDate = getTodayKey(d);
    tokens.push({ kind: 'date', label: 'Tomorrow' });
    working = working.replace(tomorrowMatch[0], '');
  } else if (dayMatch) {
    const targetDay = DAY_MAP[dayMatch[1].toLowerCase()] ?? 0; // 0 = Mon..6 = Sun
    const now = new Date();
    const curJs = now.getDay(); // 0=Sun
    const curMonIdx = curJs === 0 ? 6 : curJs - 1;
    let delta = targetDay - curMonIdx;
    if (delta <= 0) delta += 7;
    const targetDate = new Date(now);
    targetDate.setDate(now.getDate() + delta);
    dueDate = getTodayKey(targetDate);
    tokens.push({ kind: 'date', label: dayMatch[1] });
    working = working.replace(dayMatch[0], '');
  }

  let timeStr: string | undefined;
  let hour24: number | undefined;
  const timeMatch = working.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
  if (timeMatch) {
    let h = parseInt(timeMatch[1], 10);
    const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const mer = timeMatch[3].toLowerCase();
    if (mer === 'pm' && h < 12) h += 12;
    if (mer === 'am' && h === 12) h = 0;
    hour24 = h + m / 60;
    timeStr = `${timeMatch[1]}:${String(m).padStart(2, '0')}${mer}`;
    tokens.push({ kind: 'time', label: timeStr });
    working = working.replace(timeMatch[0], '');
  }

  let estimateMin: number | undefined;
  const durMatch = working.match(/\b(\d+(?:\.\d+)?)\s*(h|hr|hrs|m|min|mins)\b/i);
  if (durMatch) {
    const val = parseFloat(durMatch[1]);
    const isHrs = durMatch[2].toLowerCase().startsWith('h');
    estimateMin = Math.round(isHrs ? val * 60 : val);
    tokens.push({ kind: 'duration', label: isHrs ? `${val}h` : `${val}m` });
    working = working.replace(durMatch[0], '');
  }

  const cleanTitle = working.replace(/\s+/g, ' ').trim();
  return {
    cleanTitle: cleanTitle || raw.trim(),
    dueDate,
    timeStr,
    hour24,
    estimateMin,
    category,
    priority,
    tokens,
  };
}
