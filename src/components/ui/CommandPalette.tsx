import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarRange,
  CheckSquare,
  Compass,
  Download,
  Droplets,
  GitFork,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Timer,
  User,
} from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { useSync } from '../../store/SyncContext';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { useAndroidBackButton } from '../../hooks/useAndroidBackButton';
import { createId } from '../../lib/utils';

interface CommandAction {
  id: string;
  label: string;
  group: string;
  hint?: string;
  icon: React.FC<{ className?: string }>;
  run: () => void;
}

export const CommandPalette: React.FC = () => {
  const {
    state,
    dispatch,
    commandOpen,
    setCommandOpen,
    exportBackup,
    launchFocusForTask,
    showToast,
  } = useLifeOS();
  const { syncNow } = useSync();

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const closePalette = () => setCommandOpen(false);
  useFocusTrap(containerRef, commandOpen, closePalette);
  useAndroidBackButton(commandOpen, closePalette);

  useEffect(() => {
    if (commandOpen) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 15);
    }
  }, [commandOpen]);

  const commands = useMemo<CommandAction[]>(() => {
    const base: CommandAction[] = [
      {
        id: 'nav-today',
        label: 'Go to Today Dashboard',
        group: 'Navigation',
        hint: '1',
        icon: Sun,
        run: () => dispatch({ type: 'SET_VIEW', view: 'today' }),
      },
      {
        id: 'nav-tasks',
        label: 'Go to Tasks (5-View Builder)',
        group: 'Navigation',
        hint: '2',
        icon: CheckSquare,
        run: () => dispatch({ type: 'SET_VIEW', view: 'tasks' }),
      },
      {
        id: 'nav-week',
        label: 'Go to Weekly Planner',
        group: 'Navigation',
        hint: '3',
        icon: CalendarRange,
        run: () => dispatch({ type: 'SET_VIEW', view: 'week' }),
      },
      {
        id: 'nav-2027',
        label: 'Go to 2027 Life Wheel',
        group: 'Navigation',
        hint: '4',
        icon: Compass,
        run: () => dispatch({ type: 'SET_VIEW', view: 'year2027' }),
      },
      {
        id: 'nav-maps',
        label: 'Go to Mind Maps',
        group: 'Navigation',
        hint: '5',
        icon: GitFork,
        run: () => dispatch({ type: 'SET_VIEW', view: 'maps' }),
      },
      {
        id: 'nav-focus',
        label: 'Go to Focus Room',
        group: 'Navigation',
        icon: Timer,
        run: () => dispatch({ type: 'SET_VIEW', view: 'focus' }),
      },
      {
        id: 'nav-analytics',
        label: 'Go to Analytics Weekly Review',
        group: 'Navigation',
        icon: Sparkles,
        run: () => dispatch({ type: 'SET_VIEW', view: 'analytics' }),
      },
      {
        id: 'nav-me',
        label: 'Go to Me & Analytics',
        group: 'Navigation',
        hint: '6',
        icon: User,
        run: () => dispatch({ type: 'SET_VIEW', view: 'me' }),
      },
      {
        id: 'act-water',
        label: 'Log +1 Glass of Water',
        group: 'Quick Actions',
        icon: Droplets,
        run: () => {
          dispatch({ type: 'UPDATE_WATER', delta: 1 });
          showToast('Logged +1 glass of water', 'success');
        },
      },
      {
        id: 'act-focus',
        label: 'Open Focus Engine & Zen Mode',
        group: 'Quick Actions',
        icon: Timer,
        run: () => launchFocusForTask('Deep Work Session'),
      },
      {
        id: 'act-sync',
        label: 'Save Progress Now',
        group: 'System',
        icon: RefreshCw,
        run: () => void syncNow(),
      },
      {
        id: 'act-export',
        label: 'Export JSON Backup',
        group: 'System',
        icon: Download,
        run: exportBackup,
      },
      {
        id: 'act-sample',
        label: 'Load Sample Template Data',
        group: 'System',
        icon: Sparkles,
        run: () => {
          dispatch({ type: 'LOAD_SAMPLE_TEMPLATE' });
          showToast('Sample template loaded', 'success');
        },
      },
    ];

    const taskCmds: CommandAction[] = state.tasks.slice(0, 12).map((t) => ({
      id: `task-${t.id}`,
      label: t.text,
      group: 'Tasks',
      hint: t.done ? 'Done' : 'Focus',
      icon: CheckSquare,
      run: () => launchFocusForTask(t.text),
    }));

    const nodeCmds: CommandAction[] = Object.values(state.maps.nodes)
      .slice(0, 10)
      .map((n) => ({
        id: `node-${n.id}`,
        label: `Map: ${n.label}`,
        group: 'Mind Map',
        icon: GitFork,
        run: () => {
          dispatch({ type: 'SET_MAP_CURRENT', nodeId: n.id });
          dispatch({ type: 'SET_VIEW', view: 'maps' });
        },
      }));

    return [...base, ...taskCmds, ...nodeCmds];
  }, [dispatch, exportBackup, launchFocusForTask, showToast, state.maps.nodes, state.tasks, syncNow]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = q
      ? commands.filter(
          (c) =>
            c.label.toLowerCase().includes(q) ||
            c.group.toLowerCase().includes(q)
        )
      : commands;

    if (q) {
      const quickAdd: CommandAction = {
        id: 'quick-add-task',
        label: `Create task: "${query.trim()}"`,
        group: 'Create',
        hint: 'Enter',
        icon: Plus,
        run: () => {
          dispatch({
            type: 'ADD_TASK',
            task: {
              id: createId('t'),
              text: query.trim(),
              done: false,
              status: 'todo',
              priority: 'medium',
              quadrant: 'q2_schedule',
              category: 'personal',
              tags: [],
              subtasks: [],
              createdAt: new Date().toISOString(),
            },
          });
          showToast(`Task added: "${query.trim()}"`, 'success');
        },
      };
      return [...matches, quickAdd];
    }

    return matches;
  }, [commands, query, dispatch, showToast]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!commandOpen) return null;

  const runItem = (item?: CommandAction) => {
    if (!item) return;
    setCommandOpen(false);
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-sm flex items-start justify-center pt-[12vh] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setCommandOpen(false);
      }}
    >
      <div
        ref={containerRef}
        className="bento-card w-full max-w-xl overflow-hidden shadow-2xl border-[var(--color-rule-2)] toast-enter"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-blue-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                runItem(filtered[activeIndex]);
              }
            }}
            placeholder="Jump to workspace, search tasks, or type to quick-create..."
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-500 focus:outline-none"
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-muted">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-xs text-muted">No matching commands</div>
          ) : (
            filtered.map((item, idx) => {
              const Icon = item.icon;
              const active = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => runItem(item)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left text-xs sm:text-sm transition-colors ${
                    active ? 'bg-[#22C55E]/15 text-white border border-[#22C55E]/40' : 'text-zinc-300 border border-transparent hover:bg-white/[0.04]'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#22C55E]' : 'text-zinc-400'}`} />
                  <span className="flex-1 truncate">{item.label}</span>
                  <span className="text-[10px] font-mono text-muted shrink-0">{item.group}</span>
                  {item.hint && (
                    <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.07] text-slate-300 shrink-0">
                      {item.hint}
                    </kbd>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
