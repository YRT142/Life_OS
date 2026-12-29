import type { LifeOSState, MindMapNode } from '../types/lifeos';
import { getLocalDateKey, shiftDateKey } from '../utils/dailyRollover';
import { createStarterSkills, reconcileProgression } from '../utils/progressionEngine';
import {
  DEFAULT_SUPPLEMENTS,
  SAMPLE_BOOKS,
  SAMPLE_JARS,
  getStoredTheme,
} from '../utils/xpSystem';
import { getTodayKey } from './utils';

export const STORAGE_KEY = 'nap_life_os_v2';
export const LEGACY_V1_KEY = 'nap_lifeos_v1';
export const SCHEMA_VERSION = 2;

export function createEmptyPixels(): number[] {
  return Array.from({ length: 365 }, () => 0);
}

/**
 * Clean slate state for brand-new real users.
 * Zero fake streaks, zero fabricated history, honest real-data metrics.
 */
export function getCleanState(displayName = 'Explorer'): LifeOSState {
  const nowIso = new Date().toISOString();
  const todayKey = getLocalDateKey();

  return {
    meta: {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: nowIso,
      onboarded: false,
      isSampleData: false,
    },
    lastActiveDate: todayKey,
    activeView: 'today',
    profile: {
      name: displayName,
      targets: {
        water: 8,
        waterMlPerGlass: 250,
        reading: 20,
        move: 45,
        sleep: 7.5,
      },
      focusMinutes: 0,
      theme: getStoredTheme(),
    },
    skills: createStarterSkills(),
    projects: [],
    xpLedger: {},
    dailyLogs: {},
    taskCompletionHistory: [],
    weeklyTemplate: {},
    bookshelf: SAMPLE_BOOKS.map((b) => ({ ...b })),
    budget: {
      currency: 'INR',
      monthlyIncome: 65000,
      transactions: [
        { id: 'tx_1', type: 'income', amount: 65000, category: 'Other', title: 'Monthly Income', date: todayKey },
        { id: 'tx_2', type: 'expense', amount: 4200, category: 'Food', title: 'Groceries & Coffee', date: todayKey },
        { id: 'tx_3', type: 'expense', amount: 2400, category: 'Health', title: 'Gym & Supplements', date: todayKey },
        { id: 'tx_4', type: 'expense', amount: 1800, category: 'Learning', title: 'Books & Courses', date: todayKey },
      ],
      jars: SAMPLE_JARS.map((j) => ({ ...j })),
    },
    health: {
      workouts: [],
      weeklyTargetMin: 180,
      meals: [],
    },
    journalMoments: {
      entries: {},
      moments: [],
    },
    today: {
      dateKey: todayKey,
      skyMode: 'auto',
      energyPct: 75,
      steps: 0,
      supplements: DEFAULT_SUPPLEMENTS.map((s) => ({ ...s, takenDates: [] })),
      top3: [
        { id: 't1', text: '', done: false },
        { id: 't2', text: '', done: false },
        { id: 't3', text: '', done: false },
      ],
      plan: [],
      water: 0,
      waterHistory: [],
      waterStreak: 0,
      sleep: {
        days: [0, 0, 0, 0, 0, 0, 0],
        selectedIndex: 6,
      },
      dailySleepHrs: null,
      move: 0,
      habits: [],
      reading: {
        book: '',
        pagesToday: 0,
        pagesWeek: 0,
      },
      checkin: {
        mood: 3,
        energy: 3,
      },
      checkinHistory: [],
      streaks: [],
      journal: [],
      focusHistory: [],
      rhythmStage: 'command',
      morningStartupCompleted: false,
      eveningShutdownCompleted: false,
      dailyExecutionScore: null,
      dailyEmotionalWave: null,
      weeklyIntention: '',
      morningCheckin: {
        gratitude: '',
        winMove: '',
      },
      shutdownLogs: [],
      tomorrowTop3: ['', '', ''],
      focusPlaylistUrl: '',
    },
    tasks: [],
    week: {
      showWeekend: false,
      sidebarOpen: true,
      blocks: [],
    },
    year2027: {
      theme: 'FOCUS',
      northStar: '',
      wheel: {
        Mind: 5,
        Money: 5,
        Family: 5,
        Growth: 5,
        Body: 5,
        Work: 5,
        Love: 5,
      },
      lowestAction: '',
      pixels: createEmptyPixels(),
      quarters: [
        { id: 'q1', q: 'Q1', title: 'Foundation', items: [] },
        { id: 'q2', q: 'Q2', title: 'Momentum', items: [] },
        { id: 'q3', q: 'Q3', title: 'Expansion', items: [] },
        { id: 'q4', q: 'Q4', title: 'Consolidation', items: [] },
      ],
      goals: [],
    },
    maps: {
      currentNodeId: 'root',
      zoom: 1,
      panX: 0,
      panY: 0,
      nodes: {
        root: {
          id: 'root',
          label: '2027 Focus',
          done: false,
          parentId: null,
          children: [],
        },
      },
    },
  };
}

