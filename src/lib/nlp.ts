import type { CalendarBlock, PlanItem, TaskItem } from '../types/lifeos';
import { createId } from './utils';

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
