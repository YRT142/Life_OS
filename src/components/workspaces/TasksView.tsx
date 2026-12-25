import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  BatteryCharging,
  CalendarClock,
  Check,
  Columns3,
  Flame,
  Grid2x2,
  GripVertical,
  Layers,
  List,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import {
  CATEGORY_LABELS,
  CATEGORY_STYLES,
  type DripQuadrant,
  type EisenhowerQuadrant,
  type Subtask,
  type TaskCategory,
  type TaskEnergy,
  type TaskItem,
  type TaskLeverage,
  type TaskPriority,
  type TaskRecurrence,
  type TaskStatus,
  type TaskViewMode,
} from '../../types/lifeos';
import { useLifeOS } from '../../store/LifeOSContext';
import { Modal } from '../ui/Modal';
import { TactileCheckbox } from '../ui/TactileCheckbox';
import { soundEffects } from '../../utils/soundEffects';
import { cn, createId, getDaysDiffFromToday } from '../../lib/utils';
import { getLocalDateKey, shiftDateKey } from '../../utils/dailyRollover';
import { computeGoalProgress, computeProjectProgress } from '../../utils/progressionEngine';

const STATUS_COLS: Array<{ id: TaskStatus; label: string; dot: string }> = [
  { id: 'backlog', label: 'Backlog', dot: 'bg-zinc-400' },
  { id: 'todo', label: 'To Do', dot: 'bg-blue-400' },
  { id: 'in_progress', label: 'In Progress', dot: 'bg-amber-400' },
  { id: 'done', label: 'Done', dot: 'bg-[#22C55E]' },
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
    border: 'border-rose-500/35 bg-rose-500/[0.03]',
    badge: 'text-rose-300',
  },
  {
    id: 'q2_schedule',
    title: 'Schedule',
    subtitle: 'Important, Not Urgent',
    border: 'border-[#22C55E]/35 bg-[#22C55E]/[0.03]',
    badge: 'text-[#22C55E]',
  },
  {
    id: 'q3_delegate',
    title: 'Delegate / Batch',
    subtitle: 'Urgent, Low Leverage',
    border: 'border-amber-500/35 bg-amber-500/[0.03]',
    badge: 'text-amber-300',
  },
  {
    id: 'q4_eliminate',
    title: 'Later / Drop',
    subtitle: 'Neither Urgent nor Important',
    border: 'border-white/[0.08] bg-white/[0.015]',
    badge: 'text-zinc-400',
  },
];

const DRIP_QUADRANTS: Array<{
  id: DripQuadrant;
  title: string;
  subtitle: string;
  border: string;
  badge: string;
}> = [
  {
    id: 'produce',
    title: 'Produce (Zone of Genius)',
    subtitle: 'High Leverage · Charging Energy',
    border: 'border-[#22C55E]/40 bg-[#22C55E]/[0.04]',
    badge: 'text-[#22C55E]',
  },
  {
    id: 'invest',
    title: 'Invest (Strategic Growth)',
    subtitle: 'Long-Term Systems & Compounding',
    border: 'border-blue-500/35 bg-blue-500/[0.04]',
    badge: 'text-blue-300',
  },
  {
    id: 'replace',
    title: 'Replace (Automate / Template)',
    subtitle: 'Repeatable Admin · Draining',
    border: 'border-purple-500/35 bg-purple-500/[0.04]',
    badge: 'text-purple-300',
  },
  {
    id: 'delegate',
    title: 'Delegate (Hand Off or Drop)',
    subtitle: 'Low Leverage · Energy Drain',
    border: 'border-amber-500/35 bg-amber-500/[0.04]',
    badge: 'text-amber-300',
  },
];

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  low: 'bg-white/[0.06] text-zinc-300',
  medium: 'bg-blue-500/15 text-blue-300',
  high: 'bg-amber-500/15 text-amber-300',
  urgent: 'bg-rose-500/20 text-rose-300',
};

const VIEW_TABS: Array<{ id: TaskViewMode; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'list', label: 'List', icon: List },
  { id: 'kanban', label: 'Kanban', icon: Columns3 },
  { id: 'matrix', label: 'Eisenhower', icon: Grid2x2 },
  { id: 'drip', label: 'DRIP Matrix', icon: Layers },
  { id: 'timeline', label: 'Timeline', icon: CalendarClock },
  { id: 'focus', label: 'Queue', icon: Sparkles },
];

