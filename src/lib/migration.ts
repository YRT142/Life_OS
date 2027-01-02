import { preserveFields, readable } from '../features/state/codec';
import type {
  DailyLogSnapshot,
  DailyRhythmStage,
  DripQuadrant,
  HabitFrequency,
  HabitItem,
  LifeOSState,
  LifeWheelPillar,
  MindMapNode,
  PlanItem,
  ProjectItem,
  QuarterMilestone,
  SkillItem,
  TaskCompletionEntry,
  TaskEnergy,
  TaskItem,
  TaskCategory,
  TaskLeverage,
  TaskRecurrence,
  WorkspaceView,
  XpLedgerEntry,
  YearlyGoalItem,
} from '../types/lifeos';
import {
  getCleanState,
  LEGACY_V1_KEY,
  SCHEMA_VERSION,
  STORAGE_KEY,
  createEmptyPixels,
} from './defaults';
import { getLocalDateKey, shiftDateKey } from '../utils/dailyRollover';
import { createStarterSkills, reconcileProgression } from '../utils/progressionEngine';
import {
  DEFAULT_SUPPLEMENTS,
  getStoredTheme,
} from '../utils/xpSystem';
import { createId } from './utils';

const VALID_VIEWS: WorkspaceView[] = [
  'today',
  'focus',
  'tasks',
  'week',
  'year2027',
  'maps',
  'analytics',
  'bookshelf',
  'budget',
  'health',
  'journal',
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

function asRecurrence(v: unknown): TaskRecurrence {
  return v === 'daily' || v === 'weekdays' || v === 'weekends' ? v : 'none';
}

function asHabitFrequency(v: unknown): HabitFrequency {
  return v === 'weekdays' || v === 'weekends' ? v : 'daily';
}

function asPillar(v: unknown): LifeWheelPillar {
  return v === 'Mind' ||
    v === 'Money' ||
    v === 'Family' ||
    v === 'Growth' ||
    v === 'Body' ||
    v === 'Work' ||
    v === 'Love'
    ? v
    : 'Work';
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
  if (!isRecord(raw) || !readable(raw)) return null;
  if (!isRecord(raw.today) && !isRecord(raw.year2027)) return null;

  const base = getCleanState();
  const nowIso = new Date().toISOString();
  const fallbackLocalKey = getLocalDateKey();

  const rawMeta = isRecord(raw.meta) ? raw.meta : {};
  const rawProfile = isRecord(raw.profile) ? raw.profile : {};
  const rawTargets = isRecord(rawProfile.targets) ? rawProfile.targets : {};
  const rawToday = isRecord(raw.today) ? raw.today : {};
  const rawWeek = isRecord(raw.week) ? raw.week : {};
  const rawYear = isRecord(raw.year2027) ? raw.year2027 : {};
  const rawWheel = isRecord(rawYear.wheel) ? rawYear.wheel : {};
  const rawMaps = isRecord(raw.maps) ? raw.maps : {};

  // Preserve stored lastActiveDate/dateKey cleanly so overnight rollover still triggers on hydration
  const prevDateKey = asString(
    raw.lastActiveDate,
    asString(rawToday.dateKey, fallbackLocalKey)
  );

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
          projectId: typeof t.projectId === 'string' ? t.projectId : undefined,
          goalId: typeof t.goalId === 'string' ? t.goalId : undefined,
          skillId: typeof t.skillId === 'string' ? t.skillId : undefined,
          recurrence: asRecurrence(t.recurrence),
          xpValue: typeof t.xpValue === 'number' && t.xpValue > 0 ? t.xpValue : undefined,
          rolloverCount: typeof t.rolloverCount === 'number' && t.rolloverCount >= 0 ? t.rolloverCount : 0,
          lastRolloverDate: typeof t.lastRolloverDate === 'string' ? t.lastRolloverDate : undefined,
          rolledOverFromDate: typeof t.rolledOverFromDate === 'string' ? t.rolledOverFromDate : undefined,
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
          completedDate: typeof t.completedDate === 'string' ? t.completedDate : undefined,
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

  // Skills, Projects, XP Ledger, Daily Logs & Task Completion History
  const skills: SkillItem[] =
    Array.isArray(raw.skills) && raw.skills.length > 0
      ? raw.skills.filter(isRecord).map((s) => ({
          id: asString(s.id, createId('skill')),
          name: asString(s.name, 'Skill'),
          category: asCategory(s.category),
          level: Math.max(1, asNumber(s.level, 1)),
          xp: Math.max(0, asNumber(s.xp, 0)),
          xpInLevel: Math.max(0, asNumber(s.xpInLevel, 0)),
          targetXpForNextLevel: Math.max(100, asNumber(s.targetXpForNextLevel, 100)),
          linkedGoalId: typeof s.linkedGoalId === 'string' ? s.linkedGoalId : undefined,
          linkedIdentity: typeof s.linkedIdentity === 'string' ? s.linkedIdentity : undefined,
        }))
      : createStarterSkills();

  const projects: ProjectItem[] = Array.isArray(raw.projects)
    ? raw.projects.filter(isRecord).map((p) => ({
        id: asString(p.id, createId('proj')),
        name: asString(p.name, 'Project'),
        goalId: typeof p.goalId === 'string' ? p.goalId : undefined,
        category: asCategory(p.category),
      }))
    : [];

  const xpLedger: Record<string, XpLedgerEntry> = {};
  if (isRecord(raw.xpLedger)) {
    for (const [k, val] of Object.entries(raw.xpLedger)) {
      if (isRecord(val) && typeof val.skillId === 'string') {
        xpLedger[k] = {
          skillId: val.skillId,
          xp: Math.max(0, asNumber(val.xp, 0)),
          date: asString(val.date, prevDateKey),
          reason: asString(val.reason, ''),
        };
      }
    }
  }

  const dailyLogs: Record<string, DailyLogSnapshot> = {};
  if (isRecord(raw.dailyLogs)) {
    for (const [dateKey, val] of Object.entries(raw.dailyLogs)) {
      if (isRecord(val)) {
        dailyLogs[dateKey] = {
          date: asString(val.date, dateKey),
          tasksCompleted: Math.max(0, asNumber(val.tasksCompleted, 0)),
          tasksPlanned: Math.max(0, asNumber(val.tasksPlanned, 0)),
          taskCompletionPct: Math.max(0, Math.min(100, asNumber(val.taskCompletionPct, 0))),
          habitsCompleted: Math.max(0, asNumber(val.habitsCompleted, 0)),
          habitsDue: Math.max(0, asNumber(val.habitsDue, 0)),
          habitCompletionPct: Math.max(0, Math.min(100, asNumber(val.habitCompletionPct, 0))),
          waterGlasses: typeof val.waterGlasses === 'number' ? Math.max(0, val.waterGlasses) : undefined,
          waterMl: Math.max(0, asNumber(val.waterMl, 0)),
          waterTargetMl: Math.max(250, asNumber(val.waterTargetMl, 2000)),
          waterGoalMet: asBoolean(val.waterGoalMet, false),
          focusMinutes: Math.max(0, asNumber(val.focusMinutes, 0)),
          timeAccuracyPct: typeof val.timeAccuracyPct === 'number' ? val.timeAccuracyPct : null,
          executionScore: typeof val.executionScore === 'number' ? val.executionScore : null,
          emotionalWave: typeof val.emotionalWave === 'number' ? val.emotionalWave : null,
          mood: Math.max(1, Math.min(5, asNumber(val.mood, 3))),
          sleepHrs: typeof val.sleepHrs === 'number' ? val.sleepHrs : null,
          moveMin: Math.max(0, asNumber(val.moveMin, 0)),
          readingPages: Math.max(0, asNumber(val.readingPages, 0)),
          morningGratitude: typeof val.morningGratitude === 'string' ? val.morningGratitude : undefined,
          oneLineADay: typeof val.oneLineADay === 'string' ? val.oneLineADay : undefined,
          dailyWin: typeof val.dailyWin === 'string' ? val.dailyWin : undefined,
          dailySnag: typeof val.dailySnag === 'string' ? val.dailySnag : undefined,
        };
      }
    }
  }

  const taskCompletionHistory: TaskCompletionEntry[] = Array.isArray(raw.taskCompletionHistory)
    ? raw.taskCompletionHistory.filter(isRecord).map((e) => ({
        id: asString(e.id, createId('tch')),
        taskId: asString(e.taskId, ''),
        text: asString(e.text, ''),
        date: asString(e.date, prevDateKey),
        completedAt: asString(e.completedAt, nowIso),
        skillId: typeof e.skillId === 'string' ? e.skillId : undefined,
        goalId: typeof e.goalId === 'string' ? e.goalId : undefined,
        project: typeof e.project === 'string' ? e.project : undefined,
        xpAwarded: Math.max(0, asNumber(e.xpAwarded, 10)),
      }))
    : [];

  const weeklyTemplate: Record<string, PlanItem[]> = {};
  if (isRecord(raw.weeklyTemplate)) {
    for (const [dayKey, arr] of Object.entries(raw.weeklyTemplate)) {
      if (Array.isArray(arr)) {
        weeklyTemplate[dayKey] = arr.filter(isRecord).map((p) => ({
          id: asString(p.id, createId('tpl')),
          taskId: typeof p.taskId === 'string' ? p.taskId : undefined,
          time: asString(p.time, '9:00am'),
          hour: asNumber(p.hour, 9),
          duration: asString(p.duration, '45m'),
          title: asString(p.title, 'Block'),
          category: asCategory(p.category),
          done: false,
        }));
      }
    }
  }

  const goals: YearlyGoalItem[] = Array.isArray(rawYear.goals)
    ? rawYear.goals.filter(isRecord).map((g) => ({
        id: asString(g.id, createId('goal')),
        title: asString(g.title, 'Goal'),
        pillar: asPillar(g.pillar),
        targetMetric: typeof g.targetMetric === 'string' ? g.targetMetric : undefined,
        manualOverridePct: typeof g.manualOverridePct === 'number' ? g.manualOverridePct : undefined,
      }))
    : [];

  const migratedState: LifeOSState = {
    meta: {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: asString(rawMeta.updatedAt, nowIso),
      onboarded: asBoolean(rawMeta.onboarded, defaultOnboarded),
      isSampleData: asBoolean(rawMeta.isSampleData, false),
      lastSyncedAt: typeof rawMeta.lastSyncedAt === 'string' ? rawMeta.lastSyncedAt : undefined,
    },
    lastActiveDate: prevDateKey,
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
      theme:
        rawProfile.theme === 'obsidian' ||
        rawProfile.theme === 'plum' ||
        rawProfile.theme === 'twilight' ||
        rawProfile.theme === 'dawn'
          ? rawProfile.theme
          : getStoredTheme(),
    },
    skills,
    projects,
    xpLedger,
    dailyLogs,
    taskCompletionHistory,
    weeklyTemplate,
    today: {
      dateKey: prevDateKey,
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
            taskId: typeof p.taskId === 'string' ? p.taskId : undefined,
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
      lastWaterGoalDate: typeof rawToday.lastWaterGoalDate === 'string' ? rawToday.lastWaterGoalDate : undefined,
      sleep: {
        days: sleepDays,
        selectedIndex: Math.max(0, Math.min(6, Math.round(asNumber(sleepRaw.selectedIndex, 6)))),
      },
      dailySleepHrs: typeof rawToday.dailySleepHrs === 'number' ? rawToday.dailySleepHrs : null,
      move: Math.max(0, asNumber(rawToday.move, 0)),
      habits: Array.isArray(rawToday.habits)
        ? rawToday.habits.filter(isRecord).map((h): HabitItem => {
            const legacyMask =
              Array.isArray(h.streak) && h.streak.length === 7
                ? h.streak.map((s) => Boolean(s))
                : [false, false, false, false, false, false, false];
            const completedDatesRaw = Array.isArray(h.completedDates)
              ? h.completedDates.filter((d): d is string => typeof d === 'string')
              : legacyMask
                  .map((done, i) => (done ? shiftDateKey(prevDateKey, i - 6) : null))
                  .filter((d): d is string => d !== null);
            return {
              id: asString(h.id, createId('h')),
              name: asString(h.name, 'Habit'),
              streak: legacyMask,
              completedDates: Array.from(new Set(completedDatesRaw)).sort(),
              frequency: asHabitFrequency(h.frequency),
              linkedGoalId: typeof h.linkedGoalId === 'string' ? h.linkedGoalId : undefined,
              linkedSkillId: typeof h.linkedSkillId === 'string' ? h.linkedSkillId : undefined,
              identityStatement: typeof h.identityStatement === 'string' ? h.identityStatement : undefined,
              category: h.category ? asCategory(h.category) : undefined,
            };
          })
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
            date: asString(c.date, prevDateKey),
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
            date: asString(f.date, prevDateKey),
            minutes: Math.max(1, asNumber(f.minutes, 25)),
            taskTitle: asString(f.taskTitle, 'Deep Work'),
            completedAt: asString(f.completedAt, nowIso),
          }))
        : [],
      rhythmStage: asRhythmStage(rawToday.rhythmStage),
      morningStartupCompleted: asBoolean(rawToday.morningStartupCompleted, false),
      eveningShutdownCompleted: asBoolean(rawToday.eveningShutdownCompleted, false),
      dailyExecutionScore: typeof rawToday.dailyExecutionScore === 'number' ? rawToday.dailyExecutionScore : null,
      dailyEmotionalWave: typeof rawToday.dailyEmotionalWave === 'number' ? rawToday.dailyEmotionalWave : null,
      weeklyIntention: asString(rawToday.weeklyIntention, ''),
      morningCheckin: isRecord(rawToday.morningCheckin)
        ? {
            gratitude: asString(rawToday.morningCheckin.gratitude, ''),
            winMove: asString(rawToday.morningCheckin.winMove, ''),
          }
        : { gratitude: '', winMove: '' },
      shutdownLogs: Array.isArray(rawToday.shutdownLogs)
        ? rawToday.shutdownLogs.filter(isRecord).map((s) => ({
            date: asString(s.date, prevDateKey),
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
      skyMode:
        rawToday.skyMode === 'sunrise' ||
        rawToday.skyMode === 'daylight' ||
        rawToday.skyMode === 'golden' ||
        rawToday.skyMode === 'night' ||
        rawToday.skyMode === 'auto'
          ? rawToday.skyMode
          : 'auto',
      energyPct: Math.max(0, Math.min(100, Math.round(asNumber(rawToday.energyPct, 75)))),
      steps: Math.max(0, Math.round(asNumber(rawToday.steps, 0))),
      supplements:
        Array.isArray(rawToday.supplements)
          ? rawToday.supplements.filter(isRecord).map((sup) => ({
              id: asString(sup.id, createId('sup')),
              name: asString(sup.name, 'Supplement'),
              dose: asString(sup.dose, ''),
              takenDates: Array.isArray(sup.takenDates)
                ? sup.takenDates.filter((d): d is string => typeof d === 'string')
                : [],
            }))
          : DEFAULT_SUPPLEMENTS.map((s) => ({ ...s, takenDates: [] })),
    },
    bookshelf:
      Array.isArray(raw.bookshelf)
        ? (raw.bookshelf as LifeOSState['bookshelf'])
        : [],
    budget: isRecord(raw.budget)
      ? { ...base.budget!, ...raw.budget }
      : {
          currency: 'INR',
          monthlyIncome: 0,
          transactions: [],
          jars: [],
        },
    health: isRecord(raw.health)
      ? { ...base.health!, ...raw.health }
      : { workouts: [], weeklyTargetMin: 180, meals: [] },
    journalMoments: isRecord(raw.journalMoments)
      ? { ...base.journalMoments!, ...raw.journalMoments }
      : { entries: {}, moments: [] },
    tasks,
    week: {
      showWeekend: asBoolean(rawWeek.showWeekend, false),
      sidebarOpen: asBoolean(rawWeek.sidebarOpen, true),
      blocks: Array.isArray(rawWeek.blocks)
        ? rawWeek.blocks.filter(isRecord).map((b) => ({
            id: asString(b.id, createId('wb')),
            taskId: typeof b.taskId === 'string' ? b.taskId : undefined,
            day: Math.max(0, Math.min(6, Math.round(asNumber(b.day, 0)))),
            startHour: Math.max(0, Math.min(23 + 59 / 60, asNumber(b.startHour, 9))),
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
      goals,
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

  return preserveFields(raw, reconcileProgression(migratedState, prevDateKey));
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
        return { state: normalized, migratedFromV1: true };
      }
    }
  } catch {
    // Fall back safely to clean state
  }

  return { state: getCleanState(), migratedFromV1: false };
}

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
    !!state.bookshelf?.length ||
    [state.budget, state.budget?.alternate].some(ledger => ledger &&
      (ledger.transactions.length || ledger.jars.length || Object.keys(ledger.monthlyCaps ?? {}).length)) ||
    !!state.health?.meals.length ||
    !!state.health?.workouts.length ||
    !!state.journalMoments?.moments.length ||
    Object.keys(state.journalMoments?.entries ?? {}).length > 0 ||
    state.profile.focusMinutes > 0
  );
}
