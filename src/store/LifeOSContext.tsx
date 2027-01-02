import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  useState,
} from 'react';
import type {
  BookItem,
  BudgetTransaction,
  CalendarBlock,
  DailyJournalEntry,
  DailyRhythmStage,
  DripQuadrant,
  EisenhowerQuadrant,
  HabitFrequency,
  LifeOSState,
  LifeWheelPillar,
  MealLogEntry,
  MindMapNode,
  MomentCard,
  PlanItem,
  ProfileTargets,
  QuarterMilestone,
  SavingsJar,
  SkillItem,
  SkyMode,
  TaskCategory,
  TaskItem,
  TaskStatus,
  ThemeId,
  ToastItem,
  ToastType,
  WorkoutSession,
  WorkspaceView,
  YearlyGoalItem,
} from '../types/lifeos';
import type {
  CopilotPriority,
  CopilotTargetsPatch,
  CopilotTask,
  CopilotTimeBlock,
} from '../types/copilot';
import {
  BLUEPRINT_DAY_KEYS,
  type BlueprintMindMapNode,
  type LifeOSBlueprintV1,
} from '../types/blueprint';
import { getCleanState, getSampleState } from '../lib/defaults';
import { normalizeToV2 } from '../lib/migration';
import {
  calculateTaskXpEstimate,
  getLocalDateKey,
  getWeekdayIndex,
  isScheduleDueOnDate,
  runDailyRollover,
  shiftDateKey,
} from '../utils/dailyRollover';
import { reconcileProgression } from '../utils/progressionEngine';
import {
  DEFAULT_SUPPLEMENTS,
  applyThemeAttribute,
} from '../utils/xpSystem';
import { createId, formatHourCompact, formatShortDate } from '../lib/utils';

import { restore, schedule, weekDate, type Removed } from '../features/planner/schedule';
import { blankHealth, groups, lockedSex, validGrams, withBody } from '../features/health/development';
import type { BodySex } from '../types/lifeos';

export type LifeOSAction =
  | { type: 'RESTORE_REMOVED'; removed: Removed }
  | { type: 'UNSCHEDULE_TASK'; id: string }
  | { type: 'SET_STATE'; payload: LifeOSState; preserveTimestamp?: boolean; hydratedOwner?: string }
  | { type: 'LOCK_BODY_SEX'; bodySex: BodySex; confirmed: true }
  | { type: 'SET_MACRO_GOALS'; protein: number; carbs: number }
  | { type: 'SET_VIEW'; view: WorkspaceView }
  | { type: 'SET_ONBOARDED'; value: boolean }
  | { type: 'LOAD_SAMPLE_TEMPLATE' }
  | { type: 'RESET_CLEAN' }
  | { type: 'UPDATE_PROFILE_NAME'; name: string }
  | { type: 'UPDATE_TARGET'; key: keyof ProfileTargets; value: number }
  | { type: 'TOGGLE_TOP3'; id: string }
  | { type: 'EDIT_TOP3'; id: string; text: string }
  | { type: 'REORDER_TOP3'; fromIndex: number; toIndex: number }
  | { type: 'ADD_PLAN_ITEM'; item: PlanItem }
  | { type: 'TOGGLE_PLAN_ITEM'; id: string }
  | { type: 'DELETE_PLAN_ITEM'; id: string }
  | { type: 'ADD_BRAIN_DUMP'; plan: PlanItem[]; blocks: CalendarBlock[]; tasks: TaskItem[] }
  | { type: 'UPDATE_WATER'; delta: number }
  | { type: 'RESET_WATER' }
  | { type: 'UNDO_WATER' }
  | { type: 'SELECT_SLEEP_DAY'; index: number }
  | { type: 'ADJUST_SLEEP'; delta: number }
  | { type: 'LOG_SLEEP'; date: string; hours: number }
  | { type: 'SET_ATMOSPHERE'; theme: ThemeId; skyMode: SkyMode }
  | { type: 'CHECK_HABIT'; id: string; date: string; done: boolean }
  | { type: 'UPDATE_MOVE'; delta: number }
  | {
      type: 'ADD_HABIT';
      name: string;
      category?: TaskCategory;
      frequency?: HabitFrequency;
      linkedGoalId?: string;
      linkedSkillId?: string;
      identityStatement?: string;
    }
  | { type: 'TOGGLE_HABIT_DAY'; id: string; dayIndex: number }
  | { type: 'DELETE_HABIT'; id: string }
  | { type: 'RUN_ROLLOVER'; todayKey?: string; force?: boolean }
  | { type: 'COMPLETE_MORNING_STARTUP' }
  | { type: 'MARK_EVENING_SHUTDOWN_DONE' }
  | {
      type: 'ADD_SKILL';
      name: string;
      category: TaskCategory;
      linkedGoalId?: string;
      linkedIdentity?: string;
    }
  | { type: 'UPDATE_SKILL'; id: string; patch: Partial<SkillItem> }
  | { type: 'DELETE_SKILL'; id: string }
  | { type: 'ADD_GOAL'; title: string; pillar: LifeWheelPillar; targetMetric?: string }
  | { type: 'UPDATE_GOAL'; id: string; patch: Partial<YearlyGoalItem> }
  | { type: 'DELETE_GOAL'; id: string }
  | { type: 'ADD_PROJECT'; name: string; goalId?: string; category: TaskCategory }
  | { type: 'UPDATE_BOOK_TITLE'; book: string }
  | { type: 'LOG_READING'; pages: number }
  | { type: 'SET_CHECKIN'; key: 'mood' | 'energy'; value: number }
  | { type: 'ADD_STREAK'; name: string; milestone?: number }
  | { type: 'INC_STREAK'; id: string }
  | { type: 'SLIP_STREAK'; id: string }
  | { type: 'DELETE_STREAK'; id: string }
  | { type: 'ADD_JOURNAL'; text: string }
  | { type: 'DELETE_JOURNAL'; id: string }
  | { type: 'SET_RHYTHM_STAGE'; stage: DailyRhythmStage }
  | { type: 'UPDATE_WEEKLY_INTENTION'; text: string }
  | { type: 'UPDATE_MORNING_CHECKIN'; key: 'gratitude' | 'winMove'; text: string }
  | { type: 'PUSH_TASK_TOMORROW'; id: string }
  | {
      type: 'SAVE_SHUTDOWN_LOG';
      executionScore: number;
      energyWave: number;
      win: string;
      snag: string;
    }
  | { type: 'SET_TOMORROW_TOP3'; titles: string[] }
  | { type: 'UPDATE_FOCUS_PLAYLIST'; url: string }
  | { type: 'LOG_FOCUS_SESSION'; minutes: number; taskTitle: string; taskId?: string }
  | { type: 'ADD_TASK'; task: TaskItem }
  | { type: 'UPDATE_TASK'; id: string; patch: Partial<TaskItem> }
  | { type: 'TOGGLE_TASK'; id: string }
  | { type: 'DELETE_TASK'; id: string }
  | { type: 'MOVE_TASK_STATUS'; id: string; status: TaskStatus }
  | { type: 'MOVE_TASK_QUADRANT'; id: string; quadrant: EisenhowerQuadrant }
  | { type: 'MOVE_TASK_DRIP'; id: string; drip: DripQuadrant }
  | { type: 'SCHEDULE_TASK_TODAY'; id: string; time?: string; hour?: number; duration?: string }
  | { type: 'SCHEDULE_TASK_WEEK'; taskId: string; day: number; startHour: number;
      date?: string; duration?: number; blockId?: string }
  | { type: 'TOGGLE_WEEKEND' }
  | { type: 'TOGGLE_WEEK_SIDEBAR' }
  | { type: 'ADD_BLOCK'; block: CalendarBlock }
  | { type: 'UPDATE_BLOCK'; id: string; patch: Partial<CalendarBlock> }
  | { type: 'DELETE_BLOCK'; id: string }
  | { type: 'UPDATE_THEME'; theme: string }
  | { type: 'UPDATE_NORTH_STAR'; northStar: string }
  | { type: 'UPDATE_WHEEL'; pillar: LifeWheelPillar; value: number }
  | { type: 'UPDATE_LOWEST_ACTION'; text: string }
  | { type: 'CYCLE_PIXEL'; index: number }
  | { type: 'TOGGLE_QUARTER_ITEM'; quarterId: string; itemId: string }
  | { type: 'ADD_QUARTER_ITEM'; quarterId: string; text: string }
  | { type: 'DELETE_QUARTER_ITEM'; quarterId: string; itemId: string }
  | { type: 'ADD_CASCADE_ACTION'; quarterId: string; itemId: string; text: string }
  | { type: 'TOGGLE_CASCADE_ACTION'; quarterId: string; itemId: string; actionId: string }
  | { type: 'DELETE_CASCADE_ACTION'; quarterId: string; itemId: string; actionId: string }
  | { type: 'SET_MAP_CURRENT'; nodeId: string }
  | { type: 'SET_MAP_VIEW'; zoom?: number; panX?: number; panY?: number }
  | { type: 'ADD_MAP_NODE'; parentId: string; label: string }
  | { type: 'EDIT_MAP_NODE'; nodeId: string; label: string }
  | { type: 'TOGGLE_MAP_NODE_DONE'; nodeId: string }
  | { type: 'MOVE_MAP_NODE'; nodeId: string; offsetX: number; offsetY: number }
  | { type: 'RESET_MAP_OFFSETS'; nodeId: string }
  | { type: 'DELETE_MAP_NODE'; nodeId: string }
  | {
      type: 'APPLY_COPILOT_PLAN';
      timeBlocks: CopilotTimeBlock[];
      tasks: CopilotTask[];
      topThree?: string[];
      targets?: CopilotTargetsPatch;
    }
  | {
      type: 'APPLY_BLUEPRINT';
      blueprint: LifeOSBlueprintV1;
      sections: {
        year2027: boolean;
        weekly: boolean;
        todayPlan: boolean;
        tasks: boolean;
        habitsAndTargets: boolean;
        mindMap: boolean;
      };
      rebuildMode: 'merge' | 'rebuild';
    }
  | { type: 'SET_PROFILE_THEME'; theme: ThemeId }
  | { type: 'SET_SKY_MODE'; skyMode: SkyMode }
  | { type: 'SET_ENERGY_PCT'; energyPct: number }
  | { type: 'ADD_STEPS'; delta: number }
  | { type: 'TOGGLE_SUPPLEMENT'; id: string }
  | { type: 'ADD_BOOK'; book: BookItem }
  | { type: 'UPDATE_BOOK'; id: string; patch: Partial<BookItem> }
  | { type: 'DELETE_BOOK'; id: string }
  | { type: 'SET_BUDGET_CURRENCY'; currency: 'INR' | 'USD' }
  | { type: 'SET_MONTHLY_INCOME'; amount: number }
  | { type: 'ADD_TRANSACTION'; tx: BudgetTransaction }
  | { type: 'DELETE_TRANSACTION'; id: string }
  | { type: 'ADD_JAR'; jar: SavingsJar }
  | { type: 'UPDATE_JAR_BALANCE'; id: string; delta: number }
  | { type: 'DELETE_JAR'; id: string }
  | { type: 'ADD_WORKOUT'; session: WorkoutSession }
  | { type: 'DELETE_WORKOUT'; id: string }
  | { type: 'ADD_MEAL'; meal: MealLogEntry }
  | { type: 'DELETE_MEAL'; id: string }
  | { type: 'SAVE_DAILY_JOURNAL'; entry: DailyJournalEntry }
  | { type: 'ADD_MOMENT'; moment: MomentCard }
  | { type: 'TOGGLE_MOMENT_FAV'; id: string }
  | { type: 'DELETE_MOMENT'; id: string }
  | { type: 'MARK_SYNCED'; syncedAt: string };

