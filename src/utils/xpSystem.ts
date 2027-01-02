import type {
  BookItem,
  LifeOSState,
  SavingsJar,
  SupplementItem,
  ThemeId,
} from '../types/lifeos';
import { getLocalDateKey, shiftDateKey } from './dailyRollover';

/** Single-line switch to change the default app theme ('obsidian' | 'plum' | 'twilight' | 'dawn') */
export const DEFAULT_APP_THEME: ThemeId = 'obsidian';

export const THEME_STORAGE_KEY = 'lifeos_theme';
const LEGACY_THEME_STORAGE_KEY = 'nap_lifeos_theme';

export const CANONICAL_THEME_ATTR: Record<ThemeId, string> = {
  obsidian: 'obsidian-emerald',
  plum: 'midnight-plum',
  twilight: 'twilight-glass',
  dawn: 'luminous-dawn',
};

export interface ThemeMeta {
  id: ThemeId;
  canonicalId: string;
  name: string;
  subtitle: string;
  previewBg: string;
  previewCard: string;
  previewAccent: string;
  previewSecondary: string;
  isLight?: boolean;
}

export const THEMES: ThemeMeta[] = [
  {
    id: 'plum',
    canonicalId: 'midnight-plum',
    name: 'Midnight Plum',
    subtitle: 'Cozy dusk plum & rose-gold glass',
    previewBg: '#140F17',
    previewCard: '#251C2A',
    previewAccent: '#E8A5B8',
    previewSecondary: '#F4C97A',
  },
  {
    id: 'obsidian',
    canonicalId: 'obsidian-emerald',
    name: 'Obsidian Emerald',
    subtitle: 'Signature obsidian & emerald glow',
    previewBg: '#060908',
    previewCard: '#111614',
    previewAccent: '#22C55E',
    previewSecondary: '#16A34A',
  },
  {
    id: 'twilight',
    canonicalId: 'twilight-glass',
    name: 'Twilight Glass',
    subtitle: 'Deep indigo frosted glass & sky glow',
    previewBg: '#0D111D',
    previewCard: '#181F34',
    previewAccent: '#818CF8',
    previewSecondary: '#60A5FA',
  },
  {
    id: 'dawn',
    canonicalId: 'luminous-dawn',
    name: 'Luminous Dawn',
    subtitle: 'Warm ivory light mode & sage-rose',
    previewBg: '#FAF6F2',
    previewCard: '#FFFFFF',
    previewAccent: '#5A8F76',
    previewSecondary: '#C87A8E',
    isLight: true,
  },
];

export const DEFAULT_SUPPLEMENTS: SupplementItem[] = [
  { id: 'sup_d3', name: 'Vitamin D3', dose: '2000 IU', takenDates: [] },
  { id: 'sup_mg', name: 'Magnesium', dose: '300 mg', takenDates: [] },
  { id: 'sup_om', name: 'Omega-3', dose: '1000 mg', takenDates: [] },
  { id: 'sup_cr', name: 'Creatine', dose: '5 g', takenDates: [] },
];

export const SAMPLE_BOOKS: BookItem[] = [
  {
    id: 'book_atomic',
    title: 'Atomic Habits',
    author: 'James Clear',
    totalPages: 320,
    currentPage: 172,
    color: '#10B981',
    status: 'reading',
    quote: 'You do not rise to the level of your goals. You fall to the level of your systems.',
    notes: 'Focus on making the 2-minute version effortless before increasing duration.',
  },
  {
    id: 'book_deepwork',
    title: 'Deep Work',
    author: 'Cal Newport',
    totalPages: 296,
    currentPage: 296,
    color: '#6366F1',
    status: 'finished',
    quote: 'Clarity about what matters provides clarity about what does not.',
    notes: 'Protect the first 90 minutes each morning from messages and context switches.',
    finishedAt: '2026-12-10',
  },
  {
    id: 'book_naval',
    title: 'The Almanack of Naval Ravikant',
    author: 'Eric Jorgenson',
    totalPages: 244,
    currentPage: 68,
    color: '#F59E0B',
    status: 'reading',
    quote: 'Play long-term games with long-term people.',
    notes: 'Specific knowledge + accountability + leverage compounds relentlessly.',
  },
];

export const SAMPLE_JARS: SavingsJar[] = [
  {
    id: 'jar_emergency',
    name: 'Emergency Fund',
    target: 50000,
    saved: 28500,
    color: '#22C55E',
    icon: 'shield',
  },
  {
    id: 'jar_setup',
    name: 'MacBook / Setup',
    target: 120000,
    saved: 42000,
    color: '#38BDF8',
    icon: 'laptop',
  },
  {
    id: 'jar_travel',
    name: '2027 Travel',
    target: 80000,
    saved: 19000,
    color: '#F59E0B',
    icon: 'plane',
  },
];

