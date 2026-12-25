import React from 'react';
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
import { SyncBadge } from '../ui/SyncBadge';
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
  } = useLifeOS();

  return (
    <header className="sticky top-0 z-40 backdrop-blur-xl bg-canvas/88 border-b border-[var(--color-rule)]">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_VIEW', view: 'today' })}
          className="flex items-center gap-2.5 group shrink-0"
          aria-label="Go to Today dashboard"
        >
          <div className="w-8 h-8 rounded-[4px] bg-accent flex items-center justify-center group-hover:scale-105 transition-transform">
            <Layers className="w-4 h-4 text-[var(--color-accent-ink)]" />
          </div>
          <div className="text-left hidden sm:block">
            <div className="text-sm font-bold tracking-tight text-white leading-none">
              Not Another Planner
            </div>
            <div className="text-[10px] font-mono text-muted tracking-wider uppercase mt-0.5">
              Life OS · 2.0
            </div>
          </div>
        </button>

        {/* Desktop 6-Tab Navigation */}
        <nav
          className="hidden md:flex items-center bg-card p-1 rounded-[4px] border border-[var(--color-rule)]"
          aria-label="Main workspace navigation"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = state.activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => dispatch({ type: 'SET_VIEW', view: item.id })}
                title={`${item.label} (${item.shortcut})`}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'px-3 lg:px-3.5 py-1.5 rounded-[2px] text-xs lg:text-sm font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap',
                  active
                    ? 'bg-accent text-[var(--color-accent-ink)] font-semibold'
                    : 'text-muted hover:text-white hover:bg-white/[0.05]'
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCopilotOpen(!copilotOpen)}
            aria-label="Open AI Life Co-Pilot (Ctrl+J)"
            title="AI Life Co-Pilot (Ctrl+J)"
            className={cn(
              'flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-[4px] border text-xs font-semibold transition-colors',
              copilotOpen
                ? 'bg-accent border-[var(--color-focus)] text-[var(--color-accent-ink)]'
                : 'bg-cardHover hover:bg-accent/20 border-[var(--color-rule-2)] text-[var(--color-accent)]'
            )}
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
            <span className="hidden sm:inline">AI Co-Pilot</span>
          </button>

          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            aria-label="Open Command Palette (Ctrl+K)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-xs text-muted hover:text-white transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden lg:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300">
              Ctrl K
            </span>
          </button>

          <SyncBadge />

          <button
            type="button"
            onClick={() => setFocusOpen(!focusOpen)}
            aria-label="Toggle Focus Timer"
            className={cn(
              'flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-[4px] border text-xs sm:text-sm font-medium transition-colors',
              timerRunning
                ? 'bg-accent/25 border-[var(--color-focus)] text-[var(--color-ink)]'
                : 'bg-card hover:bg-cardHover border-[var(--color-rule)] text-[var(--color-accent)]'
            )}
          >
            <span
              className={cn(
                'w-2 h-2 rounded-full bg-blue-400',
                timerRunning && 'animate-ping'
              )}
            />
            <Timer className="w-4 h-4" />
            <span className="font-mono tabular-nums hidden sm:inline">
              {timerRunning ? timerLabel : 'Focus'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
