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
    <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#090C12]/80 border-b border-white/[0.07]">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_VIEW', view: 'today' })}
          className="flex items-center gap-2.5 group shrink-0"
          aria-label="Go to Today dashboard"
        >
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/20 group-hover:scale-105 transition-transform">
            <Layers className="w-4 h-4 text-white" />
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
          className="hidden md:flex items-center bg-[#11151E] p-1 rounded-xl border border-white/[0.07]"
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
                  'px-3 lg:px-3.5 py-1.5 rounded-lg text-xs lg:text-sm font-medium transition-all flex items-center gap-1.5 whitespace-nowrap',
                  active
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25'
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
              'flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all',
              copilotOpen
                ? 'bg-cyan-500/25 border-cyan-400/60 text-cyan-200 glow-blue'
                : 'bg-gradient-to-r from-blue-600/20 to-cyan-500/15 hover:from-blue-600/30 hover:to-cyan-500/25 border-blue-400/35 text-cyan-200 glow-blue'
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
              'flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs sm:text-sm font-medium transition-all',
              timerRunning
                ? 'bg-blue-600/25 border-blue-400/60 text-blue-200 glow-blue'
                : 'bg-blue-500/10 hover:bg-blue-500/20 border-blue-500/30 text-blue-400'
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