function touch(state: LifeOSState): LifeOSState {
  return {
    ...state,
    meta: {
      ...state.meta,
      updatedAt: new Date().toISOString(),
    },
  };
}

function touchAndReconcile(state: LifeOSState): LifeOSState {
  const todayKey = getLocalDateKey();
  const tasks = new Map(state.tasks.map(t => [t.id,t]));
  function project<T extends CalendarBlock | PlanItem>(item: T): T {
    const task = item.taskId && tasks.get(item.taskId);
    if (!task || (item.title === task.text && item.done === task.done && item.category === task.category))
      return item;
    return {...item, title:task.text, category:task.category, done:task.done};
  }
  return reconcileProgression(touch({...state, today:{...state.today, plan:state.today.plan.map(project)},
    week:{...state.week, blocks:state.week.blocks.map(project)}}), todayKey);
}

function parseHour24(value: string): number {
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) + Number(match[2]) / 60 : 9;
}

function waterProgress(state: LifeOSState, water: number) {
  const { dateKey, lastWaterGoalDate, waterStreak } = state.today;
  const goalMet = water >= state.profile.targets.water;
  if (goalMet && lastWaterGoalDate !== dateKey) {
    return { waterStreak: waterStreak + 1, lastWaterGoalDate: dateKey };
  }
  if (!goalMet && lastWaterGoalDate === dateKey) {
    const prior = shiftDateKey(dateKey, -1);
    return {
      waterStreak: Math.max(0, waterStreak - 1),
      lastWaterGoalDate: state.dailyLogs[prior]?.waterGoalMet ? prior : undefined,
    };
  }
  return {};
}

