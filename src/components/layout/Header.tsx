import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import {
  Sun,
  CheckSquare,
  CalendarRange,
  Compass,
  GitFork,
  User,
  Layers,
  Timer,
  Search,
  Sparkles,
  Palette,
  Plus,
  Sprout,
  Check,
  Calendar,
} from 'lucide-react';
import type { ThemeId, WorkspaceView } from '../../types/lifeos';
import { useLifeOS } from '../../store/LifeOSContext';
import { calculateTripleRings } from '../../lib/analytics';
import { THEMES, calculateLifeXp } from '../../utils/xpSystem';
import { SyncBadge } from '../ui/SyncBadge';
import { soundEffects } from '../../utils/soundEffects';
import { cn } from '../../lib/utils';

export const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  shortcut: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'today', label: 'Today', shortcut: '1', icon: Sun },
  { id: 'tasks', label: 'Tasks', shortcut: '2', icon: CheckSquare },
  { id: 'week', label: 'Week', shortcut: '3', icon: CalendarRange },
  { id: 'year2027', label: '2027', shortcut: '4', icon: Compass },
  { id: 'maps', label: 'Maps', shortcut: '5', icon: GitFork },
  { id: 'me', label: 'Me', shortcut: '6', icon: User },
];

const VIEW_LABELS: Record<WorkspaceView, { group: string; label: string }> = {
  today: { group: 'CORE OS', label: 'Overview' },
  week: { group: 'CORE OS', label: 'Calendar & Week' },
  analytics: { group: 'CORE OS', label: 'Habits & Growth' },
  year2027: { group: 'CORE OS', label: '2027 Architect' },
  focus: { group: 'CORE OS', label: 'Frameworks & Focus' },
  tasks: { group: 'CORE OS', label: 'Tasks & DRIP' },
  bookshelf: { group: 'LIFE MODULES', label: 'Bookshelf' },
  budget: { group: 'LIFE MODULES', label: 'Budget & Jars' },
  health: { group: 'LIFE MODULES', label: 'Health OS' },
  journal: { group: 'LIFE MODULES', label: 'Journal & Moments' },
  maps: { group: 'LIFE MODULES', label: 'Mind Maps' },
  me: { group: 'LIFE MODULES', label: 'Settings' },
};

interface HeaderProps {
  timerLabel: string;
  timerRunning: boolean;
}

