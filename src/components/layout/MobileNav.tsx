import React, { useState } from 'react';
import {
  CalendarRange,
  CheckSquare,
  Compass,
  GitFork,
  MoreHorizontal,
  Plus,
  Search,
  Sparkles,
  Sun,
  User,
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

  const isMoreActive = state.activeView === 'maps' || state.activeView === 'me';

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
              className="min-h-[44px] px-3.5 py-2 rounded-[4px] bg-card/95 border border-[var(--color-rule-2)] text-xs font-medium text-white shadow-xl flex items-center gap-2 backdrop-blur-xl"
            >
              <Search className="w-4 h-4 text-slate-300" />
              <span>Command Palette</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setQuickTaskOpen(true);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-[4px] bg-card/95 border border-accent/40 text-xs font-medium text-white shadow-xl flex items-center gap-2 backdrop-blur-xl"
            >
              <CheckSquare className="w-4 h-4 text-blue-400" />
              <span>Quick Task</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setFabOpen(false);
                setCopilotOpen(true);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-[4px] bg-accent border border-[var(--color-focus)] text-xs font-semibold text-[var(--color-accent-ink)] shadow-xl flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-[var(--color-accent-ink)]" />
              <span>AI Co-Pilot</span>
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={() => setFabOpen((v) => !v)}
          aria-label={fabOpen ? 'Close quick actions' : 'Open quick actions'}
          className={cn(
            'w-12 h-12 rounded-[6px] flex items-center justify-center shadow-2xl border transition-transform',
            fabOpen
              ? 'bg-card border-[var(--color-rule-2)] text-white rotate-45'
              : 'bg-accent border-[var(--color-focus)] text-[var(--color-accent-ink)]'
          )}
        >
          <Plus className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom Navigation Bar (5 crisp slots: Today, Tasks, Week, 2027, More) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-xl bg-canvas/94 border-t border-[var(--color-rule)] px-2 pt-1.5 pb-safe"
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
                  active ? 'text-blue-400 bg-blue-500/12' : 'text-muted hover:text-white'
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
              isMoreActive ? 'text-blue-400 bg-blue-500/12' : 'text-muted hover:text-white'
            )}
          >
            <MoreHorizontal className="w-4 h-4" />
            <span className="text-[10px] font-medium leading-none">More</span>
          </button>
        </div>
      </nav>

      {/* "More" Bottom Sheet (Maps, Me & Analytics, AI Co-Pilot, Command Palette) */}
      {moreOpen && (
        <div
          className="md:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end"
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
                className="min-w-[44px] min-h-[44px] flex items-center justify-center text-muted hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'SET_VIEW', view: 'maps' });
                  setMoreOpen(false);
                }}
                className={cn(
                  'min-h-[56px] p-3.5 rounded-xl border text-left flex items-center gap-3',
                  state.activeView === 'maps'
                    ? 'bg-accent/20 border-accent/45 text-white'
                    : 'bg-canvas border-[var(--color-rule)] text-slate-200'
                )}
              >
                <GitFork className="w-5 h-5 text-blue-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">Mind Maps</div>
                  <div className="text-[10px] text-muted">Infinite canvas</div>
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
                    ? 'bg-accent/20 border-accent/45 text-white'
                    : 'bg-canvas border-[var(--color-rule)] text-slate-200'
                )}
              >
                <User className="w-5 h-5 text-emerald-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">Me &amp; Analytics</div>
                  <div className="text-[10px] text-muted">Sync &amp; metrics</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setCopilotOpen(true);
                }}
                className="min-h-[56px] p-3.5 rounded-xl border bg-cyan-500/10 border-cyan-500/30 text-left flex items-center gap-3 text-cyan-200"
              >
                <Sparkles className="w-5 h-5 text-cyan-300 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">AI Co-Pilot</div>
                  <div className="text-[10px] text-cyan-300/75">Sort &amp; coach</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setCommandOpen(true);
                }}
                className="min-h-[56px] p-3.5 rounded-[4px] border bg-canvas border-[var(--color-rule)] text-left flex items-center gap-3 text-slate-200"
              >
                <Search className="w-5 h-5 text-amber-400 shrink-0" />
                <div>
                  <div className="text-xs font-semibold">Quick Search</div>
                  <div className="text-[10px] text-muted">Jump &amp; create</div>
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
            className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3.5 py-2.5 text-white focus:outline-none focus:border-[var(--color-focus)]"
          />
          <button
            type="submit"
            className="w-full min-h-[44px] py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold"
          >
            Add Task
          </button>
        </form>
      </Modal>
    </>
  );
};