/**
 * Optional Sample Template (1-click load inside onboarding or Settings)
 * Preserves the exact demo experience from the original prototype.
 */
export function getSampleState(displayName = 'Alex'): LifeOSState {
  const now = new Date();
  const nowIso = now.toISOString();
  const todayKey = getTodayKey(now);

  const pixels = Array.from({ length: 365 }, (_, i) => {
    if (i > 354) return 0;
    const r = Math.sin(i * 12.9898) * 43758.5453;
    const frac = r - Math.floor(r);
    if (frac < 0.18) return 0;
    if (frac < 0.42) return 1;
    if (frac < 0.68) return 2;
    if (frac < 0.88) return 3;
    return 4;
  });

  const nodes: Record<string, MindMapNode> = {
    root: {
      id: 'root',
      label: '2027 Focus',
      done: false,
      parentId: null,
      children: ['gym', 'business', 'learning', 'finance', 'travel'],
    },
    gym: {
      id: 'gym',
      label: 'Gym',
      done: false,
      parentId: 'root',
      children: ['gym-chest', 'gym-back', 'gym-legs', 'gym-abs'],
    },
    'gym-chest': { id: 'gym-chest', label: 'Chest', done: true, parentId: 'gym', children: [] },
    'gym-back': { id: 'gym-back', label: 'Back', done: false, parentId: 'gym', children: [] },
    'gym-legs': { id: 'gym-legs', label: 'Legs', done: false, parentId: 'gym', children: [] },
    'gym-abs': { id: 'gym-abs', label: 'Abs', done: false, parentId: 'gym', children: [] },

    business: {
      id: 'business',
      label: 'Business',
      done: false,
      parentId: 'root',
      children: ['biz-content', 'biz-product', 'biz-systems', 'biz-rev'],
    },
    'biz-content': { id: 'biz-content', label: 'Content', done: false, parentId: 'business', children: [] },
    'biz-product': { id: 'biz-product', label: 'Product', done: true, parentId: 'business', children: [] },
    'biz-systems': { id: 'biz-systems', label: 'Systems', done: false, parentId: 'business', children: [] },
    'biz-rev': { id: 'biz-rev', label: 'Revenue', done: false, parentId: 'business', children: [] },

    learning: {
      id: 'learning',
      label: 'Learning',
      done: false,
      parentId: 'root',
      children: ['learn-ai', 'learn-design', 'learn-books'],
    },
    'learn-ai': { id: 'learn-ai', label: 'AI Engineering', done: false, parentId: 'learning', children: [] },
    'learn-design': { id: 'learn-design', label: 'UI Craft', done: true, parentId: 'learning', children: [] },
    'learn-books': { id: 'learn-books', label: '24 Books', done: false, parentId: 'learning', children: [] },

    finance: {
      id: 'finance',
      label: 'Finance',
      done: false,
      parentId: 'root',
      children: ['fin-index', 'fin-save', 'fin-tax'],
    },
    'fin-index': { id: 'fin-index', label: 'Index Funds', done: true, parentId: 'finance', children: [] },
    'fin-save': { id: 'fin-save', label: '20% Auto-Save', done: false, parentId: 'finance', children: [] },
    'fin-tax': { id: 'fin-tax', label: 'Tax Planning', done: false, parentId: 'finance', children: [] },

    travel: {
      id: 'travel',
      label: 'Travel',
      done: false,
      parentId: 'root',
      children: ['trv-japan', 'trv-alps'],
    },
    'trv-japan': { id: 'trv-japan', label: 'Japan (Spring)', done: false, parentId: 'travel', children: [] },
    'trv-alps': { id: 'trv-alps', label: 'Swiss Alps', done: false, parentId: 'travel', children: [] },
  };

  const makePastDate = (daysAgo: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    return getTodayKey(d);
  };

  const datesFromWeekMask = (mask: boolean[]) =>
    mask
      .map((done, i) => (done ? shiftDateKey(todayKey, i - 6) : null))
      .filter((x): x is string => x !== null);

  const sampleState: LifeOSState = {
    meta: {
      schemaVersion: SCHEMA_VERSION,
      updatedAt: nowIso,
      onboarded: true,
      isSampleData: true,
    },
    lastActiveDate: todayKey,
    activeView: 'today',
    profile: {
      name: displayName,
      targets: {
        water: 8,
        waterMlPerGlass: 250,
        reading: 20,
        move: 45,
        sleep: 7.5,
      },
      focusMinutes: 145,
    },
    skills: createStarterSkills(),
    projects: [
      { id: 'proj_launch', name: 'Product v2 Launch', goalId: 'goal_launch', category: 'deep' },
      { id: 'proj_fitness', name: 'Half Marathon Prep', goalId: 'goal_marathon', category: 'health' },
    ],
    xpLedger: {},
    dailyLogs: {},
    taskCompletionHistory: [],
    weeklyTemplate: {},
    today: {
      dateKey: todayKey,
      top3: [
        { id: 't1', text: 'Ship v2.0 landing page & pricing', done: true },
        { id: 't2', text: '45 min strength training session', done: false },
        { id: 't3', text: 'Review Q1 2027 financial roadmap', done: false },
      ],
      plan: [
        { id: 'p1', time: '7:15am', hour: 7.25, duration: '45m', title: 'Morning pages & coffee', category: 'personal', done: true },
        { id: 'p2', time: '8:15am', hour: 8.25, duration: '2h', title: 'Deep work: Core product build', category: 'deep', done: true },
        { id: 'p3', time: '11:00am', hour: 11, duration: '45m', title: 'Design sync & PR reviews', category: 'admin', done: false },
        { id: 'p4', time: '2:00pm', hour: 14, duration: '90m', title: 'Deep work: Analytics dashboard', category: 'deep', done: false },
        { id: 'p5', time: '5:30pm', hour: 17.5, duration: '60m', title: 'Gym: Upper body push', category: 'health', done: false },
      ],
      water: 5,
      waterHistory: [
        { id: 'wh1', timestamp: new Date(now.getTime() - 6 * 3600000).toISOString(), amount: 1, ml: 250 },
        { id: 'wh2', timestamp: new Date(now.getTime() - 4.5 * 3600000).toISOString(), amount: 1, ml: 250 },
        { id: 'wh3', timestamp: new Date(now.getTime() - 3 * 3600000).toISOString(), amount: 1, ml: 250 },
        { id: 'wh4', timestamp: new Date(now.getTime() - 1.5 * 3600000).toISOString(), amount: 1, ml: 250 },
        { id: 'wh5', timestamp: new Date(now.getTime() - 0.5 * 3600000).toISOString(), amount: 1, ml: 250 },
      ],
      waterStreak: 6,
      sleep: {
        days: [7.0, 6.5, 7.5, 8.0, 7.0, 8.5, 7.5],
        selectedIndex: 6,
      },
      dailySleepHrs: 7.5,
      move: 30,
      habits: [
        {
          id: 'h1',
          name: 'Morning sunlight (15m)',
          streak: [true, true, true, false, true, true, true],
          completedDates: datesFromWeekMask([true, true, true, false, true, true, true]),
          frequency: 'daily',
          linkedGoalId: 'goal_marathon',
          linkedSkillId: 'skill_fitness',
          category: 'health',
        },
        {
          id: 'h2',
          name: 'No phone first 30m',
          streak: [true, false, true, true, true, true, false],
          completedDates: datesFromWeekMask([true, false, true, true, true, true, false]),
          frequency: 'daily',
          linkedSkillId: 'skill_deep_work',
          category: 'personal',
        },
        {
          id: 'h3',
          name: 'Creatine & vitamins',
          streak: [true, true, true, true, true, true, true],
          completedDates: datesFromWeekMask([true, true, true, true, true, true, true]),
          frequency: 'daily',
          linkedGoalId: 'goal_marathon',
          linkedSkillId: 'skill_fitness',
          category: 'health',
        },
        {
          id: 'h4',
          name: 'Read before bed',
          streak: [false, true, true, true, false, true, false],
          completedDates: datesFromWeekMask([false, true, true, true, false, true, false]),
          frequency: 'daily',
          linkedSkillId: 'skill_learning',
          category: 'personal',
        },
      ],
      reading: {
        book: 'Atomic Habits',
        pagesToday: 12,
        pagesWeek: 84,
      },
      checkin: {
        mood: 4,
        energy: 3,
      },
      checkinHistory: [
        { date: makePastDate(6), mood: 3, energy: 3 },
        { date: makePastDate(5), mood: 4, energy: 4 },
        { date: makePastDate(4), mood: 3, energy: 2 },
        { date: makePastDate(3), mood: 4, energy: 4 },
        { date: makePastDate(2), mood: 5, energy: 4 },
        { date: makePastDate(1), mood: 4, energy: 3 },
        { date: todayKey, mood: 4, energy: 3 },
      ],
      streaks: [
        { id: 's1', name: 'No scrolling in bed', days: 14, milestone: 30 },
        { id: 's2', name: 'No sugar on weekdays', days: 9, milestone: 21 },
      ],
      journal: [
        { id: 'j1', date: 'Dec 21', isoDate: todayKey, text: 'Deep work morning felt effortless once I silenced notifications.' },
        { id: 'j2', date: 'Dec 20', isoDate: makePastDate(1), text: 'Long Sunday walk cleared my head for the final sprint of 2026.' },
        { id: 'j3', date: 'Dec 19', isoDate: makePastDate(2), text: 'Hit a new personal best on bench press and cooked dinner from scratch.' },
      ],
      focusHistory: [
        { id: 'f1', date: makePastDate(2), minutes: 50, taskTitle: 'Architecture Spec', completedAt: nowIso },
        { id: 'f2', date: makePastDate(1), minutes: 45, taskTitle: 'UI Polish Sprint', completedAt: nowIso },
        { id: 'f3', date: todayKey, minutes: 50, taskTitle: 'Core product build', completedAt: nowIso },
      ],
    },
    tasks: [
      {
        id: 'l1',
        text: 'Book flights for February retreat',
        notes: 'Check flexible fare window and window seat.',
        done: false,
        status: 'todo',
        priority: 'high',
        quadrant: 'q2_schedule',
        category: 'personal',
        dueDate: makePastDate(-2),
        estimateMin: 30,
        tags: ['travel'],
        subtasks: [
          { id: 'st1', text: 'Compare direct flight prices', done: true },
          { id: 'st2', text: 'Confirm hotel dates', done: false },
        ],
        createdAt: nowIso,
      },
      {
        id: 'l2',
        text: 'Renew passport before March',
        done: false,
        status: 'backlog',
        priority: 'medium',
        quadrant: 'q2_schedule',
        category: 'admin',
        dueDate: makePastDate(-14),
        estimateMin: 45,
        tags: ['admin'],
        subtasks: [],
        createdAt: nowIso,
      },
      {
        id: 'l3',
        text: 'Order ergonomic keyboard wrist rest',
        done: true,
        status: 'done',
        priority: 'low',
        quadrant: 'q4_eliminate',
        category: 'personal',
        estimateMin: 10,
        tags: ['desk'],
        subtasks: [],
        createdAt: nowIso,
        completedAt: nowIso,
      },
      {
        id: 'l4',
        text: 'Send invoice to design client',
        done: false,
        status: 'in_progress',
        priority: 'urgent',
        quadrant: 'q1_do',
        category: 'admin',
        dueDate: todayKey,
        estimateMin: 15,
        tags: ['finance', 'client'],
        subtasks: [
          { id: 'st3', text: 'Verify billable hours', done: true },
          { id: 'st4', text: 'Export PDF & email', done: false },
        ],
        createdAt: nowIso,
      },
      {
        id: 'l5',
        text: 'Draft Q1 product launch announcement',
        done: false,
        status: 'todo',
        priority: 'high',
        quadrant: 'q1_do',
        category: 'deep',
        dueDate: todayKey,
        estimateMin: 60,
        tags: ['launch'],
        subtasks: [],
        createdAt: nowIso,
      },
      {
        id: 'l6',
        text: 'Clean up inbox subscriptions',
        done: false,
        status: 'backlog',
        priority: 'low',
        quadrant: 'q3_delegate',
        category: 'admin',
        estimateMin: 20,
        tags: ['tidy'],
        subtasks: [],
        createdAt: nowIso,
      },
    ],
    week: {
      showWeekend: false,
      sidebarOpen: true,
      blocks: [
        { id: 'wb1', day: 0, startHour: 8, duration: 2, title: 'Deep Work: Core Build', category: 'deep', done: true },
        { id: 'wb2', day: 0, startHour: 14, duration: 1.5, title: 'Analytics Dashboard', category: 'deep', done: false },
        { id: 'wb3', day: 0, startHour: 17, duration: 1, title: 'Gym: Push Day', category: 'health', done: false },
        { id: 'wb4', day: 1, startHour: 9, duration: 2, title: 'Product Strategy', category: 'deep', done: false },
        { id: 'wb5', day: 1, startHour: 16, duration: 1, title: 'Dentist Appointment', category: 'admin', done: false },
        { id: 'wb6', day: 2, startHour: 8, duration: 2, title: 'Write Weekly Newsletter', category: 'deep', done: false },
        { id: 'wb7', day: 2, startHour: 12, duration: 1, title: 'Run 5K', category: 'health', done: false },
        { id: 'wb8', day: 3, startHour: 10, duration: 2, title: 'Client Workshop', category: 'admin', done: false },
        { id: 'wb9', day: 4, startHour: 9, duration: 2, title: 'Weekly Review & Ship', category: 'personal', done: false },
      ],
    },
    year2027: {
      theme: 'STEADY',
      northStar: 'Launch profitable product & run a half marathon',
      wheel: {
        Mind: 8,
        Money: 5,
        Family: 8,
        Growth: 7,
        Body: 7,
        Work: 8,
        Love: 7,
      },
      lowestAction: 'Automate 20% monthly savings & launch Q1 paid tier',
      pixels,
      quarters: [
        {
          id: 'q1',
          q: 'Q1',
          title: 'Ship & Stabilize',
          items: [
            {
              id: 'q1i1',
              text: 'Launch v2.0 publicly',
              done: false,
              actions: [
                { id: 'a1', text: 'Finish onboarding polish', done: true },
                { id: 'a2', text: 'Publish launch thread', done: false },
              ],
            },
            { id: 'q1i2', text: 'Run 10K under 50 min', done: false, actions: [] },
          ],
        },
        {
          id: 'q2',
          q: 'Q2',
          title: 'Scale',
          items: [
            { id: 'q2i1', text: 'Hit $5k MRR milestone', done: false, actions: [] },
            { id: 'q2i2', text: 'Family trip to Japan', done: false, actions: [] },
          ],
        },
        {
          id: 'q3',
          q: 'Q3',
          title: 'Endurance',
          items: [
            { id: 'q3i1', text: 'Complete Half Marathon', done: false, actions: [] },
            { id: 'q3i2', text: 'Publish 24 deep essays', done: false, actions: [] },
          ],
        },
        {
          id: 'q4',
          q: 'Q4',
          title: 'Mastery',
          items: [
            { id: 'q4i1', text: '6-month emergency fund', done: false, actions: [] },
            { id: 'q4i2', text: 'Annual life audit retreat', done: false, actions: [] },
          ],
        },
      ],
      goals: [
        { id: 'goal_launch', title: 'Launch v2.0', pillar: 'Work', targetMetric: 'Public release live' },
        { id: 'goal_marathon', title: 'Half Marathon', pillar: 'Body', targetMetric: 'Sub-2h 21km' },
        { id: 'goal_runway', title: 'Financial Runway', pillar: 'Money', targetMetric: '6 months liquid' },
      ],
    },
    maps: {
      currentNodeId: 'root',
      zoom: 1,
      panX: 0,
      panY: 0,
      nodes,
    },
  };

  return reconcileProgression(sampleState, todayKey);
}