const DroppableContainer: React.FC<{
  id: string;
  className?: string;
  children: React.ReactNode;
}> = ({ id, className, children }) => {
  const { isOver, setNodeRef } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        className,
        'transition-colors duration-150',
        isOver && 'border-dashed !border-[#22C55E]/75 bg-[#22C55E]/[0.07]'
      )}
    >
      {children}
    </div>
  );
};

const DraggableTaskWrapper: React.FC<{
  taskId: string;
  children: (handleProps: Record<string, unknown>, isDragging: boolean) => React.ReactNode;
}> = ({ taskId, children }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: taskId });
  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    zIndex: isDragging ? 30 : undefined,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'transition-transform duration-150',
        isDragging && 'scale-[1.03] rotate-[1.2deg] shadow-[0_14px_32px_rgba(34,197,94,0.2)]'
      )}
    >
      {children({ ...attributes, ...listeners }, isDragging)}
    </div>
  );
};

export const TasksView: React.FC = () => {
  const { state, dispatch, showToast, launchFocusForTask } = useLifeOS();
  const prefersReducedMotion = useReducedMotion();

  const [mode, setMode] = useState<TaskViewMode>('list');
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<TaskCategory | 'all'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaskItem | null>(null);
  const [quickText, setQuickText] = useState('');

  // Modal form fields
  const [fText, setFText] = useState('');
  const [fNotes, setFNotes] = useState('');
  const [fProject, setFProject] = useState('');
  const [fStatus, setFStatus] = useState<TaskStatus>('todo');
  const [fPriority, setFPriority] = useState<TaskPriority>('medium');
  const [fQuadrant, setFQuadrant] = useState<EisenhowerQuadrant>('q2_schedule');
  const [fDrip, setFDrip] = useState<DripQuadrant>('invest');
  const [fEnergy, setFEnergy] = useState<TaskEnergy | ''>('');
  const [fLeverage, setFLeverage] = useState<TaskLeverage | ''>('');
  const [fCategory, setFCategory] = useState<TaskCategory>('deep');
  const [fDueDate, setFDueDate] = useState('');
  const [fEstimate, setFEstimate] = useState('30');
  const [fRecurrence, setFRecurrence] = useState<TaskRecurrence>('none');
  const [fGoalId, setFGoalId] = useState('');
  const [fSkillId, setFSkillId] = useState('');
  const [fTags, setFTags] = useState('');
  const [fSubtasks, setFSubtasks] = useState<Subtask[]>([]);
  const [newSubtask, setNewSubtask] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } })
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.tasks.filter((t) => {
      if (catFilter !== 'all' && t.category !== catFilter) return false;
      if (!q) return true;
      return (
        t.text.toLowerCase().includes(q) ||
        (t.project ?? '').toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
      );
    });
  }, [state.tasks, search, catFilter]);

  const activeProjects = useMemo(() => {
    const set = new Set<string>();
    for (const t of state.tasks) {
      if (!t.done && t.project?.trim()) {
        set.add(t.project.trim());
      }
    }
    return Array.from(set).map((name) => computeProjectProgress(name, state));
  }, [state]);

  const notifyTaskToggleFeedback = (task: TaskItem) => {
    if (task.done) return;
    const parts: string[] = [];
    const xp = task.xpValue ?? 20;
    if (task.skillId) {
      const sk = (state.skills ?? []).find((s) => s.id === task.skillId);
      if (sk) parts.push(`+${xp} XP · ${sk.name}`);
    }
    if (task.goalId) {
      const g = (state.year2027.goals ?? []).find((goal) => goal.id === task.goalId);
      if (g) {
        const prevProg = computeGoalProgress(g, state);
        const simulatedTasks = state.tasks.map((x) =>
          x.id === task.id ? { ...x, done: true, status: 'done' as const } : x
        );
        const nextProg = computeGoalProgress(g, { ...state, tasks: simulatedTasks });
        if (nextProg.pct !== prevProg.pct) {
          parts.push(`Goal ${prevProg.pct}% → ${nextProg.pct}%`);
        } else {
          parts.push(`Goal ${nextProg.pct}%`);
        }
      }
    }
    if (parts.length > 0) {
      showToast(parts.join(' · '), 'success');
    }
  };

  const openCreate = () => {
    setEditing(null);
    setFText('');
    setFNotes('');
    setFProject('');
    setFStatus('todo');
    setFPriority('medium');
    setFQuadrant('q2_schedule');
    setFDrip('invest');
    setFEnergy('');
    setFLeverage('');
    setFCategory('deep');
    setFDueDate('');
    setFEstimate('30');
    setFRecurrence('none');
    setFGoalId('');
    setFSkillId('');
    setFTags('');
    setFSubtasks([]);
    setNewSubtask('');
    setModalOpen(true);
  };

  const openEdit = (t: TaskItem) => {
    setEditing(t);
    setFText(t.text);
    setFNotes(t.notes ?? '');
    setFProject(t.project ?? '');
    setFStatus(t.status);
    setFPriority(t.priority);
    setFQuadrant(t.quadrant);
    setFDrip(t.drip ?? 'invest');
    setFEnergy(t.energy ?? '');
    setFLeverage(t.leverage ?? '');
    setFCategory(t.category);
    setFDueDate(t.dueDate ?? '');
    setFEstimate(t.estimateMin ? String(t.estimateMin) : '');
    setFRecurrence(t.recurrence ?? 'none');
    setFGoalId(t.goalId ?? '');
    setFSkillId(t.skillId ?? '');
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
          project: fProject.trim() || undefined,
          status: fStatus,
          priority: fPriority,
          quadrant: fQuadrant,
          drip: fDrip,
          energy: fEnergy || undefined,
          leverage: fLeverage || undefined,
          category: fCategory,
          dueDate: fDueDate || undefined,
          estimateMin: Number.isFinite(est) && est > 0 ? est : undefined,
          recurrence: fRecurrence,
          goalId: fGoalId || undefined,
          skillId: fSkillId || undefined,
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
          project: fProject.trim() || undefined,
          done: fStatus === 'done',
          status: fStatus,
          priority: fPriority,
          quadrant: fQuadrant,
          drip: fDrip,
          energy: fEnergy || undefined,
          leverage: fLeverage || undefined,
          category: fCategory,
          dueDate: fDueDate || undefined,
          estimateMin: Number.isFinite(est) && est > 0 ? est : undefined,
          recurrence: fRecurrence,
          goalId: fGoalId || undefined,
          skillId: fSkillId || undefined,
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
        drip: 'invest',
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

  const toggleEnergyChip = (task: TaskItem) => {
    const next: TaskEnergy | undefined =
      task.energy === 'charging' ? 'draining' : task.energy === 'draining' ? undefined : 'charging';
    dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { energy: next } });
  };

  const toggleLeverageChip = (task: TaskItem) => {
    const next: TaskLeverage | undefined =
      task.leverage === 'high_impact'
        ? 'admin'
        : task.leverage === 'admin'
          ? undefined
          : 'high_impact';
    dispatch({ type: 'UPDATE_TASK', id: task.id, patch: { leverage: next } });
  };

  const handleBoardDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const taskId = String(active.id);
    const targetId = String(over.id);

    if (targetId.startsWith('status:')) {
      const status = targetId.replace('status:', '') as TaskStatus;
      dispatch({ type: 'MOVE_TASK_STATUS', id: taskId, status });
    } else if (targetId.startsWith('quad:')) {
      const quadrant = targetId.replace('quad:', '') as EisenhowerQuadrant;
      dispatch({ type: 'MOVE_TASK_QUADRANT', id: taskId, quadrant });
    } else if (targetId.startsWith('drip:')) {
      const drip = targetId.replace('drip:', '') as DripQuadrant;
      dispatch({ type: 'MOVE_TASK_DRIP', id: taskId, drip });
    }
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

  const renderTaskCard = (
    task: TaskItem,
    handleProps?: Record<string, unknown>,
    isDragging = false
  ) => {
    const doneSubs = task.subtasks.filter((s) => s.done).length;
    const rollovers = task.rolloverCount ?? 0;
    const yesterdayKey = shiftDateKey(getLocalDateKey(), -1);
    const linkedGoal = task.goalId
      ? (state.year2027.goals ?? []).find((g) => g.id === task.goalId)
      : undefined;
    const linkedSkill = task.skillId
      ? (state.skills ?? []).find((s) => s.id === task.skillId)
      : undefined;
    const projectProg = task.project ? computeProjectProgress(task.project, state) : null;

    const cardInner = (
      <div
        className={cn(
          'p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.08] hover:border-white/[0.15] transition-colors relative z-10',
          isDragging && 'border-[#22C55E]/60',
          task.done && 'opacity-70'
        )}
      >
        <div className="flex items-start gap-2">
          {handleProps && (
            <button
              type="button"
              {...handleProps}
              aria-label={`Drag ${task.text}`}
              className="touch-none mt-0.5 p-0.5 text-zinc-500 hover:text-zinc-200 cursor-grab active:cursor-grabbing shrink-0"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </button>
          )}
          <div className="mt-0.5 shrink-0">
            <TactileCheckbox
              checked={task.done}
              ariaLabel={`Toggle ${task.text}`}
              onToggle={() => {
                notifyTaskToggleFeedback(task);
                dispatch({ type: 'TOGGLE_TASK', id: task.id });
              }}
            />
          </div>

          <div className="flex-1 min-w-0">
            <div
              className={cn(
                'text-xs sm:text-sm font-medium transition-colors',
                task.done ? 'task-done' : 'text-white'
              )}
            >
              {task.text}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              <span className={cn('px-1.5 py-0.5 rounded text-[10px] font-mono', PRIORITY_STYLES[task.priority])}>
                {task.priority}
              </span>
              <span className={cn('px-1.5 py-0.5 rounded border text-[10px] font-mono', CATEGORY_STYLES[task.category])}>
                {CATEGORY_LABELS[task.category]}
              </span>
              {task.project && (
                <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-zinc-300">
                  {task.project}
                  {projectProg ? ` · ${projectProg.pct}%` : ''}
                </span>
              )}
              {task.recurrence && task.recurrence !== 'none' && (
                <span className="px-1.5 py-0.5 rounded bg-purple-500/15 border border-purple-500/30 text-[10px] font-mono text-purple-300">
                  {task.recurrence}
                </span>
              )}
              {linkedGoal && (
                <span className="px-1.5 py-0.5 rounded bg-[#22C55E]/10 border border-[#22C55E]/30 text-[10px] font-mono text-[#22C55E] truncate max-w-[140px]">
                  {linkedGoal.title}
                </span>
              )}
              {linkedSkill && (
                <span className="px-1.5 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/30 text-[10px] font-mono text-cyan-300">
                  {linkedSkill.name} +{task.xpValue ?? 20}XP
                </span>
              )}
              {!task.done && task.rolledOverFromDate === yesterdayKey && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-mono text-amber-300">
                  From Yesterday
                </span>
              )}
              {rollovers >= 2 && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-[10px] font-mono text-amber-300">
                  Pushed {rollovers}x
                </span>
              )}
              <button
                type="button"
                onClick={() => toggleEnergyChip(task)}
                title="Cycle Energy: Charging / Draining"
                className={cn(
                  'px-1.5 py-0.5 rounded text-[10px] font-mono border inline-flex items-center gap-1 transition-colors',
                  task.energy === 'charging'
                    ? 'bg-[#22C55E]/15 border-[#22C55E]/35 text-[#22C55E]'
                    : task.energy === 'draining'
                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                      : 'bg-white/[0.03] border-white/[0.08] text-zinc-500 hover:text-zinc-300'
                )}
              >
                {task.energy === 'charging' ? (
                  <BatteryCharging className="w-2.5 h-2.5" />
                ) : (
                  <Flame className="w-2.5 h-2.5" />
                )}
                <span>
                  {task.energy === 'charging'
                    ? 'Charging'
                    : task.energy === 'draining'
                      ? 'Draining'
                      : 'Energy'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => toggleLeverageChip(task)}
                title="Cycle Leverage: High-Impact / Admin"
                className={cn(
                  'px-1.5 py-0.5 rounded text-[10px] font-mono border inline-flex items-center gap-1 transition-colors',
                  task.leverage === 'high_impact'
                    ? 'bg-blue-500/15 border-blue-500/35 text-blue-300'
                    : task.leverage === 'admin'
                      ? 'bg-white/[0.06] border-white/[0.14] text-zinc-300'
                      : 'bg-white/[0.03] border-white/[0.08] text-zinc-500 hover:text-zinc-300'
                )}
              >
                <Zap className="w-2.5 h-2.5" />
                <span>
                  {task.leverage === 'high_impact'
                    ? 'High-Impact'
                    : task.leverage === 'admin'
                      ? 'Admin'
                      : 'Leverage'}
                </span>
              </button>
              {task.estimateMin && (
                <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[10px] font-mono text-zinc-400">
                  {task.estimateMin}m
                </span>
              )}
              {task.subtasks.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-[10px] font-mono text-zinc-300">
                  {doneSubs}/{task.subtasks.length} sub
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => launchFocusForTask(task.text, task.id)}
              aria-label={`Focus on ${task.text}`}
              className="p-1 rounded-lg hover:bg-[#22C55E]/20 text-[#22C55E]"
            >
              <Play className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => openEdit(task)}
              aria-label={`Edit ${task.text}`}
              className="p-1 rounded-lg hover:bg-white/[0.08] text-zinc-400 hover:text-white"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );

    if (handleProps || prefersReducedMotion) {
      return cardInner;
    }

    return (
      <div className="relative overflow-hidden rounded-xl">
        {/* Background swipe action clues */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex items-center justify-between px-4 bg-[#070908] rounded-xl"
        >
          <span className="text-[11px] font-mono text-[#22C55E] inline-flex items-center gap-1">
            <Check className="w-3.5 h-3.5" />
            Complete
          </span>
          <span className="text-[11px] font-mono text-amber-400">Push Tomorrow</span>
        </div>
        <motion.div
          drag="x"
          dragConstraints={{ left: -90, right: 90 }}
          dragElastic={0.28}
          dragSnapToOrigin
          style={{ touchAction: 'pan-y' }}
          onDragEnd={(_, info) => {
            if (info.offset.x > 64) {
              soundEffects.playTaskComplete();
              notifyTaskToggleFeedback(task);
              dispatch({ type: 'TOGGLE_TASK', id: task.id });
            } else if (info.offset.x < -64) {
              soundEffects.playSoftClick();
              dispatch({ type: 'PUSH_TASK_TOMORROW', id: task.id });
              showToast(`Pushed "${task.text}" to tomorrow`, 'warn');
            }
          }}
        >
          {cardInner}
        </motion.div>
      </div>
    );
  };

  return (
    <section className="space-y-4">
      {/* Header & WIP Limit Guardrail */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h1 className="obsidian-display text-xl sm:text-2xl text-white">Task Builder</h1>
            <p className="text-xs text-zinc-400">
              Six connected views with DRIP leverage tagging and rollover detection
            </p>
          </div>

          <div
            className={cn(
              'px-2.5 py-1 rounded-full border text-[11px] font-mono inline-flex items-center gap-1.5',
              activeProjects.length > 3
                ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                : 'bg-[#0E1110] border-white/[0.08] text-zinc-300'
            )}
            title="Keep active projects focused at 3 or fewer for faster shipping"
          >
            {activeProjects.length > 3 && <AlertTriangle className="w-3 h-3" />}
            <span>{activeProjects.length}/3 Active Projects Max</span>
          </div>
          {activeProjects.map((proj) => (
            <span
              key={proj.name}
              className="px-2 py-0.5 rounded-full bg-[#0A0C0B] border border-white/[0.08] text-[10px] font-mono text-zinc-300"
              title={`${proj.completed} of ${proj.total} tasks completed`}
            >
              {proj.name}: <span className="text-[#22C55E]">{proj.pct}%</span>
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#0E1110] p-1 rounded-xl border border-white/[0.08] overflow-x-auto no-scrollbar">
            {VIEW_TABS.map((t) => {
              const Icon = t.icon;
              const active = mode === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    soundEffects.playSoftClick();
                    setMode(t.id);
                  }}
                  className={cn(
                    'relative px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer',
                    active ? 'text-[#05120A] font-semibold' : 'text-zinc-400 hover:text-white'
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId={prefersReducedMotion ? undefined : 'tasks-view-pill'}
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-lg bg-[#22C55E]"
                    />
                  )}
                  <Icon className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={openCreate}
            className="app-btn-primary px-3.5 py-2 text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {/* Filter & Quick Add Bar */}
      <div className="bento-card p-3 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks, projects, or tags..."
            className="w-full bg-[#0A0C0B] border border-white/[0.08] rounded-xl pl-8 pr-3 py-1.5 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
          />
        </div>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as TaskCategory | 'all')}
          aria-label="Filter by category"
          className="bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3 py-1.5 text-base sm:text-xs text-white focus:outline-none focus:border-[#22C55E]/50"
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
            className="flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-xl px-3 py-1.5 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
          />
          <button type="submit" className="app-btn-secondary px-3 py-1.5 text-xs">
            Add
          </button>
        </form>
      </div>

      {/* VIEW 1: LIST */}
      {mode === 'list' && (
        <div className="bento-card p-4 space-y-2">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500">
              No tasks match. Create your first task above.
            </div>
          ) : (
            filtered.map((task) => (
              <div key={task.id} className="space-y-1">
                {renderTaskCard(task)}
                {task.subtasks.length > 0 && (
                  <div className="pl-7 space-y-1">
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
                            st.done ? 'bg-[#22C55E] border-[#22C55E] text-[#05120A]' : 'border-white/25'
                          )}
                        >
                          {st.done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                        </span>
                        <span className={st.done ? 'task-done' : 'text-zinc-300'}>{st.text}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* VIEW 2: KANBAN (dnd-kit touch + mouse) */}
      {mode === 'kanban' && (
        <DndContext sensors={sensors} onDragEnd={handleBoardDragEnd}>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {STATUS_COLS.map((col) => {
              const colTasks = filtered.filter((t) => t.status === col.id);
              return (
                <DroppableContainer
                  key={col.id}
                  id={`status:${col.id}`}
                  className="bento-card p-3.5 flex flex-col min-h-[340px]"
                >
                  <div className="flex items-center justify-between mb-3 px-1">
                    <div className="flex items-center gap-2">
                      <span className={cn('w-2 h-2 rounded-full', col.dot)} />
                      <span className="text-xs font-semibold uppercase tracking-wider text-white">
                        {col.label}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono text-zinc-500">{colTasks.length}</span>
                  </div>
                  <div className="space-y-2 flex-1">
                    {colTasks.map((task) => (
                      <div key={task.id} className="space-y-1">
                        <DraggableTaskWrapper taskId={task.id}>
                          {(handleProps, isDragging) => renderTaskCard(task, handleProps, isDragging)}
                        </DraggableTaskWrapper>
                        <div className="md:hidden flex justify-end">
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
                            className="bg-[#0A0C0B] border border-white/[0.1] rounded-lg px-2 py-0.5 text-[10px] text-zinc-400"
                          >
                            {STATUS_COLS.map((c) => (
                              <option key={c.id} value={c.id}>
                                Move to {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                    {colTasks.length === 0 && (
                      <div className="border border-dashed border-white/[0.08] rounded-xl p-6 text-center text-[11px] text-zinc-500">
                        Drop tasks here
                      </div>
                    )}
                  </div>
                </DroppableContainer>
              );
            })}
          </div>
        </DndContext>
      )}

      {/* VIEW 3: EISENHOWER MATRIX (dnd-kit touch + mouse) */}
      {mode === 'matrix' && (
        <DndContext sensors={sensors} onDragEnd={handleBoardDragEnd}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {QUADRANTS.map((q) => {
              const qTasks = filtered.filter((t) => t.quadrant === q.id && !t.done);
              return (
                <DroppableContainer
                  key={q.id}
                  id={`quad:${q.id}`}
                  className={cn('bento-card p-4 border min-h-[240px]', q.border)}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className={cn('text-sm font-bold', q.badge)}>{q.title}</div>
                      <div className="text-[11px] text-zinc-400">{q.subtitle}</div>
                    </div>
                    <span className="text-xs font-mono text-zinc-500">{qTasks.length}</span>
                  </div>
                  <div className="space-y-2">
                    {qTasks.map((t) => (
                      <div key={t.id} className="space-y-1">
                        <DraggableTaskWrapper taskId={t.id}>
                          {(handleProps, isDragging) => renderTaskCard(t, handleProps, isDragging)}
                        </DraggableTaskWrapper>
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
                            className="bg-[#0A0C0B] border border-white/[0.1] rounded-lg px-2 py-0.5 text-[10px] text-zinc-400"
                          >
                            {QUADRANTS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                Move to {opt.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                    {qTasks.length === 0 && (
                      <div className="text-xs text-zinc-500 py-8 text-center">
                        Drag tasks into this quadrant
                      </div>
                    )}
                  </div>
                </DroppableContainer>
              );
            })}
          </div>
        </DndContext>
      )}

      {/* VIEW 4: DRIP MATRIX (Buy Back Your Time: Delegate, Replace, Invest, Produce) */}
      {mode === 'drip' && (
        <DndContext sensors={sensors} onDragEnd={handleBoardDragEnd}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DRIP_QUADRANTS.map((q) => {
              const qTasks = filtered.filter((t) => (t.drip ?? 'invest') === q.id && !t.done);
              return (
                <DroppableContainer
                  key={q.id}
                  id={`drip:${q.id}`}
                  className={cn('bento-card p-4 border min-h-[240px]', q.border)}
                >
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <div className={cn('text-sm font-bold', q.badge)}>{q.title}</div>
                      <div className="text-[11px] text-zinc-400">{q.subtitle}</div>
                    </div>
                    <span className="text-xs font-mono text-zinc-500">{qTasks.length}</span>
                  </div>
                  <div className="space-y-2">
                    {qTasks.map((t) => (
                      <div key={t.id} className="space-y-1">
                        <DraggableTaskWrapper taskId={t.id}>
                          {(handleProps, isDragging) => renderTaskCard(t, handleProps, isDragging)}
                        </DraggableTaskWrapper>
                        <div className="md:hidden flex justify-end">
                          <select
                            value={t.drip ?? 'invest'}
                            aria-label={`Move ${t.text} to DRIP quadrant`}
                            onChange={(e) =>
                              dispatch({
                                type: 'MOVE_TASK_DRIP',
                                id: t.id,
                                drip: e.target.value as DripQuadrant,
                              })
                            }
                            className="bg-[#0A0C0B] border border-white/[0.1] rounded-lg px-2 py-0.5 text-[10px] text-zinc-400"
                          >
                            {DRIP_QUADRANTS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                Move to {opt.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                    {qTasks.length === 0 && (
                      <div className="text-xs text-zinc-500 py-8 text-center">
                        Drop tasks to categorize by energy &amp; leverage
                      </div>
                    )}
                  </div>
                </DroppableContainer>
              );
            })}
          </div>
        </DndContext>
      )}

      {/* VIEW 5: TIMELINE */}
      {mode === 'timeline' && (
        <div className="space-y-4">
          {Object.entries(timelineGroups).map(([bucket, items]) => (
            <div key={bucket} className="bento-card p-4">
              <div className="flex items-center justify-between mb-3">
                <h2
                  className={cn(
                    'text-xs font-semibold uppercase tracking-wider',
                    bucket === 'Overdue' ? 'text-rose-400' : bucket === 'Today' ? 'text-[#22C55E]' : 'text-white'
                  )}
                >
                  {bucket}
                </h2>
                <span className="text-[11px] font-mono text-zinc-500">{items.length}</span>
              </div>
              {items.length === 0 ? (
                <div className="text-xs text-zinc-500">Nothing in {bucket.toLowerCase()}.</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {items.map((t) => renderTaskCard(t))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* VIEW 6: PRIORITY FOCUS QUEUE */}
      {mode === 'focus' && (
        <div className="bento-card p-6 max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-white">Priority Focus Queue</h2>
              <p className="text-xs text-zinc-400">Sorted by urgency and priority — launch one now</p>
            </div>
            <span className="text-xs font-mono text-[#22C55E]">{focusQueue.length} open</span>
          </div>
          <div className="space-y-2.5">
            {focusQueue.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500">All open tasks completed.</div>
            ) : (
              focusQueue.map((t, i) => (
                <div
                  key={t.id}
                  className="flex items-center gap-3 p-3.5 rounded-xl bg-[#0A0C0B] border border-white/[0.08]"
                >
                  <span className="text-xs font-mono text-zinc-500 w-5">#{i + 1}</span>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'TOGGLE_TASK', id: t.id })}
                    className="w-4 h-4 rounded border border-white/25 hover:border-[#22C55E] shrink-0"
                    aria-label={`Complete ${t.text}`}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium text-white truncate">{t.text}</div>
                    <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono text-zinc-500">
                      <span className="uppercase">{t.priority}</span>
                      {t.estimateMin && <span>{t.estimateMin}m</span>}
                      {t.project && <span>{t.project}</span>}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => launchFocusForTask(t.text, t.id)}
                    className="app-btn-primary px-3 py-1.5 text-xs flex items-center gap-1.5"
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
            <label className="block text-xs text-zinc-400 mb-1">Task Title</label>
            <input
              type="text"
              required
              value={fText}
              onChange={(e) => setFText(e.target.value)}
              placeholder="e.g. Ship v2.0 onboarding flow"
              className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-3 py-2 text-base sm:text-sm text-white focus:outline-none focus:border-[#22C55E]/50"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Status</label>
              <select
                value={fStatus}
                onChange={(e) => setFStatus(e.target.value as TaskStatus)}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="backlog">Backlog</option>
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="done">Done</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Priority</label>
              <select
                value={fPriority}
                onChange={(e) => setFPriority(e.target.value as TaskPriority)}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Category</label>
              <select
                value={fCategory}
                onChange={(e) => setFCategory(e.target.value as TaskCategory)}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="deep">Deep Work</option>
                <option value="health">Health</option>
                <option value="personal">Personal</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Est. (min)</label>
              <input
                type="number"
                min={5}
                max={480}
                value={fEstimate}
                onChange={(e) => setFEstimate(e.target.value)}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2 py-2 text-base sm:text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Project (WIP limit 3)</label>
              <input
                type="text"
                value={fProject}
                onChange={(e) => setFProject(e.target.value)}
                placeholder="e.g. Launch"
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2.5 py-2 text-base sm:text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">DRIP Matrix</label>
              <select
                value={fDrip}
                onChange={(e) => setFDrip(e.target.value as DripQuadrant)}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="produce">Produce</option>
                <option value="invest">Invest</option>
                <option value="replace">Replace</option>
                <option value="delegate">Delegate</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Due Date</label>
              <input
                type="date"
                value={fDueDate}
                onChange={(e) => setFDueDate(e.target.value)}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2.5 py-2 text-base sm:text-xs font-mono text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Energy Effect</label>
              <select
                value={fEnergy}
                onChange={(e) => setFEnergy(e.target.value as TaskEnergy | '')}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="">Untagged</option>
                <option value="charging">Charging</option>
                <option value="draining">Draining</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Leverage</label>
              <select
                value={fLeverage}
                onChange={(e) => setFLeverage(e.target.value as TaskLeverage | '')}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="">Untagged</option>
                <option value="high_impact">High-Impact</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Eisenhower</label>
              <select
                value={fQuadrant}
                onChange={(e) => setFQuadrant(e.target.value as EisenhowerQuadrant)}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2 py-2 text-base sm:text-xs text-white"
              >
                {QUADRANTS.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Repeat Cadence</label>
              <select
                value={fRecurrence}
                onChange={(e) => setFRecurrence(e.target.value as TaskRecurrence)}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="none">One-off</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekends">Weekends</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Link to 2027 Goal</label>
              <select
                value={fGoalId}
                onChange={(e) => setFGoalId(e.target.value)}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="">None</option>
                {(state.year2027.goals ?? []).map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-zinc-400 mb-1">Builds Skill</label>
              <select
                value={fSkillId}
                onChange={(e) => setFSkillId(e.target.value)}
                className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-2 py-2 text-base sm:text-xs text-white"
              >
                <option value="">None</option>
                {(state.skills ?? []).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} (Lv {s.level})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Tags (comma-separated)</label>
            <input
              type="text"
              value={fTags}
              onChange={(e) => setFTags(e.target.value)}
              placeholder="launch, q1, health"
              className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-3 py-2 text-base sm:text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Notes</label>
            <textarea
              rows={2}
              value={fNotes}
              onChange={(e) => setFNotes(e.target.value)}
              placeholder="Optional context or links..."
              className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-3 py-2 text-base sm:text-xs text-white resize-none"
            />
          </div>

          {/* Subtasks editor */}
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">Subtasks</label>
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
                className="flex-1 bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-3 py-1.5 text-base sm:text-xs text-white"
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
                className="app-btn-secondary px-3 py-1.5 text-xs"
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
                className="app-btn-secondary px-3.5 py-2 text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="app-btn-primary px-4 py-2 text-xs">
                Save Task
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </section>
  );
};