export function reducer(state: LifeOSState, action: LifeOSAction): LifeOSState {
  const nowIso = new Date().toISOString();
  const todayKey = getLocalDateKey();

  switch (action.type) {
    case 'SET_STATE': {
      const next = withBody(action.payload, lockedSex(state.health));
      return action.preserveTimestamp
        ? reconcileProgression(next, next.lastActiveDate || todayKey)
        : touchAndReconcile(next);
    }

    case 'RUN_ROLLOVER': {
      const target = action.todayKey ?? todayKey;
      const result = runDailyRollover(state, target, Boolean(action.force));
      if (!result.rolledOver && state.lastActiveDate === target) {
        return result.state;
      }
      return reconcileProgression(result.state, target);
    }

    case 'SET_VIEW':
      return touch({ ...state, activeView: action.view });

    case 'SET_ONBOARDED':
      return touch({
        ...state,
        meta: { ...state.meta, onboarded: action.value },
      });

    case 'LOAD_SAMPLE_TEMPLATE': {
      const sample = getSampleState(state.profile.name !== 'Explorer' ? state.profile.name : 'Alex');
      return touchAndReconcile(withBody({ ...sample, activeView: state.activeView }, lockedSex(state.health)));
    }

    case 'RESET_CLEAN': {
      const clean = getCleanState(state.profile.name);
      clean.meta.onboarded = true;
      return touchAndReconcile(withBody(clean, lockedSex(state.health)));
    }

    case 'UPDATE_PROFILE_NAME':
      return touch({
        ...state,
        profile: { ...state.profile, name: action.name.trim() || 'Explorer' },
      });

    case 'UPDATE_TARGET':
      return touch({
        ...state,
        profile: {
          ...state.profile,
          targets: {
            ...state.profile.targets,
            [action.key]: Math.max(1, action.value),
          },
        },
      });

    case 'TOGGLE_TOP3':
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          top3: state.today.top3.map((t) => (t.id === action.id ? { ...t, done: !t.done } : t)),
        },
      });

    case 'EDIT_TOP3':
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          top3: state.today.top3.map((t) => (t.id === action.id ? { ...t, text: action.text } : t)),
        },
      });

    case 'REORDER_TOP3': {
      const list = [...state.today.top3];
      const { fromIndex, toIndex } = action;
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= list.length ||
        toIndex >= list.length ||
        fromIndex === toIndex
      ) {
        return state;
      }
      const [moved] = list.splice(fromIndex, 1);
      list.splice(toIndex, 0, moved);
      return touch({
        ...state,
        today: { ...state.today, top3: list },
      });
    }

    case 'ADD_PLAN_ITEM': {
      const plan = [...state.today.plan, action.item].sort((a, b) => a.hour - b.hour);
      return touchAndReconcile({ ...state, today: { ...state.today, plan } });
    }

    case 'TOGGLE_PLAN_ITEM': {
      const taskId = state.today.plan.find(item => item.id === action.id)?.taskId;
      if (taskId && state.tasks.some(task => task.id === taskId)) {
        return reducer(state, {type:'TOGGLE_TASK', id:taskId});
      }
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          plan: state.today.plan.map((p) => (p.id === action.id ? { ...p, done: !p.done } : p)),
        },
      });

    }

    case 'DELETE_PLAN_ITEM':
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          plan: state.today.plan.filter((p) => p.id !== action.id),
        },
      });

    case 'ADD_BRAIN_DUMP':
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          plan: [...state.today.plan, ...action.plan].sort((a, b) => a.hour - b.hour),
        },
        week: {
          ...state.week,
          blocks: [...state.week.blocks, ...action.blocks],
        },
        tasks: [
          ...action.tasks.map((t) => ({
            ...t,
            scheduledDate: t.scheduledDate ?? todayKey,
            xpValue: t.xpValue ?? calculateTaskXpEstimate(t),
          })),
          ...state.tasks,
        ],
      });

    case 'UPDATE_WATER': {
      const goal = state.profile.targets.water || 8;
      const next = Math.max(0, Math.min(goal + 6, state.today.water + action.delta));
      if (next === state.today.water) return state;
      const actualDelta = next - state.today.water;
      const entry = {
        id: createId('wh'),
        timestamp: nowIso,
        amount: actualDelta,
        ml: actualDelta * (state.profile.targets.waterMlPerGlass || 250),
      };
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          water: next,
          waterHistory: [entry, ...state.today.waterHistory].slice(0, 40),
          ...waterProgress(state, next),
        },
      });
    }

    case 'UNDO_WATER': {
      if (state.today.waterHistory.length === 0) return state;
      const [latest, ...rest] = state.today.waterHistory;
      const next = Math.max(0, state.today.water - latest.amount);
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          water: next,
          waterHistory: rest,
          ...waterProgress(state, next),
        },
      });
    }

    case 'RESET_WATER':
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          water: 0,
          waterHistory: [],
          ...waterProgress(state, 0),
        },
      });

    case 'SELECT_SLEEP_DAY':
      return touch({
        ...state,
        today: {
          ...state.today,
          sleep: { ...state.today.sleep, selectedIndex: Math.max(0, Math.min(6, action.index)) },
        },
      });

    case 'LOG_SLEEP': {
      const { date, hours } = action;
      if (state.today.dateKey !== todayKey || date > todayKey || !Number.isFinite(hours) ||
          hours < 0 || hours > 12 || !Number.isInteger(hours * 4)) return state;
      const slot = getWeekdayIndex(date);
      const days = [...state.today.sleep.days];
      if (date === todayKey) {
        days[slot] = hours;
        return touchAndReconcile({ ...state, today: {
          ...state.today, dailySleepHrs: hours, sleep: { ...state.today.sleep, days },
        } });
      }
      const log = state.dailyLogs[date];
      if (!log || log.date !== date) return state;
      // An older week can share today's weekday index, but never its live slot.
      if (date >= shiftDateKey(todayKey, -getWeekdayIndex(todayKey))) days[slot] = hours;
      return touch({ ...state,
        dailyLogs: { ...state.dailyLogs, [date]: { ...log, sleepHrs: hours } },
        today: { ...state.today, sleep: { ...state.today.sleep, days } },
      });
    }

    case 'ADJUST_SLEEP': {
      const idx = state.today.sleep.selectedIndex;
      const nextDays = [...state.today.sleep.days];
      nextDays[idx] = Math.max(0, Math.min(14, Number((nextDays[idx] + action.delta).toFixed(1))));
      const todaySlotIdx = getWeekdayIndex(todayKey);
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          sleep: { ...state.today.sleep, days: nextDays },
          dailySleepHrs:
            idx === todaySlotIdx ? nextDays[idx] : state.today.dailySleepHrs ?? null,
        },
      });
    }

    case 'UPDATE_MOVE':
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          move: Math.max(0, state.today.move + action.delta),
        },
      });

    case 'ADD_HABIT':
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          habits: [
            ...state.today.habits,
            {
              id: createId('h'),
              name: action.name.trim(),
              streak: [false, false, false, false, false, false, false],
              completedDates: [],
              frequency: action.frequency ?? 'daily',
              linkedGoalId: action.linkedGoalId,
              linkedSkillId: action.linkedSkillId,
              identityStatement: action.identityStatement,
              category: action.category ?? 'health',
            },
          ],
        },
      });

    case 'CHECK_HABIT': {
      const habit = state.today.habits.find(item => item.id === action.id);
      if (!habit || action.date !== todayKey || action.date !== state.today.dateKey ||
          !isScheduleDueOnDate(habit.frequency ?? 'daily', action.date) ||
          habit.completedDates.includes(action.date) === action.done) return state;
      return reducer(state, { type: 'TOGGLE_HABIT_DAY', id: action.id, dayIndex: 6 });
    }

    case 'TOGGLE_HABIT_DAY': {
      const targetDateKey = shiftDateKey(todayKey, action.dayIndex - 6);
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          habits: state.today.habits.map((h) => {
            if (h.id !== action.id) return h;
            const prevDates = Array.isArray(h.completedDates) ? h.completedDates : [];
            const exists = prevDates.includes(targetDateKey);
            const nextDates = exists
              ? prevDates.filter((d) => d !== targetDateKey)
              : [...prevDates, targetDateKey];
            const nextStreak = [...h.streak];
            nextStreak[action.dayIndex] = !exists;
            return {
              ...h,
              completedDates: Array.from(new Set(nextDates)).sort(),
              streak: nextStreak,
            };
          }),
        },
      });
    }

    case 'DELETE_HABIT':
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          habits: state.today.habits.filter((h) => h.id !== action.id),
        },
      });

    case 'UPDATE_BOOK_TITLE':
      return touch({
        ...state,
        today: {
          ...state.today,
          reading: { ...state.today.reading, book: action.book },
        },
      });

    case 'LOG_READING':
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          reading: {
            ...state.today.reading,
            pagesToday: Math.max(0, state.today.reading.pagesToday + action.pages),
            pagesWeek: Math.max(0, state.today.reading.pagesWeek + action.pages),
          },
        },
      });

    case 'SET_CHECKIN': {
      const nextCheckin = { ...state.today.checkin, [action.key]: action.value };
      const existingIdx = state.today.checkinHistory.findIndex((c) => c.date === todayKey);
      const nextHistory = [...state.today.checkinHistory];
      if (existingIdx >= 0) {
        nextHistory[existingIdx] = { date: todayKey, ...nextCheckin };
      } else {
        nextHistory.push({ date: todayKey, ...nextCheckin });
      }
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          checkin: nextCheckin,
          checkinHistory: nextHistory.slice(-30),
        },
      });
    }

    case 'ADD_STREAK':
      return touch({
        ...state,
        today: {
          ...state.today,
          streaks: [
            ...state.today.streaks,
            { id: createId('s'), name: action.name.trim(), days: 0, milestone: action.milestone ?? 30 },
          ],
        },
      });

    case 'INC_STREAK':
      return touch({
        ...state,
        today: {
          ...state.today,
          streaks: state.today.streaks.map((s) => (s.id === action.id ? { ...s, days: s.days + 1 } : s)),
        },
      });

    case 'SLIP_STREAK':
      return touch({
        ...state,
        today: {
          ...state.today,
          streaks: state.today.streaks.map((s) => (s.id === action.id ? { ...s, days: 0 } : s)),
        },
      });

    case 'DELETE_STREAK':
      return touch({
        ...state,
        today: {
          ...state.today,
          streaks: state.today.streaks.filter((s) => s.id !== action.id),
        },
      });

    case 'ADD_JOURNAL':
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          journal: [
            { id: createId('j'), date: formatShortDate(), isoDate: todayKey, text: action.text.trim() },
            ...state.today.journal,
          ],
        },
      });

    case 'DELETE_JOURNAL':
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          journal: state.today.journal.filter((j) => j.id !== action.id),
        },
      });

    case 'SET_RHYTHM_STAGE':
      return touch({
        ...state,
        today: { ...state.today, rhythmStage: action.stage },
      });

    case 'UPDATE_WEEKLY_INTENTION':
      return touch({
        ...state,
        today: { ...state.today, weeklyIntention: action.text },
      });

    case 'UPDATE_MORNING_CHECKIN':
      return touch({
        ...state,
        today: {
          ...state.today,
          morningCheckin: {
            gratitude: state.today.morningCheckin?.gratitude ?? '',
            winMove: state.today.morningCheckin?.winMove ?? '',
            [action.key]: action.text,
          },
        },
      });

    case 'PUSH_TASK_TOMORROW': {
      const task = state.tasks.find(t => t.id === action.id);
      if (!task) return state;
      const date = shiftDateKey(todayKey,1);
      const next = reducer(state,{type:'UPDATE_TASK',id:task.id,patch:{
        status:'todo', rolloverCount:(task.rolloverCount ?? 0)+1, scheduledDate:date,
      }});
      const block = state.week.blocks.find(b => b.taskId === task.id);
      return block ? schedule(next,task.id,date,block.startHour) : next;
    }

    case 'SAVE_SHUTDOWN_LOG': {
      const logs = [...(state.today.shutdownLogs ?? [])];
      const existingIdx = logs.findIndex((l) => l.date === todayKey);
      const entry = {
        date: todayKey,
        executionScore: Math.max(1, Math.min(10, action.executionScore)),
        energyWave: Math.max(1, Math.min(10, action.energyWave)),
        win: action.win.trim(),
        snag: action.snag.trim(),
      };
      if (existingIdx >= 0) logs[existingIdx] = entry;
      else logs.push(entry);
      return touchAndReconcile({
        ...state,
        today: {
          ...state.today,
          shutdownLogs: logs.slice(-30),
          dailyExecutionScore: entry.executionScore,
          dailyEmotionalWave: entry.energyWave,
          eveningShutdownCompleted: true,
        },
      });
    }

    case 'COMPLETE_MORNING_STARTUP':
      return touch({
        ...state,
        today: { ...state.today, morningStartupCompleted: true },
      });

    case 'MARK_EVENING_SHUTDOWN_DONE':
      return touch({
        ...state,
        today: { ...state.today, eveningShutdownCompleted: true },
      });

    case 'ADD_SKILL':
      return touchAndReconcile({
        ...state,
        skills: [
          ...state.skills,
          {
            id: createId('skill'),
            name: action.name.trim(),
            category: action.category,
            level: 1,
            xp: 0,
            xpInLevel: 0,
            targetXpForNextLevel: 100,
            linkedGoalId: action.linkedGoalId,
            linkedIdentity: action.linkedIdentity,
          },
        ],
      });

    case 'UPDATE_SKILL':
      return touchAndReconcile({
        ...state,
        skills: state.skills.map((s) => (s.id === action.id ? { ...s, ...action.patch } : s)),
      });

    case 'DELETE_SKILL':
      return touchAndReconcile({
        ...state,
        skills: state.skills.filter((s) => s.id !== action.id),
      });

    case 'ADD_GOAL':
      return touchAndReconcile({
        ...state,
        year2027: {
          ...state.year2027,
          goals: [
            ...(state.year2027.goals ?? []),
            {
              id: createId('goal'),
              title: action.title.trim(),
              pillar: action.pillar,
              targetMetric: action.targetMetric?.trim() || undefined,
            },
          ],
        },
      });

    case 'UPDATE_GOAL':
      return touchAndReconcile({
        ...state,
        year2027: {
          ...state.year2027,
          goals: (state.year2027.goals ?? []).map((g) =>
            g.id === action.id ? { ...g, ...action.patch } : g
          ),
        },
      });

    case 'DELETE_GOAL':
      return touchAndReconcile({
        ...state,
        year2027: {
          ...state.year2027,
          goals: (state.year2027.goals ?? []).filter((g) => g.id !== action.id),
        },
      });

    case 'ADD_PROJECT':
      return touchAndReconcile({
        ...state,
        projects: [
          ...state.projects,
          { id: createId('proj'), name: action.name.trim(), goalId: action.goalId, category: action.category },
        ],
      });

    case 'SET_TOMORROW_TOP3':
      return touch({
        ...state,
        today: { ...state.today, tomorrowTop3: action.titles.slice(0, 3) },
      });

    case 'UPDATE_FOCUS_PLAYLIST':
      return touch({
        ...state,
        today: { ...state.today, focusPlaylistUrl: action.url },
      });

    case 'LOG_FOCUS_SESSION': {
      const matchedTasks = state.tasks.map((t) => {
        const match =
          (action.taskId && t.id === action.taskId) ||
          (!action.taskId && t.text.trim().toLowerCase() === action.taskTitle.trim().toLowerCase());
        if (!match) return t;
        return {
          ...t,
          actualMinutes: (t.actualMinutes ?? 0) + action.minutes,
        };
      });
      return touchAndReconcile({
        ...state,
        profile: {
          ...state.profile,
          focusMinutes: state.profile.focusMinutes + action.minutes,
        },
        tasks: matchedTasks,
        today: {
          ...state.today,
          focusHistory: [
            {
              id: createId('f'),
              date: todayKey,
              minutes: action.minutes,
              taskTitle: action.taskTitle,
              completedAt: nowIso,
            },
            ...state.today.focusHistory,
          ].slice(0, 100),
        },
      });
    }

    case 'ADD_TASK':
      return touchAndReconcile({
        ...state,
        tasks: [
          {
            ...action.task,
            xpValue: action.task.xpValue ?? calculateTaskXpEstimate(action.task),
            completedDate: action.task.done ? action.task.completedDate ?? todayKey : undefined,
          },
          ...state.tasks,
        ],
      });

    case 'UPDATE_TASK':
      return touchAndReconcile({
        ...state,
        tasks: state.tasks.map((t) => {
          if (t.id !== action.id) return t;
          const next = { ...t, ...action.patch };
          if (action.patch.status === 'done') {
            next.done = true;
            next.completedAt = next.completedAt ?? nowIso;
            next.completedDate = next.completedDate ?? todayKey;
          } else if (action.patch.status) {
            next.done = false;
            next.completedAt = undefined;
            next.completedDate = undefined;
          } else if (typeof action.patch.done === 'boolean') {
            next.status = action.patch.done ? 'done' : 'todo';
            next.completedAt = action.patch.done ? next.completedAt ?? nowIso : undefined;
            next.completedDate = action.patch.done ? next.completedDate ?? todayKey : undefined;
          }
          next.xpValue = next.xpValue ?? calculateTaskXpEstimate(next);
          return next;
        }),
      });

    case 'TOGGLE_TASK':
      return touchAndReconcile({
        ...state,
        tasks: state.tasks.map((t) => {
          if (t.id !== action.id) return t;
          const done = !t.done;
          return {
            ...t,
            done,
            status: done ? 'done' : 'todo',
            completedAt: done ? nowIso : undefined,
            completedDate: done ? todayKey : undefined,
            xpValue: t.xpValue ?? calculateTaskXpEstimate(t),
          };
        }),
      });

    case 'RESTORE_REMOVED': {
      const next = restore(state,action.removed);
      return next === state ? state : touchAndReconcile(next);
    }

    case 'UNSCHEDULE_TASK':
      return touchAndReconcile({
        ...state, tasks:state.tasks.map(t => t.id === action.id ? {...t,scheduledDate:undefined} : t),
        today:{...state.today,plan:state.today.plan.filter(p => p.taskId !== action.id)},
        week:{...state.week,blocks:state.week.blocks.filter(b => b.taskId !== action.id)},
      });

    case 'DELETE_TASK':
      return touchAndReconcile({
        ...state, tasks: state.tasks.filter(t => t.id !== action.id),
        today: {...state.today, plan: state.today.plan.filter(p => p.taskId !== action.id)},
        week: {...state.week, blocks: state.week.blocks.filter(b => b.taskId !== action.id)},
      });

    case 'MOVE_TASK_STATUS':
      return touchAndReconcile({
        ...state,
        tasks: state.tasks.map((t) => {
          if (t.id !== action.id) return t;
          const done = action.status === 'done';
          return {
            ...t,
            status: action.status,
            done,
            completedAt: done ? t.completedAt ?? nowIso : undefined,
            completedDate: done ? t.completedDate ?? todayKey : undefined,
            xpValue: t.xpValue ?? calculateTaskXpEstimate(t),
          };
        }),
      });

    case 'MOVE_TASK_QUADRANT':
      return touch({
        ...state,
        tasks: state.tasks.map((t) => (t.id === action.id ? { ...t, quadrant: action.quadrant } : t)),
      });

    case 'MOVE_TASK_DRIP':
      return touch({
        ...state,
        tasks: state.tasks.map((t) => (t.id === action.id ? { ...t, drip: action.drip } : t)),
      });

    case 'SCHEDULE_TASK_TODAY': {
      const duration = action.duration?.match(/^(\d+(?:\.\d+)?)([hm])$/);
      const hours = duration ? Number(duration[1]) / (duration[2] === 'm' ? 60 : 1) : undefined;
      const next = schedule(state,action.id,todayKey,action.hour ?? 16,hours);
      return next === state ? state : touchAndReconcile(next);
    }

    case 'SCHEDULE_TASK_WEEK': {
      if (!Number.isInteger(action.day) || action.day < 0 || action.day > 6) return state;
      const date = action.date ?? weekDate(todayKey,action.day);
      if (getWeekdayIndex(date) !== action.day) return state;
      const next = schedule(state,action.taskId,date,action.startHour,action.duration,action.blockId);
      return next === state ? state : touchAndReconcile(next);
    }

    case 'TOGGLE_WEEKEND':
      return touch({
        ...state,
        week: { ...state.week, showWeekend: !state.week.showWeekend },
      });

    case 'TOGGLE_WEEK_SIDEBAR':
      return touch({
        ...state,
        week: { ...state.week, sidebarOpen: !state.week.sidebarOpen },
      });

    case 'ADD_BLOCK':
      return touch({
        ...state,
        week: { ...state.week, blocks: [...state.week.blocks, action.block] },
      });

    case 'UPDATE_BLOCK': {
      const block = state.week.blocks.find(b => b.id === action.id);
      if (!block) return state;
      const {day,startHour,duration,title,category,done} = {...block,...action.patch};
      const task = state.tasks.find(t => t.id === block.taskId);
      if (!task) return touch({...state, week:{...state.week, blocks:state.week.blocks.map(b =>
        b === block ? {...b,day,startHour,duration,title,category,done} : b)}});
      const date = day === block.day && task.scheduledDate && getWeekdayIndex(task.scheduledDate) === day
        ? task.scheduledDate : weekDate(todayKey,day);
      const next = schedule(state,task.id,date,startHour,duration,block.id);
      if (next === state) return state;
      return reducer(next,{type:'UPDATE_TASK',id:task.id,patch:{
        text:action.patch.title ?? task.text, category:action.patch.category ?? task.category,
        ...(action.patch.done == null ? {} : {done}),
      }});
    }

    case 'DELETE_BLOCK':
      return touch({
        ...state,
        week: { ...state.week, blocks: state.week.blocks.filter((b) => b.id !== action.id) },
      });

    case 'UPDATE_THEME':
      return touch({
        ...state,
        year2027: { ...state.year2027, theme: action.theme.trim().toUpperCase() || 'FOCUS' },
      });

    case 'UPDATE_NORTH_STAR':
      return touch({
        ...state,
        year2027: { ...state.year2027, northStar: action.northStar },
      });

    case 'UPDATE_WHEEL':
      return touch({
        ...state,
        year2027: {
          ...state.year2027,
          wheel: { ...state.year2027.wheel, [action.pillar]: action.value },
        },
      });

    case 'UPDATE_LOWEST_ACTION':
      return touch({
        ...state,
        year2027: { ...state.year2027, lowestAction: action.text },
      });

    case 'CYCLE_PIXEL': {
      const nextPixels = [...state.year2027.pixels];
      nextPixels[action.index] = ((nextPixels[action.index] ?? 0) + 1) % 5;
      return touch({
        ...state,
        year2027: { ...state.year2027, pixels: nextPixels },
      });
    }

    case 'TOGGLE_QUARTER_ITEM':
      return touch({
        ...state,
        year2027: {
          ...state.year2027,
          quarters: state.year2027.quarters.map((q) =>
            q.id === action.quarterId
              ? {
                  ...q,
                  items: q.items.map((it) =>
                    it.id === action.itemId ? { ...it, done: !it.done } : it
                  ),
                }
              : q
          ),
        },
      });

    case 'ADD_QUARTER_ITEM':
      return touch({
        ...state,
        year2027: {
          ...state.year2027,
          quarters: state.year2027.quarters.map((q) =>
            q.id === action.quarterId
              ? {
                  ...q,
                  items: [...q.items, { id: createId('qi'), text: action.text.trim(), done: false, actions: [] }],
                }
              : q
          ),
        },
      });

    case 'DELETE_QUARTER_ITEM':
      return touch({
        ...state,
        year2027: {
          ...state.year2027,
          quarters: state.year2027.quarters.map((q) =>
            q.id === action.quarterId
              ? { ...q, items: q.items.filter((it) => it.id !== action.itemId) }
              : q
          ),
        },
      });

    case 'ADD_CASCADE_ACTION':
      return touch({
        ...state,
        year2027: {
          ...state.year2027,
          quarters: state.year2027.quarters.map((q) =>
            q.id === action.quarterId
              ? {
                  ...q,
                  items: q.items.map((it) =>
                    it.id === action.itemId
                      ? {
                          ...it,
                          actions: [
                            ...(it.actions ?? []),
                            { id: createId('qa'), text: action.text.trim(), done: false },
                          ],
                        }
                      : it
                  ),
                }
              : q
          ),
        },
      });

    case 'TOGGLE_CASCADE_ACTION':
      return touch({
        ...state,
        year2027: {
          ...state.year2027,
          quarters: state.year2027.quarters.map((q) =>
            q.id === action.quarterId
              ? {
                  ...q,
                  items: q.items.map((it) =>
                    it.id === action.itemId
                      ? {
                          ...it,
                          actions: (it.actions ?? []).map((a) =>
                            a.id === action.actionId ? { ...a, done: !a.done } : a
                          ),
                        }
                      : it
                  ),
                }
              : q
          ),
        },
      });

    case 'DELETE_CASCADE_ACTION':
      return touch({
        ...state,
        year2027: {
          ...state.year2027,
          quarters: state.year2027.quarters.map((q) =>
            q.id === action.quarterId
              ? {
                  ...q,
                  items: q.items.map((it) =>
                    it.id === action.itemId
                      ? {
                          ...it,
                          actions: (it.actions ?? []).filter((a) => a.id !== action.actionId),
                        }
                      : it
                  ),
                }
              : q
          ),
        },
      });

    case 'SET_MAP_CURRENT':
      if (!state.maps.nodes[action.nodeId]) return state;
      return touch({
        ...state,
        maps: { ...state.maps, currentNodeId: action.nodeId, panX: 0, panY: 0 },
      });

    case 'SET_MAP_VIEW':
      return {
        ...state,
        maps: {
          ...state.maps,
          zoom: action.zoom ?? state.maps.zoom,
          panX: action.panX ?? state.maps.panX,
          panY: action.panY ?? state.maps.panY,
        },
      };

    case 'ADD_MAP_NODE': {
      const parent = state.maps.nodes[action.parentId];
      if (!parent) return state;
      const newId = createId('node');
      return touch({
        ...state,
        maps: {
          ...state.maps,
          nodes: {
            ...state.maps.nodes,
            [parent.id]: { ...parent, children: [...parent.children, newId] },
            [newId]: {
              id: newId,
              label: action.label.trim(),
              done: false,
              parentId: parent.id,
              children: [],
              offsetX: 0,
              offsetY: 0,
            },
          },
        },
      });
    }

    case 'EDIT_MAP_NODE': {
      const node = state.maps.nodes[action.nodeId];
      if (!node) return state;
      return touch({
        ...state,
        maps: {
          ...state.maps,
          nodes: {
            ...state.maps.nodes,
            [node.id]: { ...node, label: action.label.trim() || node.label },
          },
        },
      });
    }

    case 'TOGGLE_MAP_NODE_DONE': {
      const node = state.maps.nodes[action.nodeId];
      if (!node) return state;
      return touch({
        ...state,
        maps: {
          ...state.maps,
          nodes: {
            ...state.maps.nodes,
            [node.id]: { ...node, done: !node.done },
          },
        },
      });
    }

    case 'MOVE_MAP_NODE': {
      const node = state.maps.nodes[action.nodeId];
      if (!node) return state;
      return touch({
        ...state,
        maps: {
          ...state.maps,
          nodes: {
            ...state.maps.nodes,
            [node.id]: { ...node, offsetX: action.offsetX, offsetY: action.offsetY },
          },
        },
      });
    }

    case 'RESET_MAP_OFFSETS': {
      const parent = state.maps.nodes[action.nodeId];
      if (!parent) return state;
      const nextNodes = { ...state.maps.nodes };
      for (const childId of parent.children) {
        if (nextNodes[childId]) {
          nextNodes[childId] = { ...nextNodes[childId], offsetX: 0, offsetY: 0 };
        }
      }
      return touch({
        ...state,
        maps: { ...state.maps, panX: 0, panY: 0, zoom: 1, nodes: nextNodes },
      });
    }

    case 'DELETE_MAP_NODE': {
      const node = state.maps.nodes[action.nodeId];
      if (!node || !node.parentId) return state;
      const nextNodes = { ...state.maps.nodes };
      const parent = nextNodes[node.parentId];
      if (parent) {
        nextNodes[parent.id] = {
          ...parent,
          children: parent.children.filter((id) => id !== node.id),
        };
      }
      const removeSubtree = (id: string) => {
        const cur = nextNodes[id];
        if (!cur) return;
        for (const c of cur.children) removeSubtree(c);
        delete nextNodes[id];
      };
      removeSubtree(node.id);
      return touch({
        ...state,
        maps: {
          ...state.maps,
          currentNodeId: nextNodes[state.maps.currentNodeId] ? state.maps.currentNodeId : 'root',
          nodes: nextNodes,
        },
      });
    }

    case 'APPLY_COPILOT_PLAN': {
      const mapPriority = (
        p: CopilotPriority
      ): { priority: TaskItem['priority']; quadrant: EisenhowerQuadrant } => {
        switch (p) {
          case 'urgent-important':
            return { priority: 'urgent', quadrant: 'q1_do' };
          case 'important':
            return { priority: 'high', quadrant: 'q2_schedule' };
          case 'urgent':
            return { priority: 'high', quadrant: 'q3_delegate' };
          default:
            return { priority: 'medium', quadrant: 'q2_schedule' };
        }
      };

      const newPlanItems: PlanItem[] = action.timeBlocks.map((tb) => {
        const hour24 = parseHour24(tb.startTime);
        const durLabel =
          tb.durationMin >= 60 && tb.durationMin % 60 === 0
            ? `${tb.durationMin / 60}h`
            : `${tb.durationMin}m`;
        return {
          id: createId('p'),
          time: formatHourCompact(hour24),
          hour: hour24,
          duration: durLabel,
          title: tb.title,
          category: tb.category,
          done: false,
        };
      });

      const defaultSkillForCategory = (cat: TaskCategory): string | undefined => {
        const match = state.skills.find((s) => s.category === cat);
        return match?.id ?? state.skills[0]?.id;
      };

      const newTasks: TaskItem[] = action.tasks.map((t) => {
        const mapped = mapPriority(t.priority);
        const matchingGoal = (state.year2027.goals ?? []).find(
          (g) => t.project && g.title.toLowerCase().includes(t.project.toLowerCase())
        );
        return {
          id: createId('t'),
          text: t.title,
          done: false,
          status: 'todo',
          priority: mapped.priority,
          quadrant: mapped.quadrant,
          category: t.category,
          project: t.project,
          goalId: matchingGoal?.id,
          skillId: defaultSkillForCategory(t.category),
          scheduledDate: todayKey,
          recurrence: 'none',
          estimateMin: t.estimateMin,
          tags: t.project ? [t.project.toLowerCase().replace(/\s+/g, '-')] : [],
          subtasks: t.subtasks.map((st) => ({
            id: createId('st'),
            text: st,
            done: false,
          })),
          createdAt: nowIso,
        };
      });

      const nextTop3 =
        action.topThree && action.topThree.length > 0
          ? [0, 1, 2].map((idx) => ({
              id: state.today.top3[idx]?.id ?? `t${idx + 1}`,
              text: action.topThree?.[idx] ?? state.today.top3[idx]?.text ?? '',
              done: false,
            }))
          : state.today.top3;

      const nextTargets = { ...state.profile.targets };
      if (action.targets?.moveTargetMin && action.targets.moveTargetMin > 0) {
        nextTargets.move = Math.round(action.targets.moveTargetMin);
      }
      if (action.targets?.sleepTargetHrs && action.targets.sleepTargetHrs > 0) {
        nextTargets.sleep = action.targets.sleepTargetHrs;
      }
      if (action.targets?.waterTargetMl && action.targets.waterTargetMl > 0) {
        const glassMl = nextTargets.waterMlPerGlass || 250;
        nextTargets.water = Math.max(1, Math.round(action.targets.waterTargetMl / glassMl));
      }

      return touchAndReconcile({
        ...state,
        profile: {
          ...state.profile,
          targets: nextTargets,
        },
        today: {
          ...state.today,
          top3: nextTop3,
          plan: [...state.today.plan, ...newPlanItems].sort((a, b) => a.hour - b.hour),
        },
        tasks: [...newTasks, ...state.tasks],
      });
    }

    case 'APPLY_BLUEPRINT': {
      const { blueprint: bp, sections, rebuildMode } = action;
      const isRebuild = rebuildMode === 'rebuild';

      const mapPriority = (
        p: CopilotPriority
      ): { priority: TaskItem['priority']; quadrant: EisenhowerQuadrant } => {
        switch (p) {
          case 'urgent-important':
            return { priority: 'urgent', quadrant: 'q1_do' };
          case 'important':
            return { priority: 'high', quadrant: 'q2_schedule' };
          case 'urgent':
            return { priority: 'high', quadrant: 'q3_delegate' };
          default:
            return { priority: 'medium', quadrant: 'q2_schedule' };
        }
      };

      // 1. 2027 Goals, Life Wheel & Anchor (always preserves pixels!)
      let nextYear2027 = state.year2027;
      if (sections.year2027) {
        const quarterBuckets: Record<'Q1' | 'Q2' | 'Q3' | 'Q4', QuarterMilestone['items']> = {
          Q1: [],
          Q2: [],
          Q3: [],
          Q4: [],
        };

        for (const goal of bp.year2027.yearlyGoals) {
          for (const qItem of goal.quarters) {
            if (!qItem.milestone.trim()) continue;
            quarterBuckets[qItem.quarter].push({
              id: createId('qi'),
              text: `${goal.title}: ${qItem.milestone}`,
              done: false,
              actions: qItem.monthlyTargets.map((mt) => ({
                id: createId('qa'),
                text: mt,
                done: false,
              })),
            });
          }
        }

        const nextQuarters: QuarterMilestone[] = state.year2027.quarters.map((qObj) => {
          const incoming = quarterBuckets[qObj.q] ?? [];
          return {
            ...qObj,
            items: isRebuild ? incoming : [...qObj.items, ...incoming],
          };
        });

        const toPillar = (p: string): LifeWheelPillar => {
          const found = ['Mind', 'Money', 'Family', 'Growth', 'Body', 'Work', 'Love'].find(
            (x) => x.toLowerCase() === p.trim().toLowerCase()
          );
          return (found as LifeWheelPillar) ?? 'Work';
        };

        const incomingGoals: YearlyGoalItem[] = bp.year2027.yearlyGoals.map((g) => ({
          id: createId('goal'),
          title: g.title,
          pillar: toPillar(g.pillar),
          targetMetric: g.targetMetric || undefined,
        }));

        const existingGoals = isRebuild ? [] : state.year2027.goals ?? [];
        const existingGoalTitles = new Set(existingGoals.map((g) => g.title.toLowerCase()));
        const mergedGoals = [
          ...existingGoals,
          ...incomingGoals.filter((g) => !existingGoalTitles.has(g.title.toLowerCase())),
        ];

        nextYear2027 = {
          ...state.year2027,
          theme: bp.year2027.anchorWord || state.year2027.theme,
          northStar: bp.year2027.northStar || state.year2027.northStar,
          wheel: {
            Mind: bp.year2027.lifeWheel.mind,
            Money: bp.year2027.lifeWheel.money,
            Family: bp.year2027.lifeWheel.family,
            Growth: bp.year2027.lifeWheel.growth,
            Body: bp.year2027.lifeWheel.body,
            Work: bp.year2027.lifeWheel.work,
            Love: bp.year2027.lifeWheel.love,
          },
          quarters: nextQuarters,
          goals: mergedGoals,
        };
      }

      // 2. Weekly Schedule + WeeklyTemplate + Today's Plan sync
      let nextWeekBlocks = state.week.blocks;
      let nextWeeklyTemplate = { ...(state.weeklyTemplate ?? {}) };
      if (sections.weekly) {
        const bpBlocks: CalendarBlock[] = [];
        BLUEPRINT_DAY_KEYS.forEach((dayKey, dayIdx) => {
          const dayItems = bp.weeklyTemplate.days[dayKey] ?? [];
          nextWeeklyTemplate[dayKey] = dayItems.map((b) => {
            const h24 = parseHour24(b.startTime);
            const durLabel =
              b.durationMin >= 60 && b.durationMin % 60 === 0
                ? `${b.durationMin / 60}h`
                : `${b.durationMin}m`;
            return {
              id: createId('tpl'),
              time: formatHourCompact(h24),
              hour: h24,
              duration: durLabel,
              title: b.title,
              category: b.category,
              done: false,
            };
          });
          for (const b of dayItems) {
            const h24 = parseHour24(b.startTime);
            bpBlocks.push({
              id: createId('wb'),
              day: dayIdx,
              startHour: h24,
              duration: Math.max(0.5, Math.min(8, Number((b.durationMin / 60).toFixed(1)))),
              title: b.title,
              category: b.category,
              done: false,
            });
          }
        });
        nextWeekBlocks = isRebuild ? bpBlocks : [...state.week.blocks, ...bpBlocks];
      }

      // Match today's weekday blocks (0=Mon .. 6=Sun)
      let nextTodayPlan = state.today.plan;
      if (sections.todayPlan) {
        const todayWeekdayIdx = getWeekdayIndex(todayKey);
        const todayDayKey = BLUEPRINT_DAY_KEYS[todayWeekdayIdx] ?? 'mon';
        const todayBlocks = bp.weeklyTemplate.days[todayDayKey] ?? [];
        const mappedTodayPlan: PlanItem[] = todayBlocks.map((b) => {
          const h24 = parseHour24(b.startTime);
          const durLabel =
            b.durationMin >= 60 && b.durationMin % 60 === 0
              ? `${b.durationMin / 60}h`
              : `${b.durationMin}m`;
          return {
            id: createId('p'),
            time: formatHourCompact(h24),
            hour: h24,
            duration: durLabel,
            title: b.title,
            category: b.category,
            done: false,
          };
        });
        nextTodayPlan = (isRebuild
          ? mappedTodayPlan
          : [...state.today.plan, ...mappedTodayPlan]
        ).sort((a, b) => a.hour - b.hour);
      }

      const resolveGoalId = (title?: string): string | undefined => {
        if (!title) return undefined;
        const norm = title.trim().toLowerCase();
        return (nextYear2027.goals ?? []).find((g) => g.title.toLowerCase() === norm)?.id;
      };
      const resolveSkillId = (cat: TaskCategory): string | undefined =>
        state.skills.find((s) => s.category === cat)?.id ?? state.skills[0]?.id;

      // 3. Tasks & Projects + Top 3
      let nextTasks = state.tasks;
      let nextTop3 = state.today.top3;
      if (sections.tasks) {
        const mappedTasks: TaskItem[] = bp.tasksAndProjects.map((t) => {
          const mapped = mapPriority(t.priority);
          const tags: string[] = [];
          if (t.project) tags.push(t.project.toLowerCase().replace(/\s+/g, '-'));
          if (t.linkedGoalTitle) tags.push(t.linkedGoalTitle.slice(0, 24).toLowerCase().replace(/\s+/g, '-'));
          if (t.recurring && t.recurring !== 'none') tags.push(t.recurring);

          const mappedRec =
            t.recurring === 'daily'
              ? 'daily'
              : t.recurring === 'weekly'
                ? 'weekdays'
                : 'none';

          return {
            id: createId('t'),
            text: t.title,
            done: false,
            status: 'todo',
            priority: mapped.priority,
            quadrant: mapped.quadrant,
            category: t.category,
            project: t.project,
            goalId: resolveGoalId(t.linkedGoalTitle),
            skillId: resolveSkillId(t.category),
            recurrence: mappedRec,
            scheduledDate: isScheduleDueOnDate(mappedRec, todayKey) ? todayKey : t.deadline,
            dueDate: t.deadline,
            estimateMin: t.estimateMin,
            tags: Array.from(new Set(tags)),
            subtasks: t.subtasks.map((st) => ({
              id: createId('st'),
              text: st,
              done: false,
            })),
            createdAt: nowIso,
          };
        });
        nextTasks = isRebuild ? mappedTasks : [...mappedTasks, ...state.tasks];

        if (bp.topThreeToday.length > 0) {
          nextTop3 = [0, 1, 2].map((idx) => ({
            id: state.today.top3[idx]?.id ?? `t${idx + 1}`,
            text: bp.topThreeToday[idx] ?? (isRebuild ? '' : state.today.top3[idx]?.text ?? ''),
            done: false,
          }));
        }
      }

      // 4. Habits, Avoidance Streaks & Biometric Targets
      let nextHabits = state.today.habits;
      let nextStreaks = state.today.streaks;
      let nextTargets = state.profile.targets;
      let nextReading = state.today.reading;

      if (sections.habitsAndTargets) {
        const existingHabitNames = new Set(state.today.habits.map((h) => h.name.toLowerCase()));
        const mappedHabits = bp.habits
          .filter((h) => isRebuild || !existingHabitNames.has(h.name.toLowerCase()))
          .map((h) => ({
            id: createId('h'),
            name: h.name,
            streak: [false, false, false, false, false, false, false],
            completedDates: [],
            frequency: h.frequency,
            linkedSkillId: resolveSkillId(h.category),
            category: h.category,
          }));
        nextHabits = isRebuild ? mappedHabits : [...state.today.habits, ...mappedHabits];

        const existingStreakNames = new Set(state.today.streaks.map((s) => s.name.toLowerCase()));
        const mappedStreaks = bp.avoidanceStreaks
          .filter((s) => isRebuild || !existingStreakNames.has(s.name.toLowerCase()))
          .map((s) => ({
            id: createId('s'),
            name: s.name,
            days: 0,
            milestone: s.targetDays,
          }));
        nextStreaks = isRebuild ? mappedStreaks : [...state.today.streaks, ...mappedStreaks];

        const glassSize = Math.max(100, bp.targets.glassSizeMl || 250);
        nextTargets = {
          water: Math.max(1, Math.round((bp.targets.waterTargetMl || 2500) / glassSize)),
          waterMlPerGlass: glassSize,
          sleep: bp.targets.sleepTargetHrs || state.profile.targets.sleep,
          move: bp.targets.moveTargetMin || state.profile.targets.move,
          reading: bp.targets.readingDailyPages || state.profile.targets.reading,
        };

        nextReading = {
          ...state.today.reading,
          book: bp.targets.readingBookTitle || state.today.reading.book,
        };
      }

      // 5. Mind Map Tree
      let nextMaps = state.maps;
      if (sections.mindMap) {
        const nextNodes: Record<string, MindMapNode> = isRebuild ? {} : { ...state.maps.nodes };

        const insertBranch = (
          bpNode: BlueprintMindMapNode,
          parentId: string | null,
          forcedId?: string
        ): string => {
          const id = forcedId ?? createId('node');
          const childIds: string[] = [];
          for (const child of bpNode.children) {
            childIds.push(insertBranch(child, id));
          }
          nextNodes[id] = {
            id,
            label: bpNode.title,
            done: false,
            parentId,
            children: childIds,
            offsetX: 0,
            offsetY: 0,
            color: bpNode.color,
          };
          return id;
        };

        if (isRebuild || !nextNodes.root) {
          insertBranch(bp.mindMap, null, 'root');
        } else {
          const rootNode = nextNodes.root;
          const addedTopIds = bp.mindMap.children.map((c) => insertBranch(c, 'root'));
          nextNodes.root = {
            ...rootNode,
            label: bp.mindMap.title || rootNode.label,
            children: [...rootNode.children, ...addedTopIds],
          };
        }

        nextMaps = {
          ...state.maps,
          currentNodeId: 'root',
          panX: 0,
          panY: 0,
          zoom: 1,
          nodes: nextNodes,
        };
      }

      return touchAndReconcile({
        ...state,
        weeklyTemplate: nextWeeklyTemplate,
        profile: {
          ...state.profile,
          targets: nextTargets,
        },
        today: {
          ...state.today,
          top3: nextTop3,
          plan: nextTodayPlan,
          habits: nextHabits,
          streaks: nextStreaks,
          reading: nextReading,
        },
        tasks: nextTasks,
        week: {
          ...state.week,
          blocks: nextWeekBlocks,
        },
        year2027: nextYear2027,
        maps: nextMaps,
      });
    }

    case 'SET_ATMOSPHERE':
      return touch({ ...state,
        profile: { ...state.profile, theme: action.theme },
        today: { ...state.today, skyMode: action.skyMode },
      });

    case 'SET_PROFILE_THEME':
      return touch({
        ...state,
        profile: { ...state.profile, theme: action.theme },
      });

    case 'SET_SKY_MODE':
      return touch({
        ...state,
        today: { ...state.today, skyMode: action.skyMode },
      });

    case 'SET_ENERGY_PCT':
      return touch({
        ...state,
        today: {
          ...state.today,
          energyPct: Math.max(0, Math.min(100, Math.round(action.energyPct))),
        },
      });

    case 'ADD_STEPS':
      return touch({
        ...state,
        today: {
          ...state.today,
          steps: Math.max(0, (state.today.steps ?? 0) + action.delta),
        },
      });

    case 'TOGGLE_SUPPLEMENT': {
      const list = state.today.supplements ?? DEFAULT_SUPPLEMENTS;
      return touch({
        ...state,
        today: {
          ...state.today,
          supplements: list.map((sup) => {
            if (sup.id !== action.id) return sup;
            const exists = sup.takenDates.includes(todayKey);
            return {
              ...sup,
              takenDates: exists
                ? sup.takenDates.filter((d) => d !== todayKey)
                : [...sup.takenDates, todayKey],
            };
          }),
        },
      });
    }

    case 'ADD_BOOK':
      return touch({
        ...state,
        bookshelf: [action.book, ...(state.bookshelf ?? [])],
      });

    case 'UPDATE_BOOK':
      return touch({
        ...state,
        bookshelf: (state.bookshelf ?? []).map((b) => {
          if (b.id !== action.id) return b;
          const next = { ...b, ...action.patch };
          if (next.currentPage >= next.totalPages && next.totalPages > 0) {
            next.currentPage = next.totalPages;
            next.status = 'finished';
            next.finishedAt = next.finishedAt ?? todayKey;
          } else if (action.patch.currentPage !== undefined && next.currentPage > 0 && next.status === 'queued') {
            next.status = 'reading';
          }
          return next;
        }),
      });

    case 'DELETE_BOOK':
      return touch({
        ...state,
        bookshelf: (state.bookshelf ?? []).filter((b) => b.id !== action.id),
      });

    case 'SET_BUDGET_CURRENCY': {
      const cur = state.budget ?? { currency: 'INR', monthlyIncome: 0, transactions: [], jars: [] };
      return touch({ ...state, budget: { ...cur, currency: action.currency } });
    }

    case 'SET_MONTHLY_INCOME': {
      const cur = state.budget ?? { currency: 'INR', monthlyIncome: 0, transactions: [], jars: [] };
      return touch({ ...state, budget: { ...cur, monthlyIncome: Math.max(0, action.amount) } });
    }

    case 'ADD_TRANSACTION': {
      const cur = state.budget ?? { currency: 'INR', monthlyIncome: 0, transactions: [], jars: [] };
      return touch({ ...state, budget: { ...cur, transactions: [action.tx, ...cur.transactions] } });
    }

    case 'DELETE_TRANSACTION': {
      const cur = state.budget ?? { currency: 'INR', monthlyIncome: 0, transactions: [], jars: [] };
      return touch({
        ...state,
        budget: { ...cur, transactions: cur.transactions.filter((t) => t.id !== action.id) },
      });
    }

    case 'ADD_JAR': {
      const cur = state.budget ?? { currency: 'INR', monthlyIncome: 0, transactions: [], jars: [] };
      return touch({ ...state, budget: { ...cur, jars: [...cur.jars, action.jar] } });
    }

    case 'UPDATE_JAR_BALANCE': {
      const cur = state.budget ?? { currency: 'INR', monthlyIncome: 0, transactions: [], jars: [] };
      return touch({
        ...state,
        budget: {
          ...cur,
          jars: cur.jars.map((j) =>
            j.id === action.id ? { ...j, saved: Math.max(0, j.saved + action.delta) } : j
          ),
        },
      });
    }

    case 'DELETE_JAR': {
      const cur = state.budget ?? { currency: 'INR', monthlyIncome: 0, transactions: [], jars: [] };
      return touch({ ...state, budget: { ...cur, jars: cur.jars.filter((j) => j.id !== action.id) } });
    }

    case 'LOCK_BODY_SEX':
      if (lockedSex(state.health) || action.confirmed !== true ||
        (action.bodySex !== 'male' && action.bodySex !== 'female')) return state;
      return touch(withBody(state, action.bodySex));

    case 'SET_MACRO_GOALS':
      if (![action.protein,action.carbs].every(v=>validGrams(v) && v>0)) return state;
      return touch({...state,health:{...(state.health ?? blankHealth),
        proteinGoalG:action.protein, carbsGoalG:action.carbs}});

    case 'ADD_WORKOUT': {
      const cur = state.health ?? blankHealth;
      const {id, minutes, muscleGroups} = action.session;
      if (!id || cur.workouts.some(w=>w.id===id) || !Number.isInteger(minutes) || minutes<1 || minutes>1440 ||
        (muscleGroups !== undefined && (!Array.isArray(muscleGroups) ||
          !muscleGroups.length || !muscleGroups.every(key=>groups.includes(key))))) return state;
      const session = muscleGroups ? {...action.session,muscleGroups:[...new Set(muscleGroups)]} : action.session;
      return touchAndReconcile({
        ...state,
        today: { ...state.today, move: state.today.move + (session.date === state.today.dateKey ? minutes : 0) },
        health: { ...cur, workouts: [session, ...cur.workouts] },
      });
    }

    case 'DELETE_WORKOUT': {
      const cur = state.health ?? { workouts: [], weeklyTargetMin: 180, meals: [] };
      const deleted = cur.workouts.find(w => w.id === action.id);
      if (!deleted) return state;
      const prior = state.dailyLogs[deleted.date];
      return touchAndReconcile({
        ...state,
        today: deleted.date === state.today.dateKey
          ? { ...state.today, move: Math.max(0, state.today.move - deleted.minutes) }
          : state.today,
        dailyLogs: prior && deleted.date !== state.today.dateKey
          ? { ...state.dailyLogs, [deleted.date]: { ...prior, moveMin: Math.max(0, prior.moveMin - deleted.minutes) } }
          : state.dailyLogs,
        health: { ...cur, workouts: cur.workouts.filter(w => w.id !== action.id) },
      });
    }

    case 'ADD_MEAL': {
      const cur = state.health ?? blankHealth;
      const {id,proteinG,carbsG,photoDataUrl,photoPath}=action.meal;
      if (!id || cur.meals.some(m=>m.id===id) || photoDataUrl ||
        (photoPath && !/^[a-z0-9-]+\/meals\/[a-z0-9_-]+\.jpg$/i.test(photoPath)) ||
        ![proteinG,carbsG].every(v=>v===undefined || validGrams(v))) return state;
      return touch({ ...state, health: { ...cur, meals: [action.meal, ...cur.meals] } });
    }

    case 'DELETE_MEAL': {
      const cur = state.health ?? { workouts: [], weeklyTargetMin: 180, meals: [] };
      return touch({ ...state, health: { ...cur, meals: cur.meals.filter((m) => m.id !== action.id) } });
    }

    case 'SAVE_DAILY_JOURNAL': {
      const cur = state.journalMoments ?? { entries: {}, moments: [] };
      return touch({
        ...state,
        journalMoments: {
          ...cur,
          entries: { ...cur.entries, [action.entry.date]: action.entry },
        },
      });
    }

    case 'ADD_MOMENT': {
      const cur = state.journalMoments ?? { entries: {}, moments: [] };
      return touch({ ...state, journalMoments: { ...cur, moments: [action.moment, ...cur.moments] } });
    }

    case 'TOGGLE_MOMENT_FAV': {
      const cur = state.journalMoments ?? { entries: {}, moments: [] };
      return touch({
        ...state,
        journalMoments: {
          ...cur,
          moments: cur.moments.map((m) => (m.id === action.id ? { ...m, favorite: !m.favorite } : m)),
        },
      });
    }

    case 'DELETE_MOMENT': {
      const cur = state.journalMoments ?? { entries: {}, moments: [] };
      return touch({
        ...state,
        journalMoments: { ...cur, moments: cur.moments.filter((m) => m.id !== action.id) },
      });
    }

    case 'MARK_SYNCED':
      return {
        ...state,
        meta: { ...state.meta, lastSyncedAt: action.syncedAt },
      };

    default:
      return state;
  }
}

