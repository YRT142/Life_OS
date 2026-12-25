import type {
  DailyRhythmStage,
  DripQuadrant,
  LifeOSState,
  MindMapNode,
  QuarterMilestone,
  TaskEnergy,
  TaskItem,
  TaskCategory,
  TaskLeverage,
  WorkspaceView,
} from '../types/lifeos';
import {
  getCleanState,
  LEGACY_V1_KEY,
  SCHEMA_VERSION,
  STORAGE_KEY,
  createEmptyPixels,
} from './defaults';
import { createId, getTodayKey } from './utils';

const VALID_VIEWS: WorkspaceView[] = [
  'today',
  'focus',
  'tasks',
  'week',
  'year2027',
  'maps',
  'analytics',
  'me',
];

function asDrip(v: unknown, priority: TaskItem['priority']): DripQuadrant {
  if (v === 'delegate' || v === 'replace' || v === 'invest' || v === 'produce') return v;
  if (priority === 'urgent' || priority === 'high') return 'produce';
  return 'invest';
}

function asEnergy(v: unknown): TaskEnergy | undefined {
  return v === 'charging' || v === 'draining' ? v : undefined;
}

function asLeverage(v: unknown): TaskLeverage | undefined {
  return v === 'high_impact' || v === 'admin' ? v : undefined;
}

