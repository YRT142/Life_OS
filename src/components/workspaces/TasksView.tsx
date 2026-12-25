import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  Columns3,
  Grid2x2,
  List,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  CATEGORY_STYLES,
  type EisenhowerQuadrant,
  type Subtask,
  type TaskCategory,
  type TaskItem,
  type TaskPriority,
  type TaskStatus,
  type TaskViewMode,
} from '../../types/lifeos';
import { useLifeOS } from '../../store/LifeOSContext';
import { Modal } from '../ui/Modal';
import { cn, createId, getDaysDiffFromToday } from '../../lib/utils';

const STATUS_COLS: Array<{ id: TaskStatus; label: string; dot: string }> = [
  { id: 'backlog', label: 'Backlog', dot: 'bg-slate-400' },
  { id: 'todo', label: 'To Do', dot: 'bg-blue-400' },
  { id: 'in_progress', label: 'In Progress', dot: 'bg-amber-400' },
  { id: 'done', label: 'Done', dot: 'bg-emerald-400' },
];

const QUADRANTS: Array<{
  id: EisenhowerQuadrant;
  title: string;
  subtitle: string;
  border: string;
  badge: string;
}> = [
  {
    id: 'q1_do',
    title: 'Do First',
    subtitle: 'Urgent & Important',
    border: 'border-rose-500/35 bg-rose-500/[0.04]',
    badge: 'text-rose-300',
  },
  {
    id: 'q2_schedule',
    title: 'Schedule',
    subtitle: 'Important, Not Urgent',
    border: 'border-blue-500/35 bg-blue-500/[0.04]',
    badge: 'text-blue-300',
  },
  {
    id: 'q3_delegate',
    title: 'Delegate / Batch',
    subtitle: 'Urgent, Low Leverage',
    border: 'border-amber-500/35 bg-amber-500/[0.04]',
    badge: 'text-amber-300',
  },
  {
    id: 'q4_eliminate',
    title: 'Later / Drop',
    subtitle: 'Neither Urgent nor Important',
    border: 'border-white/[0.1] bg-white/[0.02]',
    badge: 'text-muted',
  },
];

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  low: 'bg-white/[0.06] text-slate-300',
  medium: 'bg-blue-500/15 text-blue-300',
  high: 'bg-amber-500/15 text-amber-300',
  urgent: 'bg-rose-500/20 text-rose-300',
};

const VIEW_TABS: Array<{ id: TaskViewMode; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'list', label: 'List', icon: List },
  { id: 'kanban', label: 'Kanban', icon: Columns3 },
  { id: 'matrix', label: 'Matrix', icon: Grid2x2 },
  { id: 'timeline', label: 'Timeline', icon: CalendarClock },
  { id: 'focus', label: 'Focus', icon: Sparkles },
];

