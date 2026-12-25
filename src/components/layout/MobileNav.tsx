import React, { useState } from 'react';
import {
  BarChart3,
  CalendarRange,
  CheckSquare,
  Compass,
  GitFork,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import type { WorkspaceView } from '../../types/lifeos';
import { useLifeOS } from '../../store/LifeOSContext';
import { useAndroidBackButton } from '../../hooks/useAndroidBackButton';
import { cn, createId } from '../../lib/utils';
import { Modal } from '../ui/Modal';

const PRIMARY_MOBILE_TABS: Array<{
  id: WorkspaceView;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'today', label: 'Today', icon: Sun },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'week', label: 'Week', icon: CalendarRange },
  { id: 'year2027', label: '2027', icon: Compass },
];

export const MobileNav: React.FC = () => {
  const { state, dispatch, setCopilotOpen, setCommandOpen, showToast } = useLifeOS();
  const [moreOpen, setMoreOpen] = useState(false);
  const [fabOpen, setFabOpen] = useState(false);
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');

  useAndroidBackButton(moreOpen, () => setMoreOpen(false));

  const isMoreActive =
    state.activeView === 'maps' ||
    state.activeView === 'me' ||
    state.activeView === 'focus' ||
    state.activeView === 'analytics';

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    dispatch({
      type: 'ADD_TASK',
      task: {
        id: createId('t'),
        text: quickTitle.trim(),
        done: false,
        status: 'todo',
        priority: 'medium',
        quadrant: 'q2_schedule',
        drip: 'invest',
        category: 'personal',
        tags: [],
        subtasks: [],
        createdAt: new Date().toISOString(),
      },
    });
    showToast(`Added "${quickTitle.trim()}"`, 'success');
    setQuickTitle('');
    setQuickTaskOpen(false);
  };

  return (
    <>
      {/* Thumb-reachable Mobile Quick Actions FAB */}
      <div className="md:hidden fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex flex-col items-end gap-2">
        {fabOpen && (
          <div className="flex flex-col items-end gap-2 toast-enter">
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setCommandOpen(true);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0E1110]/95 border border-white/[0.15] text-xs font-medium text-white shadow-xl flex items-center gap-2 backdrop-blur-md"
            >
              <Search className="w-4 h-4 text-zinc-300" />
              <span>Command Palette</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setQuickTaskOpen(true);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#0E1110]/95 border border-white/[0.15] text-xs font-medium text-white shadow-xl flex items-center gap-2 backdrop-blur-md"
            >
              <CheckSquare className="w-4 h-4 text-[#22C55E]" />
              <span>Quick Task</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setCopilotOpen(true);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl bg-[#22C55E] text-xs font-semibold text-[#05120A] shadow-xl flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-[#05120A]" />
              <span>AI Co-Pilot</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setFabOpen((v) => !v)}
          aria-label={fabOpen ? 'Close quick actions' : 'Open quick actions'}
          className={cn(
            'w-12 h-12 rounded-full flex items-center justify-center shadow-2xl border transition-transform',
            fabOpen
              ? 'bg-[#0E1110] border-white/20 text-white rotate-45'
              : 'bg-[#22C55E] border-white/20 text-[#05120A]'
          )}
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom Navigation Bar */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-md bg-[#090B0A]/95 border-t border-white/[0.08] px-2 pt-1.5 pb-safe"
        aria-label="Mobile workspace navigation"
      >
        <div className="grid grid-cols-5 gap-1">
          {PRIMARY_MOBILE_TABS.map((item) => {
            const Icon = item.icon;
            const active = state.activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  dispatch({ type: 'SET_VIEW', view: item.id });
                }}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-colors',
                  active ? 'text-[#22C55E] bg-[#22C55E]/12' : 'text-zinc-400 hover:text-white'
                )}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-medium leading-none">{item.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            className={cn(
              'min-h-[44px] min-w-[44px] flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-colors',
              isMoreActive ? 'text-[#22C55E] bg-[#22C55E]/12' : 'text-zinc-400 hover:text-white'
            )}
          >
            <MoreHorizontal className="w-4 h-4" />
            <span className="text-[10px] font-medium leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* "More" Bottom Sheet */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end"
          role="dialog"
          aria-modal="true"
          aria-label="More workspaces"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div className="bento-card w-full rounded-b-none rounded-t-2xl p-5 pb-safe space-y-3 toast-enter border-white/[0.12]">
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-1" />
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Workspaces &amp; Tools</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'SET_VIEW', view: 'focus' });
                  setMoreOpen(false);
                }}
                className={cn(
                  'min-h-[56px] p-3.5 rounded-xl border text-left flex items-center gap-3',
                  state.activeView === 'focus'
                    ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-white'
                    : 'bg-[#0A0C0B] border-white/[0.08] text-zinc-200'
                )}
              >
                <Timer className="w-5 h-5 text-[#22C55E] shrink-0" />
                <div>
                  <div className="text-xs font-semibold">Focus Room</div>
                  <div className="text-[10px] text-zinc-500">Deep work timer</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'SET_VIEW', view: 'analytics' });
                  setMoreOpen(false);
                }}
                className={cn(
                  'min-h-[56px] p-3.5 rounded-xl border text-left flex items-center gap-3',
                  state.activeView === 'analytics'
                    ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-white'
                    : 'bg-[#0A0C0B] border-white/[0.08] text-zinc-200'
                )}
              >
                <BarChart3 className="w-5 h-5 text-blue-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">Analytics</div>
                  <div className="text-[10px] text-zinc-500">Weekly review</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'SET_VIEW', view: 'maps' });
                  setMoreOpen(false);
                }}
                className={cn(
                  'min-h-[56px] p-3.5 rounded-xl border text-left flex items-center gap-3',
                  state.activeView === 'maps'
                    ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-white'
                    : 'bg-[#0A0C0B] border-white/[0.08] text-zinc-200'
                )}
              >
                <GitFork className="w-5 h-5 text-purple-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">Mind Maps</div>
                  <div className="text-[10px] text-zinc-500">Infinite canvas</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'SET_VIEW', view: 'me' });
                  setMoreOpen(false);
                }}
                className={cn(
                  'min-h-[56px] p-3.5 rounded-xl border text-left flex items-center gap-3',
                  state.activeView === 'me'
                    ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-white'
                    : 'bg-[#0A0C0B] border-white/[0.08] text-zinc-200'
                )}
              >
                <Settings className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">System / Me</div>
                  <div className="text-[10px] text-zinc-500">Account &amp; targets</div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Quick Task Bottom Sheet */}
      <Modal
        open={quickTaskOpen}
        onClose={() => setQuickTaskOpen(false)}
        title="Quick Task Capture"
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleQuickAdd} className="space-y-3">
          <input
            type="text"
            required
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
            placeholder="What needs to get done?"
            className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-[#22C55E]/50"
          />
          <button type="submit" className="obsidian-btn-primary w-full min-h-[44px] py-2.5 text-sm">
            Add Task
          </button>
        </form>
      </Modal>
    </>
  );
};