function asRhythmStage(v: unknown): DailyRhythmStage {
  return v === 'startup' || v === 'command' || v === 'shutdown' ? v : 'command';
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function asNumber(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function asString(v: unknown, fallback: string): string {
  return typeof v === 'string' ? v : fallback;
}

function asBoolean(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

function asCategory(v: unknown): TaskCategory {
  return v === 'deep' || v === 'health' || v === 'personal' || v === 'admin' ? v : 'deep';
}

/**
 * Safely upgrades any v1 (nap_lifeos_v1), partial v2, or imported JSON object
 * into a strictly valid LifeOSState v2 structure.
 */
export function normalizeToV2(raw: unknown, defaultOnboarded = true): LifeOSState | null {
  if (!isRecord(raw)) return null;
  if (!isRecord(raw.today) && !isRecord(raw.year2027)) return null;

  const base = getCleanState();
  const nowIso = new Date().toISOString();

  const rawMeta = isRecord(raw.meta) ? raw.meta : {};
  const rawProfile = isRecord(raw.profile) ? raw.profile : {};
  const rawTargets = isRecord(rawProfile.targets) ? rawProfile.targets : {};
  const rawToday = isRecord(raw.today) ? raw.today : {};
  const rawWeek = isRecord(raw.week) ? raw.week : {};
  const rawYear = isRecord(raw.year2027) ? raw.year2027 : {};
  const rawWheel = isRecord(rawYear.wheel) ? rawYear.wheel : {};
  const rawMaps = isRecord(raw.maps) ? raw.maps : {};

  // Migrate tasks: prefer v2 `tasks[]`, fallback to legacy `today.list[]`
  let tasks: TaskItem[] = [];
  if (Array.isArray(raw.tasks)) {
    tasks = raw.tasks
      .filter(isRecord)
      .map((t): TaskItem => {
        const done = asBoolean(t.done, false);
        const status =
          t.status === 'backlog' || t.status === 'todo' || t.status === 'in_progress' || t.status === 'done'
            ? t.status
            : done
              ? 'done'
              : 'todo';
        const priority =
          t.priority === 'low' || t.priority === 'medium' || t.priority === 'high' || t.priority === 'urgent'
            ? t.priority
            : 'medium';
        const quadrant =
          t.quadrant === 'q1_do' ||
          t.quadrant === 'q2_schedule' ||
          t.quadrant === 'q3_delegate' ||
          t.quadrant === 'q4_eliminate'
            ? t.quadrant
            : priority === 'urgent' || priority === 'high'
              ? 'q1_do'
              : 'q2_schedule';
        return {
          id: asString(t.id, createId('t')),
          text: asString(t.text, 'Untitled task'),
          notes: typeof t.notes === 'string' ? t.notes : undefined,
          done,
          status,
          priority,
          quadrant,
          drip: asDrip(t.drip, priority),
          energy: asEnergy(t.energy),
          leverage: asLeverage(t.leverage),
          project: typeof t.project === 'string' && t.project.trim() ? t.project.trim() : undefined,
          rolloverCount: typeof t.rolloverCount === 'number' && t.rolloverCount >= 0 ? t.rolloverCount : 0,
          actualMinutes: typeof t.actualMinutes === 'number' && t.actualMinutes >= 0 ? t.actualMinutes : 0,
          scheduledDate: typeof t.scheduledDate === 'string' ? t.scheduledDate : undefined,
          category: asCategory(t.category),
          dueDate: typeof t.dueDate === 'string' ? t.dueDate : undefined,
          estimateMin: typeof t.estimateMin === 'number' ? t.estimateMin : undefined,
          tags: Array.isArray(t.tags) ? t.tags.filter((x): x is string => typeof x === 'string') : [],
          subtasks: Array.isArray(t.subtasks)
            ? t.subtasks.filter(isRecord).map((st) => ({
                id: asString(st.id, createId('st')),
                text: asString(st.text, ''),
                done: asBoolean(st.done, false),
              }))
            : [],
          createdAt: asString(t.createdAt, nowIso),
          completedAt: typeof t.completedAt === 'string' ? t.completedAt : undefined,
        };
      });
  } else if (Array.isArray(rawToday.list)) {
    tasks = rawToday.list
      .filter(isRecord)
      .map((l): TaskItem => {
        const done = asBoolean(l.done, false);
        return {
          id: asString(l.id, createId('t')),
          text: asString(l.text, 'Untitled task'),
          done,
          status: done ? 'done' : 'todo',
          priority: 'medium',
          quadrant: 'q2_schedule',
          category: 'personal',
          tags: [],
          subtasks: [],
          createdAt: nowIso,
          completedAt: done ? nowIso : undefined,
        };
      });
  }

  // Migrate quarters
  let quarters: QuarterMilestone[] = base.year2027.quarters;
  if (Array.isArray(rawYear.quarters) && rawYear.quarters.length > 0) {
    quarters = rawYear.quarters.filter(isRecord).map((qObj, idx) => {
      const qLabel = (['Q1', 'Q2', 'Q3', 'Q4'][idx] ?? 'Q1') as QuarterMilestone['q'];
      const q =
        qObj.q === 'Q1' || qObj.q === 'Q2' || qObj.q === 'Q3' || qObj.q === 'Q4'
          ? qObj.q
          : qLabel;
      return {
        id: asString(qObj.id, q.toLowerCase()),
        q,
        title: typeof qObj.title === 'string' ? qObj.title : undefined,
        items: Array.isArray(qObj.items)
          ? qObj.items.filter(isRecord).map((item) => ({
              id: asString(item.id, createId('qi')),
              text: asString(item.text, ''),
              done: asBoolean(item.done, false),
              actions: Array.isArray(item.actions)
                ? item.actions.filter(isRecord).map((a) => ({
                    id: asString(a.id, createId('qa')),
                    text: asString(a.text, ''),
                    done: asBoolean(a.done, false),
                  }))
                : [],
            }))
          : [],
      };
    });
  }

  // Migrate nodes
  const nodes: Record<string, MindMapNode> = {};
  if (isRecord(rawMaps.nodes)) {
    for (const [key, val] of Object.entries(rawMaps.nodes)) {
      if (isRecord(val)) {
        nodes[key] = {
          id: asString(val.id, key),
          label: asString(val.label, 'Node'),
          done: asBoolean(val.done, false),
          parentId: typeof val.parentId === 'string' ? val.parentId : null,
          children: Array.isArray(val.children)
            ? val.children.filter((c): c is string => typeof c === 'string')
            : [],
          offsetX: typeof val.offsetX === 'number' ? val.offsetX : 0,
          offsetY: typeof val.offsetY === 'number' ? val.offsetY : 0,
          color: typeof val.color === 'string' ? val.color : undefined,
        };
      }
    }
  }
  if (!nodes.root) {
    nodes.root = base.maps.nodes.root;
  }

  const sleepRaw = isRecord(rawToday.sleep) ? rawToday.sleep : {};
  const sleepDays =
    Array.isArray(sleepRaw.days) && sleepRaw.days.length === 7
      ? sleepRaw.days.map((d) => asNumber(d, 0))
      : base.today.sleep.days;

  const readingRaw = isRecord(rawToday.reading) ? rawToday.reading : {};
  const checkinRaw = isRecord(rawToday.checkin) ? rawToday.checkin : {};

  const activeViewRaw = raw.activeView;
  const activeView: WorkspaceView =
    typeof activeViewRaw === 'string' && VALID_VIEWS.includes(activeViewRaw as WorkspaceView)
      ? (activeViewRaw as WorkspaceView)
      : 'today';

  const pixels =
    Array.isArray(rawYear.pixels) && rawYear.pixels.length === 365
      ? rawYear.pixels.map((p) => Math.max(0, Math.min(4, Math.round(asNumber(p, 0)))))
      : createEmptyPixels();

  return {
    meta: {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: asString(rawMeta.updatedAt, nowIso),
      onboarded: asBoolean(rawMeta.onboarded, defaultOnboarded),
      isSampleData: asBoolean(rawMeta.isSampleData, false),
      lastSyncedAt: typeof rawMeta.lastSyncedAt === 'string' ? rawMeta.lastSyncedAt : undefined,
    },
    activeView,
    profile: {
      name: asString(rawProfile.name, base.profile.name),
      targets: {
        water: Math.max(1, asNumber(rawTargets.water, 8)),
        waterMlPerGlass: Math.max(50, asNumber(rawTargets.waterMlPerGlass, 250)),
        reading: Math.max(1, asNumber(rawTargets.reading, 20)),
        move: Math.max(5, asNumber(rawTargets.move, 45)),
        sleep: Math.max(4, asNumber(rawTargets.sleep, 7.5)),
      },
      focusMinutes: Math.max(0, asNumber(rawProfile.focusMinutes, 0)),
    },
    today: {
      dateKey: asString(rawToday.dateKey, getTodayKey()),
      top3: Array.isArray(rawToday.top3)
        ? rawToday.top3.filter(isRecord).slice(0, 3).map((item, i) => ({
            id: asString(item.id, `t${i + 1}`),
            text: asString(item.text, ''),
            done: asBoolean(item.done, false),
          }))
        : base.today.top3,
      plan: Array.isArray(rawToday.plan)
        ? rawToday.plan.filter(isRecord).map((p) => ({
            id: asString(p.id, createId('p')),
            time: asString(p.time, '9:00am'),
            hour: asNumber(p.hour, 9),
            duration: asString(p.duration, '45m'),
            title: asString(p.title, 'Block'),
            category: asCategory(p.category),
            done: asBoolean(p.done, false),
          }))
        : [],
      water: Math.max(0, asNumber(rawToday.water, 0)),
      waterHistory: Array.isArray(rawToday.waterHistory)
        ? rawToday.waterHistory.filter(isRecord).map((w) => ({
            id: asString(w.id, createId('wh')),
            timestamp: asString(w.timestamp, nowIso),
            amount: asNumber(w.amount, 1),
            ml: asNumber(w.ml, 250),
          }))
        : [],
      waterStreak: Math.max(0, asNumber(rawToday.waterStreak, 0)),
      sleep: {
        days: sleepDays,
        selectedIndex: Math.max(0, Math.min(6, Math.round(asNumber(sleepRaw.selectedIndex, 6)))),
      },
      move: Math.max(0, asNumber(rawToday.move, 0)),
      habits: Array.isArray(rawToday.habits)
        ? rawToday.habits.filter(isRecord).map((h) => ({
            id: asString(h.id, createId('h')),
            name: asString(h.name, 'Habit'),
            streak:
              Array.isArray(h.streak) && h.streak.length === 7
                ? h.streak.map((s) => Boolean(s))
                : [false, false, false, false, false, false, false],
            category: h.category ? asCategory(h.category) : undefined,
          }))
        : [],
      reading: {
        book: asString(readingRaw.book, ''),
        pagesToday: Math.max(0, asNumber(readingRaw.pagesToday, 0)),
        pagesWeek: Math.max(0, asNumber(readingRaw.pagesWeek, 0)),
      },
      checkin: {
        mood: Math.max(1, Math.min(5, Math.round(asNumber(checkinRaw.mood, 3)))),
        energy: Math.max(1, Math.min(5, Math.round(asNumber(checkinRaw.energy, 3)))),
      },
      checkinHistory: Array.isArray(rawToday.checkinHistory)
        ? rawToday.checkinHistory.filter(isRecord).map((c) => ({
            date: asString(c.date, getTodayKey()),
            mood: Math.max(1, Math.min(5, Math.round(asNumber(c.mood, 3)))),
            energy: Math.max(1, Math.min(5, Math.round(asNumber(c.energy, 3)))),
          }))
        : [],
      streaks: Array.isArray(rawToday.streaks)
        ? rawToday.streaks.filter(isRecord).map((s) => ({
            id: asString(s.id, createId('s')),
            name: asString(s.name, 'Streak'),
            days: Math.max(0, asNumber(s.days, 0)),
            milestone: Math.max(1, asNumber(s.milestone, 30)),
          }))
        : [],
      journal: Array.isArray(rawToday.journal)
        ? rawToday.journal.filter(isRecord).map((j) => ({
            id: asString(j.id, createId('j')),
            date: asString(j.date, ''),
            isoDate: typeof j.isoDate === 'string' ? j.isoDate : undefined,
            text: asString(j.text, ''),
          }))
        : [],
      focusHistory: Array.isArray(rawToday.focusHistory)
        ? rawToday.focusHistory.filter(isRecord).map((f) => ({
            id: asString(f.id, createId('f')),
            date: asString(f.date, getTodayKey()),
            minutes: Math.max(1, asNumber(f.minutes, 25)),
            taskTitle: asString(f.taskTitle, 'Deep Work'),
            completedAt: asString(f.completedAt, nowIso),
          }))
        : [],
      rhythmStage: asRhythmStage(rawToday.rhythmStage),
      weeklyIntention: asString(rawToday.weeklyIntention, ''),
      morningCheckin: isRecord(rawToday.morningCheckin)
        ? {
            gratitude: asString(rawToday.morningCheckin.gratitude, ''),
            winMove: asString(rawToday.morningCheckin.winMove, ''),
          }
        : { gratitude: '', winMove: '' },
      shutdownLogs: Array.isArray(rawToday.shutdownLogs)
        ? rawToday.shutdownLogs.filter(isRecord).map((s) => ({
            date: asString(s.date, getTodayKey()),
            executionScore: Math.max(1, Math.min(10, Math.round(asNumber(s.executionScore, 7)))),
            energyWave: Math.max(1, Math.min(10, Math.round(asNumber(s.energyWave, 7)))),
            win: asString(s.win, ''),
            snag: asString(s.snag, ''),
          }))
        : [],
      tomorrowTop3: Array.isArray(rawToday.tomorrowTop3)
        ? rawToday.tomorrowTop3.filter((x): x is string => typeof x === 'string').slice(0, 3)
        : ['', '', ''],
      focusPlaylistUrl: asString(rawToday.focusPlaylistUrl, ''),
    },
    tasks,
    week: {
      showWeekend: asBoolean(rawWeek.showWeekend, false),
      sidebarOpen: asBoolean(rawWeek.sidebarOpen, true),
      blocks: Array.isArray(rawWeek.blocks)
        ? rawWeek.blocks.filter(isRecord).map((b) => ({
            id: asString(b.id, createId('wb')),
            day: Math.max(0, Math.min(6, Math.round(asNumber(b.day, 0)))),
            startHour: Math.max(6, Math.min(21.5, asNumber(b.startHour, 9))),
            duration: Math.max(0.5, Math.min(8, asNumber(b.duration, 1))),
            title: asString(b.title, 'Block'),
            category: asCategory(b.category),
            done: asBoolean(b.done, false),
          }))
        : [],
    },
    year2027: {
      theme: asString(rawYear.theme, 'FOCUS').toUpperCase(),
      northStar: asString(rawYear.northStar, ''),
      wheel: {
        Mind: Math.max(1, Math.min(10, Math.round(asNumber(rawWheel.Mind, 5)))),
        Money: Math.max(1, Math.min(10, Math.round(asNumber(rawWheel.Money, 5)))),
        Family: Math.max(1, Math.min(10, Math.round(asNumber(rawWheel.Family, 5)))),
        Growth: Math.max(1, Math.min(10, Math.round(asNumber(rawWheel.Growth, 5)))),
        Body: Math.max(1, Math.min(10, Math.round(asNumber(rawWheel.Body, 5)))),
        Work: Math.max(1, Math.min(10, Math.round(asNumber(rawWheel.Work, 5)))),
        Love: Math.max(1, Math.min(10, Math.round(asNumber(rawWheel.Love, 5)))),
      },
      lowestAction: asString(rawYear.lowestAction, ''),
      pixels,
      quarters,
    },
    maps: {
      currentNodeId:
        typeof rawMaps.currentNodeId === 'string' && nodes[rawMaps.currentNodeId]
          ? rawMaps.currentNodeId
          : 'root',
      zoom: Math.max(0.35, Math.min(2.2, asNumber(rawMaps.zoom, 1))),
      panX: asNumber(rawMaps.panX, 0),
      panY: asNumber(rawMaps.panY, 0),
      nodes,
    },
  };
}

export function loadInitialState(): { state: LifeOSState; migratedFromV1: boolean } {
  try {
    const v2Raw = localStorage.getItem(STORAGE_KEY);
    if (v2Raw) {
      const parsed = JSON.parse(v2Raw) as unknown;
      const normalized = normalizeToV2(parsed, false);
      if (normalized) return { state: normalized, migratedFromV1: false };
    }

    const v1Raw = localStorage.getItem(LEGACY_V1_KEY);
    if (v1Raw) {
      const parsed = JSON.parse(v1Raw) as unknown;
      const normalized = normalizeToV2(parsed, true);
      if (normalized) {
        normalized.meta.schemaVersion = SCHEMA_VERSION;
        normalized.meta.updatedAt = new Date().toISOString();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        return { state: normalized, migratedFromV1: true };
      }
    }
  } catch {
    // Fall back safely to clean state
  }

  return { state: getCleanState(), migratedFromV1: false };
}

export function saveStateToLocal(state: LifeOSState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage quota full or blocked — ignore gracefully
  }
}

/**
 * Checks whether local state has meaningful user progress worth prompting to merge into a cloud account.
 */
export function hasMeaningfulLocalData(state: LifeOSState): boolean {
  if (state.meta.isSampleData) return false;
  return (
    state.tasks.length > 0 ||
    state.today.plan.length > 0 ||
    state.today.habits.length > 0 ||
    state.today.journal.length > 0 ||
    state.today.streaks.length > 0 ||
    state.today.water > 0 ||
    state.today.move > 0 ||
    state.today.reading.pagesToday > 0 ||
    state.week.blocks.length > 0 ||
    state.today.top3.some((t) => t.text.trim().length > 0) ||
    Object.keys(state.maps.nodes).length > 1 ||
    state.profile.focusMinutes > 0
  );
}