export const Header: React.FC<HeaderProps> = ({ timerLabel, timerRunning }) => {
  const {
    state,
    dispatch,
    setFocusOpen,
    focusOpen,
    setCommandOpen,
    copilotOpen,
    setCopilotOpen,
    setGrowthTreeOpen,
    setQuickTaskModalOpen,
    todayHeaderRingsVisible,
  } = useLifeOS();

  const prefersReducedMotion = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const themeRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll();
  const progressScaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!themeMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (themeRef.current && !themeRef.current.contains(e.target as Node)) {
        setThemeMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setThemeMenuOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [themeMenuOpen]);

  const rings = useMemo(() => calculateTripleRings(state), [state]);
  const xp = useMemo(() => calculateLifeXp(state), [state]);
  const activeTheme: ThemeId = state.profile.theme ?? 'obsidian';
  const currentMeta = VIEW_LABELS[state.activeView];
  const showMiniRings = state.activeView === 'today' && todayHeaderRingsVisible;

  const liveDateLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-colors duration-200 border-b backdrop-blur-md app-header-surface',
        scrolled ? 'shadow-[0_4px_24px_rgba(0,0,0,0.22)]' : ''
      )}
    >
      {/* 2px Workspace Scroll-Progress Hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: prefersReducedMotion ? 0 : progressScaleX }}
        className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] origin-left bg-[#22C55E]"
      />

      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Compact Brand (< lg) or Breadcrumb + Live Date Pill */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEffects.playSoftClick();
              dispatch({ type: 'SET_VIEW', view: 'today' });
            }}
            className="lg:hidden flex items-center gap-2 shrink-0 cursor-pointer"
            aria-label="Go to Today dashboard"
          >
            <div className="w-7 h-7 rounded-lg bg-[#22C55E] flex items-center justify-center">
              <Layers className="w-3.5 h-3.5 text-[#05120A]" />
            </div>
          </button>

          <div className="hidden lg:flex items-center gap-2 text-xs">
            <span className="font-mono text-zinc-500">{currentMeta.group}</span>
            <span className="text-zinc-500">/</span>
            <span className="font-semibold text-white">{currentMeta.label}</span>
          </div>

          <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0E1110] border border-white/[0.08] text-[11px] font-mono text-zinc-300 tabular-nums">
            <Calendar className="w-3 h-3 text-[#22C55E]" />
            {liveDateLabel}
          </span>

          <AnimatePresence>
            {showMiniRings && (
              <motion.div
                initial={prefersReducedMotion ? false : { opacity: 0, x: -8, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -6, scale: 0.9 }}
                transition={{ duration: 0.2 }}
                className="hidden sm:flex items-center gap-2 pl-2 border-l border-white/[0.08]"
                title={`Pulse ${rings.pulse}% · Tasks ${rings.tasks}% · Habits ${rings.habits}%`}
              >
                <span className="font-mono text-[11px] font-semibold text-[#22C55E] tabular-nums">
                  {rings.pulse}% Day
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Right Controls: Theme Switcher | XP Level Pill | AI | Cmd | Sync | Focus | + New Task */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Themes Pill Dropdown */}
          <div ref={themeRef} className="relative">
            <button
              type="button"
              onClick={() => {
                soundEffects.playSoftClick();
                setThemeMenuOpen((o) => !o);
              }}
              aria-expanded={themeMenuOpen}
              aria-label="Switch Theme"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0E1110] hover:bg-[#141816] border border-white/[0.08] text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5 text-[#22C55E]" />
              <span className="hidden sm:inline">Themes</span>
            </button>

            <AnimatePresence>
              {themeMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.97 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 top-[calc(100%+8px)] w-64 p-2 rounded-2xl bg-[#0E1110] border border-white/[0.12] shadow-2xl z-50 space-y-1"
                >
                  <div className="px-2.5 pt-1 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-zinc-500">
                    Appearance Theme
                  </div>
                  {THEMES.map((t) => {
                    const selected = activeTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          soundEffects.playSoftClick();
                          dispatch({ type: 'SET_PROFILE_THEME', theme: t.id });
                          setThemeMenuOpen(false);
                        }}
                        className={cn(
                          'w-full flex items-center gap-2.5 p-2 rounded-xl border text-left transition-colors cursor-pointer active:scale-[0.98]',
                          selected
                            ? 'bg-[#22C55E]/12 border-[#22C55E]/35'
                            : 'bg-transparent border-transparent hover:bg-white/[0.05]'
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="w-6 h-6 rounded-full shrink-0 border"
                          style={{
                            background: `linear-gradient(135deg, ${t.previewAccent} 50%, ${t.previewSecondary} 50%)`,
                            borderColor: selected ? t.previewAccent : 'var(--border-subtle)',
                            boxShadow: selected
                              ? `0 0 0 2px var(--bg-base), 0 0 0 3.5px ${t.previewAccent}`
                              : 'none',
                          }}
                        />
                        <span className="flex-1 min-w-0">
                          <span className="block text-xs font-semibold text-white truncate">
                            {t.name}
                          </span>
                          <span className="block text-[10px] text-zinc-400 truncate">
                            {t.subtitle}
                          </span>
                        </span>
                        {selected && <Check className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />}
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Clickable XP Level Pill -> Opens Growth Tree Modal */}
          <button
            type="button"
            onClick={() => {
              soundEffects.playSoftClick();
              setGrowthTreeOpen(true);
            }}
            aria-label="Open Growth Tree and XP Breakdown"
            title={`${xp.stageLabel} · ${xp.xpInLevel}/${xp.xpForNextLevel} XP to Level ${xp.level + 1}`}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#22C55E]/12 hover:bg-[#22C55E]/20 border border-[#22C55E]/35 text-xs font-mono font-semibold text-[#22C55E] transition-colors cursor-pointer tabular-nums"
          >
            <Sprout className="w-3.5 h-3.5" />
            <span>Lv {xp.level}</span>
            <span className="hidden md:inline text-[10px] opacity-85">· {xp.totalXp} XP</span>
          </button>

          {/* AI Co-Pilot */}
          <button
            type="button"
            onClick={() => {
              soundEffects.playSoftClick();
              setCopilotOpen(!copilotOpen);
            }}
            aria-label="Open AI Life Co-Pilot (Ctrl+J)"
            title="AI Life Co-Pilot (Ctrl+J)"
            className={cn(
              'hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer',
              copilotOpen
                ? 'bg-[#22C55E] border-[#22C55E] text-[#05120A]'
                : 'bg-[#0E1110] hover:bg-[#141816] border-[#22C55E]/30 text-[#22C55E]'
            )}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Co-Pilot</span>
          </button>

          {/* Command Palette */}
          <button
            type="button"
            onClick={() => {
              soundEffects.playSoftClick();
              setCommandOpen(true);
            }}
            aria-label="Open Command Palette (Ctrl+K)"
            className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0E1110] hover:bg-[#141816] border border-white/[0.08] text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden xl:inline font-mono text-[10px] px-1 py-0.5 rounded bg-white/[0.06] text-zinc-300">
              Ctrl K
            </span>
          </button>

          <div className="hidden xl:block">
            <SyncBadge />
          </div>

          {/* Focus Timer Pill */}
          <button
            type="button"
            onClick={() => {
              soundEffects.playSoftClick();
              setFocusOpen(!focusOpen);
            }}
            aria-label="Toggle Focus Timer"
            className={cn(
              'hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer',
              timerRunning
                ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
                : 'bg-[#0E1110] hover:bg-[#141816] border-white/[0.08] text-zinc-300'
            )}
          >
            <Timer className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums hidden xl:inline">
              {timerRunning ? timerLabel : 'Focus'}
            </span>
          </button>

          {/* Primary + New Task CTA */}
          <button
            type="button"
            onClick={() => {
              soundEffects.playSoftClick();
              setQuickTaskModalOpen(true);
            }}
            className="obsidian-btn-primary px-3 py-1.5 text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">New Task</span>
          </button>
        </div>
      </div>
    </header>
  );
};
