import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarRange,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Compass,
  GitFork,
  HeartPulse,
  Layers,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Sun,
  Timer,
  Wallet,
} from 'lucide-react';
import type { WorkspaceView } from '../../types/lifeos';
import { useLifeOS } from '../../store/LifeOSContext';
import { useSync } from '../../store/SyncContext';
import { cn } from '../../lib/utils';

interface SidebarRailProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

interface NavItemDef {
  id: WorkspaceView;
  label: string;
  shortcut?: string;
  icon: React.FC<{ className?: string }>;
}

const CORE_OS_GROUP: NavItemDef[] = [
  { id: 'today', label: 'Overview (Today)', shortcut: '1', icon: Sun },
  { id: 'week', label: 'Calendar & Week', shortcut: '3', icon: CalendarRange },
  { id: 'analytics', label: 'Habits & Growth', icon: Activity },
  { id: 'year2027', label: '2027 Architect', shortcut: '4', icon: Compass },
  { id: 'focus', label: 'Frameworks & Focus', icon: Timer },
  { id: 'tasks', label: 'Tasks & DRIP', shortcut: '2', icon: CheckSquare },
];

const LIFE_MODULES_GROUP: NavItemDef[] = [
  { id: 'bookshelf', label: 'Bookshelf', icon: BookOpen },
  { id: 'budget', label: 'Budget & Jars', icon: Wallet },
  { id: 'health', label: 'Health OS', icon: HeartPulse },
  { id: 'journal', label: 'Journal & Moments', icon: NotebookPen },
  { id: 'maps', label: 'Mind Maps', shortcut: '5', icon: GitFork },
  { id: 'me', label: 'Settings', shortcut: '6', icon: Settings },
];

export const SidebarRail: React.FC<SidebarRailProps> = ({ collapsed, onToggleCollapse }) => {
  const { state, dispatch } = useLifeOS();
  const { user } = useSync();
  const [coreOpen, setCoreOpen] = useState(true);
  const [lifeOpen, setLifeOpen] = useState(true);

  const renderGroup = (
    title: string,
    isOpen: boolean,
    toggleOpen: () => void,
    items: NavItemDef[]
  ) => (
    <div className="space-y-1">
      {!collapsed && (
        <button
          type="button"
          onClick={toggleOpen}
          className="w-full px-2.5 pb-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer"
        >
          <span>{title}</span>
          {isOpen ? (
            <ChevronDown className="w-3 h-3" />
          ) : (
            <ChevronRight className="w-3 h-3" />
          )}
        </button>
      )}
      {(collapsed || isOpen) &&
        items.map((item) => {
          const Icon = item.icon;
          const active = state.activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => dispatch({ type: 'SET_VIEW', view: item.id })}
              title={collapsed ? item.label : undefined}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl border text-xs font-medium transition-all cursor-pointer',
                collapsed ? 'justify-center' : 'justify-between',
                active
                  ? 'bg-[#22C55E]/12 border-[#22C55E]/35 text-[#22C55E]'
                  : 'bg-transparent border-transparent text-zinc-400 hover:text-white hover:bg-white/[0.04]'
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </span>
              {!collapsed && item.shortcut && (
                <kbd className="text-[10px] font-mono text-zinc-500">{item.shortcut}</kbd>
              )}
            </button>
          );
        })}
    </div>
  );

  return (
    <aside
      aria-label="Workspace spatial navigation"
      className={cn(
        'hidden lg:flex flex-col justify-between sticky top-0 h-[100dvh] overflow-y-auto shrink-0 app-sidebar-surface border-r transition-[width] duration-150 select-none',
        collapsed ? 'w-[72px] p-2.5' : 'w-60 p-4'
      )}
    >
      <div className="space-y-6">
        {/* Brand Row */}
        <div className={cn('flex items-center', collapsed ? 'justify-center' : 'justify-between')}>
          {!collapsed && (
            <button
              type="button"
              onClick={() => dispatch({ type: 'SET_VIEW', view: 'today' })}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <div className="w-8 h-8 rounded-lg bg-[#22C55E] flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4 text-[#05120A]" />
              </div>
              <div>
                <div className="text-xs font-bold text-white leading-none">
                  Not Another Planner
                </div>
                <div className="text-[10px] font-mono text-zinc-500 mt-1">Life OS</div>
              </div>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-zinc-500 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* Grouped Sections */}
        <div className="space-y-5">
          {renderGroup('CORE OS', coreOpen, () => setCoreOpen((v) => !v), CORE_OS_GROUP)}
          {renderGroup('LIFE MODULES', lifeOpen, () => setLifeOpen((v) => !v), LIFE_MODULES_GROUP)}
        </div>
      </div>

      {/* Account Footer */}
      {!collapsed && (
        <button
          type="button"
          onClick={() => dispatch({ type: 'SET_VIEW', view: 'me' })}
          className="w-full p-2.5 rounded-xl bg-[#0E1110] border border-white/[0.08] hover:border-white/[0.15] text-left transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-medium text-white truncate">{state.profile.name}</div>
            <BarChart3 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />
          </div>
          <div className="text-[10px] font-mono text-zinc-500 truncate mt-0.5">
            {user?.email ?? 'Personal account'}
          </div>
        </button>
      )}
    </aside>
  );
};
