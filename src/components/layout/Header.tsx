import React, { useEffect, useMemo, useState } from 'react';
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
} from 'lucide-react';
import type { WorkspaceView } from '../../types/lifeos';
import { useLifeOS } from '../../store/LifeOSContext';
import { calculateTripleRings } from '../../lib/analytics';
import { SyncBadge } from '../ui/SyncBadge';
import { LifeIsland } from '../LifeIsland';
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

const VIEW_LABELS: Record<WorkspaceView, string> = {
  today: 'Today Command',
  focus: 'Focus Room',
  tasks: 'Task Builder',
  week: 'Weekly Planner',
  year2027: '2027 Architecture',
  maps: 'Mind Maps',
  analytics: 'Weekly Review',
  me: 'System & Account',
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
    todayHeaderRingsVisible,
  } = useLifeOS();

  const prefersReducedMotion = useReducedMotion();
  const [scrolled, setScrolled] = useState(false);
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

  const rings = useMemo(() => calculateTripleRings(state), [state]);
  const showMiniRings = state.activeView === 'today' && todayHeaderRingsVisible;

  return (
    <header
      className={cn(
        'sticky top-0 z-40 transition-colors duration-200 border-b',
        scrolled
          ? 'backdrop-blur-md bg-[#090B0A]/85 border-white/[0.1]'
          : 'backdrop-blur-sm bg-[#090B0A]/75 border-white/[0.07]'
      )}
    >
      {/* 2px Workspace Scroll-Progress Emerald Hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: prefersReducedMotion ? 0 : progressScaleX }}
        className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] origin-left bg-gradient-to-r from-[#22C55E]/40 via-[#22C55E] to-[#4ADE80]"
      />

      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Compact Brand (< lg) or Active Section Crumb + Scroll-Revealed Mini Rings */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEffects.playSoftClick();
              dispatch({ type: 'SET_VIEW', view: 'today' });
            }}
            className="lg:hidden flex items-center gap-2 shrink-0"
            aria-label="Go to Today dashboard"
          >
            <div className="w-7 h-7 rounded-lg bg-[#22C55E] flex items-center justify-center">
              <Layers className="w-3.5 h-3.5 text-[#05120A]" />
            </div>
          </button>

          <div className="hidden lg:flex items-center gap-2 text-xs">
            <span className="font-mono text-zinc-500">Workspace</span>
            <span className="text-zinc-600">/</span>
            <span className="font-medium text-white">{VIEW_LABELS[state.activeView]}</span>
          </div>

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
                <svg viewBox="0 0 28 28" className="w-6 h-6 -rotate-90 shrink-0" aria-hidden="true">
                  <circle cx="14" cy="14" r="11" fill="none" stroke="rgba(34,197,94,0.18)" strokeWidth="2.4" />
                  <circle
                    cx="14"
                    cy="14"
                    r="11"
                    fill="none"
                    stroke="#22C55E"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 11}
                    strokeDashoffset={2 * Math.PI * 11 * (1 - rings.tasks / 100)}
                  />
                  <circle cx="14" cy="14" r="7.5" fill="none" stroke="rgba(168,85,247,0.18)" strokeWidth="2.2" />
                  <circle
                    cx="14"
                    cy="14"
                    r="7.5"
                    fill="none"
                    stroke="#A855F7"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 7.5}
                    strokeDashoffset={2 * Math.PI * 7.5 * (1 - rings.habits / 100)}
                  />
                  <circle cx="14" cy="14" r="4" fill="none" stroke="rgba(56,189,248,0.18)" strokeWidth="2" />
                  <circle
                    cx="14"
                    cy="14"
                    r="4"
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 4}
                    strokeDashoffset={2 * Math.PI * 4 * (1 - rings.health / 100)}
                  />
                </svg>
                <span className="font-mono text-[11px] font-semibold text-[#22C55E] tabular-nums">
                  {rings.pulse}%
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Center: Tablet Nav (md..lg) OR Dynamic LifeIsland */}
        <div className="flex-1 flex items-center justify-center min-w-0">
          <div className="hidden lg:flex">
            <LifeIsland />
          </div>

          <div className="lg:hidden flex items-center gap-2">
            <nav
              className="hidden md:flex items-center bg-[#0E1110] p-1 rounded-xl border border-white/[0.08]"
              aria-label="Main workspace navigation"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = state.activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      soundEffects.playSoftClick();
                      dispatch({ type: 'SET_VIEW', view: item.id });
                    }}
                    title={`${item.label} (${item.shortcut})`}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap',
                      active
                        ? 'bg-[#22C55E] text-[#05120A] font-semibold'
                        : 'text-zinc-400 hover:text-white'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="md:hidden">
              <LifeIsland />
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              soundEffects.playSoftClick();
              setCopilotOpen(!copilotOpen);
            }}
            aria-label="Open AI Life Co-Pilot (Ctrl+J)"
            title="AI Life Co-Pilot (Ctrl+J)"
            className={cn(
              'flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer',
              copilotOpen
                ? 'bg-[#22C55E] border-[#22C55E] text-[#05120A]'
                : 'bg-[#0E1110] hover:bg-[#141816] border-[#22C55E]/35 text-[#22C55E]'
            )}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">AI Co-Pilot</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEffects.playSoftClick();
              setCommandOpen(true);
            }}
            aria-label="Open Command Palette (Ctrl+K)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0E1110] hover:bg-[#141816] border border-white/[0.08] text-xs text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden lg:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-300">
              Ctrl K
            </span>
          </button>

          <div className="hidden sm:block">
            <SyncBadge />
          </div>

          <button
            type="button"
            onClick={() => {
              soundEffects.playSoftClick();
              setFocusOpen(!focusOpen);
            }}
            aria-label="Toggle Focus Timer"
            className={cn(
              'flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer',
              timerRunning
                ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
                : 'bg-[#0E1110] hover:bg-[#141816] border-white/[0.08] text-zinc-300'
            )}
          >
            <span
              className={cn(
                'w-1.5 h-1.5 rounded-full',
                timerRunning ? 'bg-[#22C55E] animate-pulse' : 'bg-zinc-500'
              )}
            />
            <Timer className="w-3.5 h-3.5" />
            <span className="font-mono tabular-nums hidden sm:inline">
              {timerRunning ? timerLabel : 'Focus'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