export const TasksView: React.FC = () => {
  const { state, dispatch, showToast, launchFocusForTask } = useLifeOS();

  const [mode, setMode] = useState<TaskViewMode>('list');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<TaskCategory | 'all'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [quickText, setQuickText] = useState('');

  // Form state for task modal
  const [fText, setFText] = useState('');
  const [fNotes, setFNotes] = useState('');
  const [fStatus, setFStatus] = useState<TaskStatus>('todo');
  const [fPriority, setFPriority] = useState<TaskPriority>('medium');
  const [fQuadrant, setFQuadrant] = useState<EisenhowerQuadrant>('q2_schedule');
  const [fCategory, setFCategory] = useState<TaskCategory>('deep');
  const [fDueDate, setFDueDate] = useState('');
  const [fEstimate, setFEstimate] = useState('30');
  const [fTags, setFTags] = useState('');
  const [fSubtasks, setFSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.tasks.filter((t) => {
      if (catFilter !== 'all' && t.category !== catFilter) return false;
      if (!q) return true;
      return (
        t.text.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [state.tasks, search, catFilter]);

  const openCreate = () => {
    setEditing(null);
    setFText('');
    setFNotes('');
    setFStatus('todo');
    setFPriority('medium');
    setFQuadrant('q2_schedule');
    setFCategory('deep');
    setFDueDate('');
    setFEstimate('30');
    setFTags('');
    setFSubtasks([]);
    setNewSubtask('');
    setModalOpen(true);
  };

  const openEdit = (t: TaskItem) => {
    setEditing(t);
    setFText(t.text);
    setFNotes(t.notes ?? '');
    setFStatus(t.status);
    setFPriority(t.priority);
    setFQuadrant(t.quadrant);
    setFCategory(t.category);
    setFDueDate(t.dueDate ?? '');
    setFEstimate(t.estimateMin ? String(t.estimateMin) : '');
    setFTags(t.tags.join(', '));
    setFSubtasks(t.subtasks);
    setNewSubtask('');
    setModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fText.trim()) return;
    const tags = fTags
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const est = parseInt(fEstimate, 10);

    if (editing) {
      dispatch({
        type: 'UPDATE_TASK',
        id: editing.id,
        patch: {
          text: fText.trim(),
          notes: fNotes.trim() || undefined,
          status: fStatus,
          priority: fPriority,
          quadrant: fQuadrant,
          category: fCategory,
          dueDate: fDueDate || undefined,
          estimateMin: Number.isFinite(est) && est > 0 ? est : undefined,
          tags,
          subtasks: fSubtasks,
        },
      });
      showToast('Task updated', 'success');
    } else {
      dispatch({
        type: 'ADD_TASK',
        task: {
          id: createId('t'),
          text: fText.trim(),
          notes: fNotes.trim() || undefined,
          done: fStatus === 'done',
          status: fStatus,
          priority: fPriority,
          quadrant: fQuadrant,
          category: fCategory,
          dueDate: fDueDate || undefined,
          estimateMin: Number.isFinite(est) && est > 0 ? est : undefined,
          tags,
          subtasks: fSubtasks,
          createdAt: new Date().toISOString(),
        },
      });
      showToast('Task created', 'success');
    }
    setModalOpen(false);
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickText.trim()) return;
    dispatch({
      type: 'ADD_TASK',
      task: {
        id: createId('t'),
        text: quickText.trim(),
        done: false,
        status: 'todo',
        priority: 'medium',
        quadrant: 'q2_schedule',
        category: catFilter === 'all' ? 'deep' : catFilter,
        tags: [],
        subtasks: [],
        createdAt: new Date().toISOString(),
      },
    });
    setQuickText('');
  };

  const toggleSubtaskInline = (task: TaskItem, subId: string) => {
    dispatch({
      type: 'UPDATE_TASK',
      id: task.id,
      patch: {
        subtasks: task.subtasks.map((st) => (st.id === subId ? { ...st, done: !st.done } : st)),
      },
    });
  };

  const timelineGroups = useMemo(() => {
    const groups: Record<string, TaskItem[]> = {
      Overdue: [],
      Today: [],
      'This Week': [],
      Later: [],
      'No Date': [],
    };
    for (const t of filtered) {
      if (t.done) continue;
      const diff = getDaysDiffFromToday(t.dueDate);
      if (diff === null) groups['No Date'].push(t);
      else if (diff < 0) groups.Overdue.push(t);
      else if (diff === 0) groups.Today.push(t);
      else if (diff <= 7) groups['This Week'].push(t);
      else groups.Later.push(t);
    }
    return groups;
  }, [filtered]);

  const focusQueue = useMemo(() => {
    const order: Record<TaskPriority, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
    return filtered
      .filter((t) => !t.done)
      .sort((a, b) => order[a.priority] - order[b.priority]);
  }, [filtered]);

  const renderTaskCard = (task: TaskItem, draggable = false) => {
    const doneSubs = task.subtasks.filter((s) => s.done).length;
    return (
      <div
        key={task.id}
        draggable={draggable}
        onDragStart={() => draggable && setDragTaskId(task.id)}
        onDragEnd={() => setDragTaskId(null)}
        className={cn(
          'p-3 rounded-xl bg-[#090C12]/80 border border-white/[0.08] hover:border-blue-500/40 transition-all',
          draggable && 'cursor-grab active:cursor-grabbing',
          task.done && 'opacity-65'
        )}
      >
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            onClick={() => dispatch({ type: 'TOGGLE_TASK', id: task.id })}
            aria-label={`Toggle ${task.text}`}
            className={cn(
              'mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0',
              task.done
                ? 'bg-emerald-500 border-emerald-500 text-black'
                : 'border-white/25 hover:border-blue-400'
            )}
          >
            {task.done && <Check className="w-3 h-3 stroke-[3]" />}
          </button>
          <div className="flex-1 min-w-0">
            <div className={cn('text-xs sm:text-sm font-medium', task.done ? 'task-done' : 'text-white')}>
              {task.text}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              <span className={cn('px-1.5 py-0.5 rounded text-[10px] font-mono', PRIORITY_STYLES[task.priority])}>
                {task.priority}
              </span>
              <span className={cn('px-1.5 py-0.5 rounded border text-[10px] font-mono', CATEGORY_STYLES[task.category])}>
                {CATEGORY_LABELS[task.category]}
              </span>
              {task.dueDate && (
                <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[10px] font-mono text-muted">
                  {task.dueDate}
                </span>
              )}
              {task.estimateMin && (
                <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[10px] font-mono text-cyan-300">
                  {task.estimateMin}m
                </span>
              )}
              {task.subtasks.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[10px] font-mono text-slate-300">
                  {doneSubs}/{task.subtasks.length} sub
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => launchFocusForTask(task.text)}
              aria-label={`Focus on ${task.text}`}
              className="p-1 rounded-lg hover:bg-blue-500/20 text-blue-400"
            >
              <Play className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => openEdit(task)}
              aria-label={`Edit ${task.text}`}
              className="p-1 rounded-lg hover:bg-white/[0.08] text-muted hover:text-white"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <section className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">Task Builder</h1>
          <p className="text-xs text-muted">
            5 synchronized views · Subtasks, drag-and-drop Kanban &amp; Eisenhower Matrix
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-card p-1 rounded-[4px] border border-[var(--color-rule)] overflow-x-auto no-scrollbar">
            {VIEW_TABS.map((t) => {
              const Icon = t.icon;
              const active = mode === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMode(t.id)}
                  className={cn(
                    'px-2.5 sm:px-3 py-1.5 rounded-[2px] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors',
                    active ? 'bg-accent text-[var(--color-accent-ink)] font-semibold' : 'text-muted hover:text-white'
                  )}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="midnight-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {/* Filter & Quick Add Bar */}
      <div className="bento-card p-3 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks or tags..."
            className="w-full bg-canvas border border-[var(--color-rule)] rounded-[4px] pl-8 pr-3 py-1.5 text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[var(--color-focus)]"
          />
        </div>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as TaskCategory | 'all')}
          aria-label="Filter by category"
          className="bg-canvas border border-[var(--color-rule)] rounded-[4px] px-3 py-1.5 text-base sm:text-xs text-white focus:outline-none focus:border-[var(--color-focus)]"
        >
          <option value="all">All Categories</option>
          <option value="deep">Deep Work</option>
          <option value="health">Health</option>
          <option value="personal">Personal</option>
          <option value="admin">Admin</option>
        </select>

        <form onSubmit={handleQuickAdd} className="flex gap-2 sm:w-72">
          <input
            type="text"
            value={quickText}
            onChange={(e) => setQuickText(e.target.value)}
            placeholder="Quick add task..."
            className="flex-1 bg-canvas border border-[var(--color-rule)] rounded-[4px] px-3 py-1.5 text-base sm:text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[var(--color-focus)]"
          />
          <button
            type="submit"
            className="midnight-btn-secondary px-3 py-1.5 text-xs text-white"
          >
            Add
          </button>
        </form>
      </div>

      {/* VIEW 1: LIST */}
      {mode === 'list' && (
        <div className="bento-card p-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-xs text-muted">
              No tasks match. Create your first task above!
            </div>
          ) : (
            filtered.map((task) => (
              <div
                key={task.id}
                className="p-3 rounded-xl bg-[#090C12]/60 border border-white/[0.06] hover:border-white/[0.12] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'TOGGLE_TASK', id: task.id })}
                    className={cn(
                      'w-4 h-4 rounded border flex items-center justify-center shrink-0',
                      task.done
                        ? 'bg-blue-500 border-blue-500 text-white'
                        : 'border-white/25 hover:border-blue-400'
                    )}
                  >
                    {task.done && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className={cn('text-sm font-medium', task.done ? 'task-done' : 'text-white')}>
                      {task.text}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className={cn('px-1.5 py-0.5 rounded text-[10px] font-mono', PRIORITY_STYLES[task.priority])}>
                        {task.priority}
                      </span>
                      <span className={cn('px-1.5 py-0.5 rounded border text-[10px] font-mono', CATEGORY_STYLES[task.category])}>
                        {CATEGORY_LABELS[task.category]}
                      </span>
                      {task.dueDate && (
                        <span className="text-[10px] font-mono text-muted">{task.dueDate}</span>
                      )}
                      {task.tags.map((tag) => (
                        <span key={tag} className="text-[10px] font-mono text-blue-300/80">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {!task.done && (
                      <button
                        type="button"
                        onClick={() => {
                          dispatch({ type: 'SCHEDULE_TASK_TODAY', id: task.id });
                          showToast('Moved to Today\'s Plan', 'success');
                        }}
                        className="hidden sm:inline px-2 py-1 rounded-lg bg-blue-500/15 hover:bg-blue-500/30 text-blue-300 text-[10px] font-mono"
                      >
                        Today →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => launchFocusForTask(task.text)}
                      className="p-1.5 rounded-lg hover:bg-blue-500/20 text-blue-400"
                      aria-label={`Focus on ${task.text}`}
                    >
                      <Play className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(task)}
                      className="p-1.5 rounded-lg hover:bg-white/[0.08] text-muted hover:text-white"
                      aria-label={`Edit ${task.text}`}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'DELETE_TASK', id: task.id })}
                      className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                      aria-label={`Delete ${task.text}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Inline Subtasks */}
                {task.subtasks.length > 0 && (
                  <div className="mt-2.5 pl-7 space-y-1">
                    {task.subtasks.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => toggleSubtaskInline(task, st.id)}
                        className="flex items-center gap-2 text-xs text-left hover:text-white transition-colors"
                      >
                        <span
                          className={cn(
                            'w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0',
                            st.done ? 'bg-emerald-500 border-emerald-500 text-black' : 'border-white/25'
                          )}
                        >
                          {st.done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </span>
                        <span className={st.done ? 'task-done' : 'text-slate-300'}>{st.text}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* VIEW 2: KANBAN */}
      {mode === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {STATUS_COLS.map((col) => {
            const colTasks = filtered.filter((t) => t.status === col.id);
            return (
              <div
                key={col.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragTaskId) {
                    dispatch({ type: 'MOVE_TASK_STATUS', id: dragTaskId, status: col.id });
                    setDragTaskId(null);
                  }
                }}
                className="bento-card p-3.5 flex flex-col min-h-[340px]"
              >
                <div className="flex items-center justify-between mb-3 px-1">
                  <div className="flex items-center gap-2">
                    <span className={cn('w-2 h-2 rounded-full', col.dot)} />
                    <span className="text-xs font-semibold uppercase tracking-wider text-white">
                      {col.label}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-muted">{colTasks.length}</span>
                </div>
                <div className="space-y-2 flex-1">
                  {colTasks.map((task) => (
                    <div key={task.id} className="space-y-1">
                      {renderTaskCard(task, true)}
                      {/* Touch-friendly status mover for mobile */}
                      <div className="md:hidden flex justify-end gap-1">
                        <select
                          value={task.status}
                          aria-label={`Move ${task.text}`}
                          onChange={(e) =>
                            dispatch({
                              type: 'MOVE_TASK_STATUS',
                              id: task.id,
                              status: e.target.value as TaskStatus,
                            })
                          }
                          className="bg-[#090C12] border border-white/[0.1] rounded-lg px-2 py-0.5 text-[10px] text-muted"
                        >
                          {STATUS_COLS.map((c) => (
                            <option key={c.id} value={c.id}>
                              → {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                  {colTasks.length === 0 && (
                    <div className="border border-dashed border-white/[0.08] rounded-xl p-6 text-center text-[11px] text-muted">
                      Drop tasks here
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 3: EISENHOWER MATRIX */}
      {mode === 'matrix' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {QUADRANTS.map((q) => {
            const qTasks = filtered.filter((t) => t.quadrant === q.id && !t.done);
            return (
              <div
                key={q.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragTaskId) {
                    dispatch({ type: 'MOVE_TASK_QUADRANT', id: dragTaskId, quadrant: q.id });
                    setDragTaskId(null);
                  }
                }}
                className={cn('bento-card p-4 border min-h-[240px]', q.border)}
              >
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <div className={cn('text-sm font-bold', q.badge)}>{q.title}</div>
                    <div className="text-[11px] text-muted">{q.subtitle}</div>
                  </div>
                  <span className="text-xs font-mono text-muted">{qTasks.length}</span>
                </div>
                <div className="space-y-2">
                  {qTasks.map((t) => (
                    <div key={t.id} className="space-y-1">
                      {renderTaskCard(t, true)}
                      <div className="md:hidden flex justify-end">
                        <select
                          value={t.quadrant}
                          aria-label={`Move ${t.text} to quadrant`}
                          onChange={(e) =>
                            dispatch({
                              type: 'MOVE_TASK_QUADRANT',
                              id: t.id,
                              quadrant: e.target.value as EisenhowerQuadrant,
                            })
                          }
                          className="bg-[#090C12] border border-white/[0.1] rounded-lg px-2 py-0.5 text-[10px] text-muted"
                        >
                          {QUADRANTS.map((opt) => (
                            <option key={opt.id} value={opt.id}>
                              → {opt.title}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ))}
                  {qTasks.length === 0 && (
                    <div className="text-xs text-muted italic py-8 text-center">
                      Drag tasks into this quadrant
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW 4: TIMELINE */}
      {mode === 'timeline' && (
        <div className="space-y-4">
          {Object.entries(timelineGroups).map(([bucket, items]) => (
            <div key={bucket} className="bento-card p-4">
              <div className="flex items-center justify-between mb-3">
                <h2
                  className={cn(
                    'text-xs font-semibold uppercase tracking-wider',
                    bucket === 'Overdue' ? 'text-rose-400' : bucket === 'Today' ? 'text-blue-400' : 'text-white'
                  )}
                >
                  {bucket}
                </h2>
                <span className="text-[11px] font-mono text-muted">{items.length}</span>
              </div>
              {items.length === 0 ? (
                <div className="text-xs text-muted italic">Nothing in {bucket.toLowerCase()}.</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {items.map((t) => renderTaskCard(t, false))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* VIEW 5: FOCUS QUEUE */}
      {mode === 'focus' && (
        <div className="bento-card p-6 max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Priority Focus Queue</h2>
              <p className="text-xs text-muted">Sorted by urgency &amp; priority — start one right now</p>
            </div>
            <span className="text-xs font-mono text-blue-400">{focusQueue.length} open</span>
          </div>
          <div className="space-y-2.5">
            {focusQueue.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted">All open tasks completed!</div>
            ) : (
              focusQueue.map((t, i) => (
                <div
                  key={t.id}
                  className="flex items-center gap-3 p-3.5 rounded-xl bg-[#090C12]/70 border border-white/[0.08]"
                >
                  <span className="text-xs font-mono text-muted w-5">#{i + 1}</span>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'TOGGLE_TASK', id: t.id })}
                    className="w-4 h-4 rounded border border-white/25 hover:border-blue-400 shrink-0"
                    aria-label={`Complete ${t.text}`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-white truncate">{t.text}</div>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono text-muted">
                      <span className="uppercase">{t.priority}</span>
                      {t.estimateMin && <span>· {t.estimateMin}m</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => launchFocusForTask(t.text)}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Play className="w-3 h-3" />
                    Focus
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Task Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Task' : 'New Task'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveTask} className="space-y-3.5">
          <div>
            <label className="block text-xs text-muted mb-1">Task Title</label>
            <input
              type="text"
              required
              value={fText}
              onChange={(e) => setFText(e.target.value)}
              placeholder="e.g. Ship v2.0 onboarding flow"
              className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3 py-2 text-base sm:text-sm text-white focus:outline-none focus:border-[var(--color-focus)]"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] text-muted mb-1">Status</label>
              <select
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value as TaskStatus)}
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="backlog">Backlog</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-muted mb-1">Priority</label>
              <select
                value={fPriority}
                onChange={(e) => setFPriority(e.target.value as TaskPriority)}
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-muted mb-1">Category</label>
              <select
                value={fCategory}
                onChange={(e) => setFCategory(e.target.value as TaskCategory)}
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="deep">Deep Work</option>
                <option value="health">Health</option>
                <option value="personal">Personal</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-muted mb-1">Est. (min)</label>
              <input
                type="number"
                min={5}
                max={480}
                value={fEstimate}
                onChange={(e) => setFEstimate(e.target.value)}
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-2 py-2 text-base sm:text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] text-muted mb-1">Eisenhower Quadrant</label>
              <select
                value={fQuadrant}
                onChange={(e) => setFQuadrant(e.target.value as EisenhowerQuadrant)}
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-2.5 py-2 text-base sm:text-xs text-white"
              >
                {QUADRANTS.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.title} — {q.subtitle}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-muted mb-1">Due Date</label>
              <input
                type="date"
                value={fDueDate}
                onChange={(e) => setFDueDate(e.target.value)}
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-2.5 py-2 text-base sm:text-xs font-mono text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-muted mb-1">Tags (comma-separated)</label>
            <input
              type="text"
              value={fTags}
              onChange={(e) => setFTags(e.target.value)}
              placeholder="launch, q1, health"
              className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3 py-2 text-base sm:text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] text-muted mb-1">Notes</label>
            <textarea
              rows={2}
              value={fNotes}
              onChange={(e) => setFNotes(e.target.value)}
              placeholder="Optional context or links..."
              className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3 py-2 text-base sm:text-xs text-white resize-none"
            />
          </div>

          {/* Subtasks editor */}
          <div>
            <label className="block text-[11px] text-muted mb-1">Subtasks</label>
            <div className="space-y-1.5 mb-2">
              {fSubtasks.map((st) => (
                <div key={st.id} className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={st.done}
                    onChange={() =>
                      setFSubtasks((prev) =>
                        prev.map((x) => (x.id === st.id ? { ...x, done: !x.done } : x))
                      )
                    }
                  />
                  <span className={cn('flex-1', st.done && 'task-done')}>{st.text}</span>
                  <button
                    type="button"
                    onClick={() => setFSubtasks((prev) => prev.filter((x) => x.id !== st.id))}
                    className="text-rose-400 text-[11px]"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newSubtask.trim()) {
                    e.preventDefault();
                    setFSubtasks((prev) => [
                      ...prev,
                      { id: createId('st'), text: newSubtask.trim(), done: false },
                    ]);
                    setNewSubtask('');
                  }
                }}
                placeholder="Add subtask..."
                className="flex-1 bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3 py-1.5 text-base sm:text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSubtask.trim()) return;
                  setFSubtasks((prev) => [
                    ...prev,
                    { id: createId('st'), text: newSubtask.trim(), done: false },
                  ]);
                  setNewSubtask('');
                }}
                className="px-3 py-1.5 rounded-xl bg-white/[0.07] text-xs text-white"
              >
                Add
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {editing ? (
              <button
                type="button"
                onClick={() => {
                  dispatch({ type: 'DELETE_TASK', id: editing.id });
                  setModalOpen(false);
                  showToast('Task deleted', 'info');
                }}
                className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-semibold"
              >
                Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-3.5 py-2 rounded-xl bg-white/[0.06] text-xs text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
              >
                Save Task
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </section>
  );
};
