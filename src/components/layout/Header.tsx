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
  } = useLifeOS();

  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-[#090B0A]/92 border-b border-white/[0.08]">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Compact Brand (< lg) or Active Section Crumb (lg+) */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => dispatch({ type: 'SET_VIEW', view: 'today' })}
            className="lg:hidden flex items-center gap-2.5 shrink-0"
            aria-label="Go to Today dashboard"
          >
            <div className="w-7 h-7 rounded-lg bg-[#22C55E] flex items-center justify-center">
              <Layers className="w-3.5 h-3.5 text-[#05120A]" />
            </div>
            <span className="text-sm font-bold text-white hidden sm:inline">Life OS</span>
          </button>

          <div className="hidden lg:flex items-center gap-2 text-xs">
            <span className="font-mono text-zinc-500">Workspace</span>
            <span className="text-zinc-600">/</span>
            <span className="font-medium text-white">{VIEW_LABELS[state.activeView]}</span>
          </div>
        </div>

        {/* Tablet Navigation (md..lg only, hidden on desktop where SidebarRail lives) */}
        <nav
          className="hidden md:flex lg:hidden items-center bg-[#0E1110] p-1 rounded-xl border border-white/[0.08]"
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

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setCopilotOpen(!copilotOpen)}
            aria-label="Open AI Life Co-Pilot (Ctrl+J)"
            title="AI Life Co-Pilot (Ctrl+J)"
            className={cn(
              'flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors',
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
            onClick={() => setCommandOpen(true)}
            aria-label="Open Command Palette (Ctrl+K)"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#0E1110] hover:bg-[#141816] border border-white/[0.08] text-xs text-zinc-400 hover:text-white transition-colors"
          >
            <Search className="w-3.5 h-3.5" />
            <span className="hidden lg:inline font-mono text-[10px] px-1.5 py-0.5 rounded bg-white/[0.06] text-zinc-300">
              Ctrl K
            </span>
          </button>

          <SyncBadge />

          <button
            type="button"
            onClick={() => setFocusOpen(!focusOpen)}
            aria-label="Toggle Focus Timer"
            className={cn(
              'flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors',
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