export interface XpBreakdown {
  tasksXp: number;
  habitsXp: number;
  readingXp: number;
  wellnessXp: number;
  hydrationXp: number;
  totalXp: number;
  level: number;
  xpInLevel: number;
  xpForNextLevel: number;
  progressPct: number;
  stage: 'seed' | 'sapling' | 'canopy' | 'luminous';
  stageLabel: string;
}

export function getTreeStageFromLevel(level: number): {
  stage: XpBreakdown['stage'];
  stageLabel: string;
} {
  if (level >= 8) return { stage: 'luminous', stageLabel: 'Full Luminous Tree' };
  if (level >= 5) return { stage: 'canopy', stageLabel: 'Glowing Canopy' };
  if (level >= 3) return { stage: 'sapling', stageLabel: 'Rising Sapling' };
  return { stage: 'seed', stageLabel: 'Awakening Seed' };
}

export function calculateLifeXp(state: LifeOSState): XpBreakdown {
  const completedTasks = state.tasks.filter((t) => t.done);
  const completedPlan = state.today.plan.filter((p) => p.done && !p.taskId).length;
  const completedTop3 = state.today.top3.filter((t) => t.done).length;
  const tasksXp =
    state.tasks.filter(task => task.creationXp === 1).length +
    completedTasks.reduce((sum, t) => sum + (t.xpValue ?? 10), 0) +
    (state.taskCompletionHistory?.reduce((sum, h) => sum + Math.max(5, h.xpAwarded), 0) ?? 0) +
    completedPlan * 5 +
    completedTop3 * 10;

  const habitDatesTotal = state.today.habits.reduce(
    (sum, h) => sum + (Array.isArray(h.completedDates) ? h.completedDates.length : h.streak.filter(Boolean).length),
    0
  );
  const habitsXp = habitDatesTotal * 15;

  const books = state.bookshelf ?? [];
  const bookPages = books.reduce((sum, b) => sum + Math.max(0, b.currentPage), 0);
  const booksFinished = books.filter((b) => b.status === 'finished' || b.currentPage >= b.totalPages).length;
  const readingXp = bookPages * 1 + booksFinished * 50 + state.today.reading.pagesToday * 2;

  const todayWaterXp = state.today.water * 5;
  const archivedWaterXp = Object.values(state.dailyLogs ?? {}).reduce(
    (sum, d) => d.date === state.today.dateKey
      ? sum
      : sum + (d.waterGlasses ?? Math.round(d.waterMl / 250)) * 5,
    0
  );
  const stepsXp = Math.floor((state.today.steps ?? 0) / 1000) * 5;
  const workoutXp = (state.health?.workouts ?? []).length * 20;
  const focusXp = state.profile.focusMinutes;
  const wellnessXp = todayWaterXp + archivedWaterXp + stepsXp + workoutXp + focusXp;

  const totalXp = tasksXp + habitsXp + readingXp + wellnessXp;

  // Progressive curve: Level 1 -> 100, Level 2 -> 150, Level 3 -> 200...
  let level = 1;
  let remaining = totalXp;
  while (remaining >= 100 + (level - 1) * 50 && level < 99) {
    remaining -= 100 + (level - 1) * 50;
    level += 1;
  }
  const xpForNextLevel = 100 + (level - 1) * 50;
  const progressPct = Math.min(100, Math.round((remaining / xpForNextLevel) * 100));
  const { stage, stageLabel } = getTreeStageFromLevel(level);

  return {
    tasksXp,
    habitsXp,
    readingXp,
    wellnessXp,
    hydrationXp: todayWaterXp + archivedWaterXp,
    totalXp,
    level,
    xpInLevel: remaining,
    xpForNextLevel,
    progressPct,
    stage,
    stageLabel,
  };
}

export interface HeatmapCell {
  date: string;
  label: string;
  level: 0 | 1 | 2 | 3 | 4;
  score: number;
}