export interface IslandNotice {
  id: string;
  kind: 'water' | 'toast';
  text: string;
  type?: ToastType;
  waterCurrentMl?: number;
  waterGoalMl?: number;
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastOptions {
  actionLabel?: string;
  onAction?: () => void;
}

export interface FloatingXpItem {
  id: string;
  label: string;
  x: number;
  y: number;
}

interface LifeOSContextValue {
  confirmBody: React.MutableRefObject<((owner:string, sex:BodySex)=>Promise<boolean>) | null>;
  state: LifeOSState;
  dispatch: React.Dispatch<LifeOSAction>;
  toasts: ToastItem[];
  showToast: (message: string, type?: ToastType, options?: ToastOptions) => void;
  dismissToast: (id: string) => void;
  exportBackup: () => void;
  importBackupFile: (file: File) => Promise<boolean>;
  focusOpen: boolean;
  setFocusOpen: (open: boolean) => void;
  growthTreeOpen: boolean;
  setGrowthTreeOpen: React.Dispatch<React.SetStateAction<boolean>>;
  quickTaskModalOpen: boolean;
  setQuickTaskModalOpen: React.Dispatch<React.SetStateAction<boolean>>;
  floatingXps: FloatingXpItem[];
  triggerXpPopup: (label: string, x?: number, y?: number) => void;
  focusTaskTitle: string;
  focusTaskId?: string;
  launchFocusForTask: (title: string, taskId?: string) => void;
  commandOpen: boolean;
  setCommandOpen: React.Dispatch<React.SetStateAction<boolean>>;
  copilotOpen: boolean;
  setCopilotOpen: React.Dispatch<React.SetStateAction<boolean>>;
  copilotTab: 'daily' | 'architect';
  setCopilotTab: React.Dispatch<React.SetStateAction<'daily' | 'architect'>>;
  copilotDraft: string;
  setCopilotDraft: React.Dispatch<React.SetStateAction<string>>;
  copilotStatus: 'idle' | 'listening' | 'thinking' | 'ready';
  setCopilotStatus: React.Dispatch<React.SetStateAction<'idle' | 'listening' | 'thinking' | 'ready'>>;
  todayHeaderRingsVisible: boolean;
  setTodayHeaderRingsVisible: React.Dispatch<React.SetStateAction<boolean>>;
  timerLabel: string;
  timerRunning: boolean;
  noisePlaying: boolean;
  setFocusTelemetry: (label: string, running: boolean, noise: boolean) => void;
  registerTimerToggle: (fn: () => void) => void;
  toggleTimerRun: () => void;
  islandNotice: IslandNotice | null;
  triggerWaterIsland: (deltaMl: number, currentMl: number, goalMl: number) => void;
  dismissIslandNotice: () => void;
  openCopilotWithPrompt: (prompt?: string) => void;
  openArchitectTab: () => void;
}

const LifeOSContext = createContext<LifeOSContextValue | null>(null);

// Owner identity stays outside synced JSON. A new account starts with its own lock.
export function reduceWorkspace(current: {owner?:string; state:LifeOSState}, action:LifeOSAction) {
  const owner = action.type==='SET_STATE' ? action.hydratedOwner ?? current.owner : current.owner;
  const previous = owner===current.owner ? current.state : getCleanState();
  const state = reducer(previous,action);
  return state===current.state ? current : {owner,state};
}

export const LifeOSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Anonymous renders must never read a previous account's local snapshot.
  const [{state}, reduce] = useReducer(reduceWorkspace, undefined, () => ({state:getCleanState()}));
  const confirmBody = useRef<LifeOSContextValue['confirmBody']['current']>(null);
  const dispatch = useCallback((action: LifeOSAction) => {
    // An undo callback belongs to the hydrated workspace that created it.
    if (action.type === 'SET_STATE') {
      setToasts(items => items.filter(item => !item.onAction));
      setIslandNotice(item => item?.onAction ? null : item);
    }
    reduce(action);
  }, []);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [focusOpen, setFocusOpen] = useState(false);
  const [growthTreeOpen, setGrowthTreeOpen] = useState(false);
  const [quickTaskModalOpen, setQuickTaskModalOpen] = useState(false);
  const [floatingXps, setFloatingXps] = useState<FloatingXpItem[]>([]);
  const [focusTaskTitle, setFocusTaskTitle] = useState('Deep Work Session');
  const [focusTaskId, setFocusTaskId] = useState<string | undefined>(undefined);
  const [commandOpen, setCommandOpen] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotTab, setCopilotTab] = useState<'daily' | 'architect'>('daily');
  const [copilotDraft, setCopilotDraft] = useState('');
  const [copilotStatus, setCopilotStatus] = useState<'idle' | 'listening' | 'thinking' | 'ready'>('idle');
  const [todayHeaderRingsVisible, setTodayHeaderRingsVisible] = useState(false);
  const [timerLabel, setTimerLabel] = useState('25:00');
  const [timerRunning, setTimerRunning] = useState(false);
  const [noisePlaying, setNoisePlaying] = useState(false);
  const [islandNotice, setIslandNotice] = useState<IslandNotice | null>(null);
  const islandTimerRef = useRef<number | null>(null);
  const toggleTimerHandlerRef = useRef<(() => void) | null>(null);

  const scheduleIslandClear = useCallback((ms: number) => {
    if (islandTimerRef.current !== null) window.clearTimeout(islandTimerRef.current);
    islandTimerRef.current = window.setTimeout(() => {
      setIslandNotice(null);
    }, ms);
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastType = 'info', options?: ToastOptions) => {
      const id = createId('toast');
      setToasts((prev) => [
        ...prev.slice(-3),
        { id, message, type, actionLabel: options?.actionLabel, onAction: options?.onAction },
      ]);
      const notice: IslandNotice = {
        id,
        kind: 'toast',
        text: message,
        type,
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
      };
      setIslandNotice(notice);
      const dur = options?.onAction ? 6500 : 3000;
      scheduleIslandClear(dur);
      window.setTimeout(
        () => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        },
        options?.onAction ? 6500 : 3200
      );
    },
    [scheduleIslandClear]
  );

  const triggerWaterIsland = useCallback(
    (deltaMl: number, currentMl: number, goalMl: number) => {
      setIslandNotice({
        id: createId('wi'),
        kind: 'water',
        text: `+${deltaMl}ml`,
        waterCurrentMl: currentMl,
        waterGoalMl: goalMl,
      });
      scheduleIslandClear(2500);
    },
    [scheduleIslandClear]
  );

  const dismissIslandNotice = useCallback(() => {
    if (islandTimerRef.current !== null) window.clearTimeout(islandTimerRef.current);
    setIslandNotice(null);
  }, []);

  const setFocusTelemetry = useCallback((label: string, running: boolean, noise: boolean) => {
    setTimerLabel(label);
    setTimerRunning(running);
    setNoisePlaying(noise);
  }, []);

  const registerTimerToggle = useCallback((fn: () => void) => {
    toggleTimerHandlerRef.current = fn;
  }, []);

  const toggleTimerRun = useCallback(() => {
    if (toggleTimerHandlerRef.current) {
      toggleTimerHandlerRef.current();
    } else {
      setFocusOpen(true);
    }
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Sync active theme attribute to document root
  useEffect(() => {
    applyThemeAttribute(state.profile.theme ?? 'obsidian');
  }, [state.profile.theme]);

  const triggerXpPopup = useCallback((label: string, x?: number, y?: number) => {
    const id = createId('xp');
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
    const px = typeof x === 'number' && Number.isFinite(x) ? x : vw * 0.5;
    const py = typeof y === 'number' && Number.isFinite(y) ? y : Math.min(200, vh * 0.24);
    setFloatingXps((prev) => [...prev.slice(-6), { id, label, x: px, y: py }]);
    window.setTimeout(() => {
      setFloatingXps((prev) => prev.filter((item) => item.id !== id));
    }, 1150);
  }, []);

  const exportBackup = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `not-another-planner-backup-${getLocalDateKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('JSON backup exported', 'success');
  }, [state, showToast]);

  const importBackupFile = useCallback(
    async (file: File): Promise<boolean> => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as unknown;
        const normalized = normalizeToV2(parsed, true);
        if (!normalized) {
          showToast('Invalid backup file format', 'warn');
          return false;
        }
        normalized.meta.onboarded = true;
        dispatch({ type: 'SET_STATE', payload: normalized });
        showToast('Backup imported successfully', 'success');
        return true;
      } catch {
        showToast('Could not parse JSON backup file', 'error');
        return false;
      }
    },
    [showToast]
  );

  const launchFocusForTask = useCallback((title: string, taskId?: string) => {
    setFocusTaskTitle(title);
    setFocusTaskId(taskId);
    setFocusOpen(true);
  }, []);

  const openCopilotWithPrompt = useCallback((prompt?: string) => {
    if (typeof prompt === 'string' && prompt.trim()) {
      setCopilotDraft(prompt.trim());
    }
    setCopilotTab('daily');
    setCopilotOpen(true);
  }, []);

  const openArchitectTab = useCallback(() => {
    setCopilotTab('architect');
    setCopilotOpen(true);
  }, []);

  return (
    <LifeOSContext.Provider
      value={{
        confirmBody,
        state,
        dispatch,
        toasts,
        showToast,
        dismissToast,
        exportBackup,
        importBackupFile,
        focusOpen,
        setFocusOpen,
        growthTreeOpen,
        setGrowthTreeOpen,
        quickTaskModalOpen,
        setQuickTaskModalOpen,
        floatingXps,
        triggerXpPopup,
        focusTaskTitle,
        focusTaskId,
        launchFocusForTask,
        commandOpen,
        setCommandOpen,
        copilotOpen,
        setCopilotOpen,
        copilotTab,
        setCopilotTab,
        copilotDraft,
        setCopilotDraft,
        copilotStatus,
        setCopilotStatus,
        todayHeaderRingsVisible,
        setTodayHeaderRingsVisible,
        timerLabel,
        timerRunning,
        noisePlaying,
        setFocusTelemetry,
        registerTimerToggle,
        toggleTimerRun,
        islandNotice,
        triggerWaterIsland,
        dismissIslandNotice,
        openCopilotWithPrompt,
        openArchitectTab,
      }}
    >
      {children}
    </LifeOSContext.Provider>
  );
};

export function useLifeOS(): LifeOSContextValue {
  const ctx = useContext(LifeOSContext);
  if (!ctx) throw new Error('useLifeOS must be used within LifeOSProvider');
  return ctx;
}