export function buildRhythmHeatmap(state: LifeOSState, weeks: 12 | 24 = 12): HeatmapCell[] {
  const totalDays = weeks * 7;
  const todayKey = getLocalDateKey();
  const habitCountByDate: Record<string, number> = {};
  for (const h of state.today.habits) {
    for (const d of h.completedDates ?? []) {
      habitCountByDate[d] = (habitCountByDate[d] ?? 0) + 1;
    }
  }
  const workoutDates = new Set((state.health?.workouts ?? []).map((w) => w.date));
  const focusDates = new Set((state.today.focusHistory ?? []).map((f) => f.date));

  return Array.from({ length: totalDays }, (_, i) => {
    const dKey = shiftDateKey(todayKey, i - (totalDays - 1));
    const snap = state.dailyLogs?.[dKey];
    let score = 0;
    if (snap) {
      if (snap.tasksCompleted > 0) score += 2;
      if (snap.habitCompletionPct >= 50) score += 1;
      if (snap.waterGoalMet) score += 1;
      if (snap.focusMinutes >= 20) score += 1;
    }
    if ((habitCountByDate[dKey] ?? 0) >= 2) score += 2;
    else if ((habitCountByDate[dKey] ?? 0) >= 1) score += 1;
    if (workoutDates.has(dKey)) score += 1;
    if (focusDates.has(dKey)) score += 1;
    if (dKey === todayKey && state.today.water >= 2) score += 1;

    const level: 0 | 1 | 2 | 3 | 4 =
      score >= 5 ? 4 : score >= 3 ? 3 : score >= 2 ? 2 : score >= 1 ? 1 : 0;

    const [y, m, d] = dKey.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return { date: dKey, label, level, score };
  });
}

export interface MedalItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  accent: string;
}

export function computeMedals(state: LifeOSState, xp: XpBreakdown): MedalItem[] {
  const habitsDoneToday = state.today.habits.filter((h) => h.streak[6]).length;
  const maxHabitStreak = state.today.habits.reduce((m, h) => Math.max(m, h.bestStreak ?? h.currentStreak ?? 0), 0);
  const finishedBooks = (state.bookshelf ?? []).filter(
    (b) => b.status === 'finished' || b.currentPage >= b.totalPages
  ).length;
  const jarFull = [state.budget, state.budget?.alternate].some(ledger =>
    ledger?.jars.some(j => j.target > 0 && j.saved >= j.target));

  return [
    {
      id: 'medal_first_drop',
      title: 'Hydration Flow',
      description: 'Log 4+ glasses in a day',
      unlocked: state.today.water >= 4 || state.today.waterStreak >= 1,
      accent: '#38BDF8',
    },
    {
      id: 'medal_habit_spark',
      title: 'Streak Builder',
      description: 'Reach a 3-day habit streak',
      unlocked: maxHabitStreak >= 3 || habitsDoneToday >= 3,
      accent: '#F59E0B',
    },
    {
      id: 'medal_reader',
      title: 'Book Finisher',
      description: 'Finish a book on your shelf',
      unlocked: finishedBooks >= 1,
      accent: '#A855F7',
    },
    {
      id: 'medal_steps',
      title: '10K Strider',
      description: 'Hit 10,000 daily steps',
      unlocked: (state.today.steps ?? 0) >= 10000,
      accent: '#22C55E',
    },
    {
      id: 'medal_jar',
      title: 'Jar Master',
      description: 'Fill a savings jar to 100%',
      unlocked: jarFull,
      accent: '#EC4899',
    },
    {
      id: 'medal_level5',
      title: 'Canopy Tier',
      description: 'Reach Life OS Level 5',
      unlocked: xp.level >= 5,
      accent: '#818CF8',
    },
  ];
}

export function getStoredTheme(): ThemeId {
  try {
    const raw =
      localStorage.getItem(THEME_STORAGE_KEY) ??
      localStorage.getItem(LEGACY_THEME_STORAGE_KEY);
    if (raw === 'obsidian' || raw === 'obsidian-emerald') return 'obsidian';
    if (raw === 'plum' || raw === 'midnight-plum') return 'plum';
    if (raw === 'twilight' || raw === 'twilight-glass') return 'twilight';
    if (raw === 'dawn' || raw === 'luminous-dawn') return 'dawn';
  } catch {
    // ignore storage access issues
  }
  return DEFAULT_APP_THEME;
}

export function applyThemeAttribute(theme: ThemeId): void {
  const canonical = CANONICAL_THEME_ATTR[theme] ?? CANONICAL_THEME_ATTR[DEFAULT_APP_THEME];
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', canonical);
    if (theme === 'dawn') {
      document.documentElement.classList.remove('dark');
    } else {
      document.documentElement.classList.add('dark');
    }
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, canonical);
    localStorage.setItem(LEGACY_THEME_STORAGE_KEY, theme);
  } catch {
    // ignore storage access issues
  }
}

export function downscaleImageFileToDataUrl(file: File, maxDim = 640): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const ratio = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * ratio));
        const h = Math.max(1, Math.round(img.height * ratio));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
