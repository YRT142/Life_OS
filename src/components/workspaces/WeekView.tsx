import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, GripVertical, PanelLeft, Plus, Zap } from 'lucide-react';
import {
  CATEGORY_STYLES,
  type CalendarBlock,
  type TaskCategory,
} from '../../types/lifeos';
import { useLifeOS } from '../../store/LifeOSContext';
import { detectBlockConflicts } from '../../lib/conflicts';
import { Modal } from '../ui/Modal';
import { cn, createId, formatHourLabel } from '../../lib/utils';

const HOUR_HEIGHT = 56; // px per hour
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const QUICK_CHIPS: { title: string; category: TaskCategory; duration: number; color: string }[] = [
  { title: 'Deep Work', category: 'deep', duration: 2, color: '#22C55E' },
  { title: 'Gym', category: 'health', duration: 1, color: '#38BDF8' },
  { title: 'Study', category: 'deep', duration: 1.5, color: '#818CF8' },
  { title: 'Meeting', category: 'admin', duration: 1, color: '#F43F5E' },
  { title: 'Rest', category: 'personal', duration: 1, color: '#F59E0B' },
  { title: 'Trip', category: 'personal', duration: 3, color: '#A855F7' },
];

export const WeekView: React.FC = () => {
  const { state, dispatch, showToast, openArchitectTab } = useLifeOS();

  const daysCount = state.week.showWeekend ? 7 : 5;
  const visibleDays = DAY_NAMES.slice(0, daysCount);
  const nowHour = new Date().getHours();
  const nowMinute = new Date().getMinutes();
  const todayIdx = Math.min(daysCount - 1, (new Date().getDay() + 6) % 7);

  // Auto-default to Day View on mobile (< 768px)
  const [viewLayout, setViewLayout] = useState<'day' | 'week'>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'day' : 'week'
  );
  const [activeDay, setActiveDay] = useState<number>(todayIdx);

  useEffect(() => {
    if (activeDay >= daysCount) {
      setActiveDay(daysCount - 1);
    }
  }, [activeDay, daysCount]);

  const { conflictingIds, conflictCount } = useMemo(
    () => detectBlockConflicts(state.week.blocks),
    [state.week.blocks]
  );

  const START_HOUR = Math.floor(Math.min(6, ...state.week.blocks.map(b => b.startHour)));
  const END_HOUR = Math.ceil(Math.max(22, ...state.week.blocks.map(b => b.startHour + b.duration)));
  const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => i + START_HOUR);
  const unscheduled = state.tasks.filter((t) => !t.done && !state.week.blocks.some(b => b.taskId === t.id));

  const [dragOverSlot, setDragOverSlot] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [fTitle, setFTitle] = useState('');
  const [fDay, setFDay] = useState(0);
  const [fHour, setFHour] = useState(9);
  const [fDuration, setFDuration] = useState(1);
  const [fCategory, setFCategory] = useState<TaskCategory>('deep');

  const resizeRef = useRef<{ blockId: string; startY: number; startDuration: number } | null>(null);
  const swipeStartXRef = useRef<number | null>(null);

  const openModal = (block?: CalendarBlock, defaultDay = activeDay, defaultHour = 9) => {
    if (block) {
      setEditId(block.id);
      setFTitle(block.title);
      setFDay(block.day);
      setFHour(block.startHour);
      setFDuration(block.duration);
      setFCategory(block.category);
    } else {
      setEditId(null);
      setFTitle('');
      setFDay(defaultDay);
      setFHour(defaultHour);
      setFDuration(1);
      setFCategory('deep');
    }
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fTitle.trim()) return;
    if (editId) {
      dispatch({
        type: 'UPDATE_BLOCK',
        id: editId,
        patch: { title: fTitle.trim(), day: fDay, startHour: fHour, duration: fDuration, category: fCategory },
      });
    } else {
      dispatch({
        type: 'ADD_BLOCK',
        block: {
          id: createId('wb'),
          title: fTitle.trim(),
          day: fDay,
          startHour: fHour,
          duration: fDuration,
          category: fCategory,
          done: false,
        },
      });
    }
    setModalOpen(false);
  };

  const handleResizeStart = (e: React.PointerEvent, block: CalendarBlock) => {
    e.stopPropagation();
    e.preventDefault();
    resizeRef.current = { blockId: block.id, startY: e.clientY, startDuration: block.duration };

    const onMove = (ev: PointerEvent) => {
      const ctx = resizeRef.current;
      if (!ctx) return;
      const dy = ev.clientY - ctx.startY;
      const deltaHours = Math.round((dy / HOUR_HEIGHT) * 2) / 2;
      const nextDuration = Math.max(0.5, Math.min(6, ctx.startDuration + deltaHours));
      dispatch({ type: 'UPDATE_BLOCK', id: ctx.blockId, patch: { duration: nextDuration } });
    };

    const onUp = () => {
      resizeRef.current = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleDrop = (e: React.DragEvent, day: number, hour: number) => {
    e.preventDefault();
    setDragOverSlot(null);
    try {
      const payload = JSON.parse(e.dataTransfer.getData('text/plain')) as {
        type: 'block' | 'task' | 'chip';
        id?: string;
        title?: string;
        category?: TaskCategory;
        duration?: number;
      };
      if (payload.type === 'block' && payload.id) {
        dispatch({ type: 'UPDATE_BLOCK', id: payload.id, patch: { day, startHour: hour } });
        showToast(`Moved to ${DAY_NAMES[day]} ${formatHourLabel(hour)}`, 'info');
      } else if (payload.type === 'task' && payload.id) {
        dispatch({ type: 'SCHEDULE_TASK_WEEK', taskId: payload.id, day, startHour: hour });
        showToast(`Scheduled on ${DAY_NAMES[day]} ${formatHourLabel(hour)}`, 'success');
      } else if (payload.type === 'chip' && payload.title && payload.category) {
        dispatch({
          type: 'ADD_BLOCK',
          block: {
            id: createId('wb'),
            title: payload.title,
            day,
            startHour: hour,
            duration: payload.duration ?? 1,
            category: payload.category,
            done: false,
          },
        });
        showToast(`Added ${payload.title} on ${DAY_NAMES[day]} ${formatHourLabel(hour)}`, 'success');
      }
    } catch {
      // Ignore invalid drag data
    }
  };

  const nowTopPx =
    nowHour >= START_HOUR && nowHour < END_HOUR
      ? (nowHour - START_HOUR + nowMinute / 60) * HOUR_HEIGHT
      : null;

  const displayedDayIndices =
    viewLayout === 'day' ? [activeDay] : visibleDays.map((_, idx) => idx);

  return (
    <section className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="editorial-serif text-3xl sm:text-4xl text-white">Weekly Time Blocking</h1>
            {conflictCount > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-mono">
                <AlertTriangle className="w-3 h-3" />
                {conflictCount} {conflictCount === 1 ? 'conflict' : 'conflicts'}
              </span>
            )}
          </div>
          <p className="text-xs text-muted">
            {viewLayout === 'day'
              ? 'Swipe left/right or tap day pills · Tap any slot to block time'
              : 'Drag to reschedule · Drag bottom edge to resize (0.5h) · Conflicts highlight automatically'}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-card p-0.5 rounded-[4px] border border-[var(--color-rule)]">
            <button
              type="button"
              onClick={() => setViewLayout('day')}
              className={cn(
                'px-2.5 py-1 rounded-[2px] text-xs font-medium transition-colors',
                viewLayout === 'day' ? 'bg-accent text-[var(--color-accent-ink)] font-semibold' : 'text-muted hover:text-white'
              )}
            >
              Day
            </button>
            <button
              type="button"
              onClick={() => setViewLayout('week')}
              className={cn(
                'px-2.5 py-1 rounded-[2px] text-xs font-medium transition-colors',
                viewLayout === 'week' ? 'bg-accent text-[var(--color-accent-ink)] font-semibold' : 'text-muted hover:text-white'
              )}
            >
              Week
            </button>
          </div>

          <button
            type="button"
            onClick={() => dispatch({ type: 'TOGGLE_WEEK_SIDEBAR' })}
            className="midnight-btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5"
          >
            <PanelLeft className="w-3.5 h-3.5 text-[var(--color-accent)]" />
            <span>Unscheduled</span>
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'TOGGLE_WEEKEND' })}
            className="midnight-btn-secondary px-3 py-1.5 text-xs"
          >
            {state.week.showWeekend ? 'Mon–Sun' : 'Mon–Fri'}
          </button>
          <button
            type="button"
            onClick={openArchitectTab}
            className="midnight-btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5"
          >
            <Zap className="w-3.5 h-3.5 text-[var(--color-accent)]" />
            <span>Architect Your Year</span>
          </button>
          <button
            type="button"
            onClick={() => openModal(undefined, activeDay, 9)}
            className="midnight-btn-primary px-3.5 py-1.5 text-xs flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Block</span>
          </button>
        </div>
      </div>

      {/* Day Switcher Pills (when in Day View) */}
      {viewLayout === 'day' && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setActiveDay((d) => Math.max(0, d - 1))}
            disabled={activeDay === 0}
            aria-label="Previous day"
            className="min-w-[40px] min-h-[40px] rounded-[4px] bg-card border border-[var(--color-rule)] flex items-center justify-center text-muted hover:text-white disabled:opacity-30 shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex-1 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${daysCount}, minmax(44px, 1fr))` }}>
            {visibleDays.map((d, idx) => (
              <button
                key={d}
                type="button"
                onClick={() => setActiveDay(idx)}
                className={cn(
                  'min-h-[40px] rounded-[4px] text-xs font-semibold transition-colors border',
                  activeDay === idx
                    ? 'bg-accent border-[var(--color-focus)] text-[var(--color-accent-ink)] font-semibold'
                    : idx === todayIdx
                      ? 'bg-card border-[var(--color-focus)] text-[var(--color-accent)]'
                      : 'bg-card border-[var(--color-rule)] text-muted hover:text-white'
                )}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setActiveDay((d) => Math.min(daysCount - 1, d + 1))}
            disabled={activeDay === daysCount - 1}
            aria-label="Next day"
            className="min-w-[40px] min-h-[40px] rounded-[4px] bg-card border border-[var(--color-rule)] flex items-center justify-center text-muted hover:text-white disabled:opacity-30 shrink-0"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-4">
        {/* Unscheduled Sidebar */}
        {state.week.sidebarOpen && (
          <aside className="bento-card p-4 w-full lg:w-64 shrink-0 flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-white">
                Unscheduled
              </span>
              <span className="text-[10px] font-mono text-muted">Drag or tap</span>
            </div>
            <div className="space-y-2 flex-1 overflow-y-auto max-h-[260px] lg:max-h-[520px]">
              {unscheduled.length === 0 ? (
                <div className="text-xs text-muted italic">No open tasks in your inbox.</div>
              ) : (
                unscheduled.map((item) => (
                  <div
                    key={item.id}
                    draggable
                    onDragStart={(e) =>
                      e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'task', id: item.id }))
                    }
                    className="p-2.5 rounded-xl bg-[#090C12]/80 border border-white/[0.08] hover:border-blue-500/50 cursor-grab active:cursor-grabbing text-xs text-white flex items-center gap-2"
                  >
                    <GripVertical className="w-3.5 h-3.5 text-muted shrink-0" />
                    <span className="truncate flex-1">{item.text}</span>
                    {/* 1-tap Touch Fallback */}
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({
                          type: 'SCHEDULE_TASK_WEEK',
                          taskId: item.id,
                          day: activeDay,
                          startHour: 10,
                        });
                        showToast(`Added "${item.text}" to ${DAY_NAMES[activeDay]} 10 AM`, 'success');
                      }}
                      title={`Schedule on ${DAY_NAMES[activeDay]} 10 AM`}
                      className="lg:hidden px-2 py-1 rounded bg-blue-500/20 text-blue-300 text-[10px] font-mono shrink-0"
                    >
                      +{DAY_NAMES[activeDay]}
                    </button>
                  </div>
                ))
              )}
            </div>
          </aside>
        )}

        {/* Calendar Grid (Swipeable in Day View, Scrollable in Week View) */}
        <div
          className="bento-card flex-1 overflow-x-auto"
          onTouchStart={(e) => {
            if (viewLayout === 'day' && e.touches.length === 1) {
              swipeStartXRef.current = e.touches[0].clientX;
            }
          }}
          onTouchEnd={(e) => {
            if (viewLayout !== 'day' || swipeStartXRef.current === null) return;
            const dx = e.changedTouches[0].clientX - swipeStartXRef.current;
            swipeStartXRef.current = null;
            if (Math.abs(dx) > 55) {
              if (dx < 0) setActiveDay((d) => Math.min(daysCount - 1, d + 1));
              else setActiveDay((d) => Math.max(0, d - 1));
            }
          }}
        >
          <div className={viewLayout === 'week' ? 'min-w-[680px]' : 'w-full'}>
            {/* Day Header */}
            <div
              className="grid border-b border-white/[0.07] bg-[#0D111A] sticky top-0 z-20"
              style={{ gridTemplateColumns: `64px repeat(${displayedDayIndices.length}, 1fr)` }}
            >
              <div className="p-3 text-[10px] font-mono text-muted text-right">TIME</div>
              {displayedDayIndices.map((dayIdx) => (
                <div
                  key={dayIdx}
                  className={cn(
                    'p-3 text-xs font-semibold text-center border-l border-white/[0.06]',
                    dayIdx === todayIdx ? 'text-blue-400' : 'text-white'
                  )}
                >
                  {DAY_NAMES[dayIdx]}
                </div>
              ))}
            </div>

            {/* Time Body */}
            <div
              className="grid relative"
              style={{ gridTemplateColumns: `64px repeat(${displayedDayIndices.length}, 1fr)` }}
            >
              {/* Time labels column */}
              <div>
                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="pr-2.5 pt-1 text-[10px] font-mono text-muted text-right border-b border-white/[0.05]"
                    style={{ height: HOUR_HEIGHT }}
                  >
                    {formatHourLabel(h)}
                  </div>
                ))}
              </div>

              {/* Day columns */}
              {displayedDayIndices.map((dayIdx, colOrder) => {
                const dayBlocks = state.week.blocks.filter((b) => b.day === dayIdx);
                return (
                  <div key={dayIdx} className="relative border-l border-white/[0.05]">
                    {HOURS.map((h) => {
                      const slotKey = `${dayIdx}-${h}`;
                      return (
                        <div
                          key={h}
                          onDragOver={(e) => {
                            e.preventDefault();
                            setDragOverSlot(slotKey);
                          }}
                          onDragLeave={() => setDragOverSlot((k) => (k === slotKey ? null : k))}
                          onDrop={(e) => handleDrop(e, dayIdx, h)}
                          onClick={() => openModal(undefined, dayIdx, h)}
                          className={cn(
                            'cal-slot border-b border-white/[0.05] hover:bg-white/[0.02] cursor-pointer transition-colors',
                            dragOverSlot === slotKey && 'drag-over'
                          )}
                          style={{ height: HOUR_HEIGHT }}
                        />
                      );
                    })}

                    {/* Current time indicator */}
                    {nowTopPx !== null && (
                      <div
                        className="pointer-events-none absolute left-0 right-0 h-[2px] bg-blue-500/75 z-10"
                        style={{ top: nowTopPx }}
                      >
                        {colOrder === 0 && (
                          <span className="absolute -left-1 -top-1 w-2.5 h-2.5 rounded-full bg-blue-400" />
                        )}
                      </div>
                    )}

                    {/* Positioned Resizable Blocks */}
                    {dayBlocks.map((b) => {
                      const top = (b.startHour - START_HOUR) * HOUR_HEIGHT + 2;
                      const height = Math.max(26, b.duration * HOUR_HEIGHT - 4);
                      const isConflict = conflictingIds.has(b.id);
                      return (
                        <div
                          key={b.id}
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData(
                              'text/plain',
                              JSON.stringify({ type: 'block', id: b.id })
                            )
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            openModal(b);
                          }}
                          style={{ top, height }}
                          className={cn(
                            'absolute left-1 right-1 z-10 rounded-lg border px-2 py-1 text-xs font-medium cursor-grab active:cursor-grabbing shadow-md overflow-hidden select-none group',
                            CATEGORY_STYLES[b.category],
                            b.done && 'opacity-50 line-through',
                            isConflict && 'ring-2 ring-amber-400/90 border-amber-400'
                          )}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-semibold leading-tight">{b.title}</span>
                            {isConflict && (
                              <AlertTriangle className="w-3 h-3 text-amber-300 shrink-0" />
                            )}
                          </div>
                          <div className="text-[10px] font-mono opacity-80 leading-tight">
                            {b.duration}h
                          </div>

                          {/* Bottom Resize Handle */}
                          <div
                            onPointerDown={(e) => handleResizeStart(e, b)}
                            onClick={(e) => e.stopPropagation()}
                            title="Drag to resize duration"
                            className="absolute bottom-0 left-0 right-0 h-3 cursor-ns-resize flex items-center justify-center hover:bg-white/15"
                          >
                            <span className="w-6 h-0.5 rounded-full bg-white/40 opacity-50 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right-Hand Draggable Quick-Chips Panel */}
        <aside className="bento-card p-4 w-full lg:w-52 shrink-0 flex flex-col gap-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-white">
              Quick Chips
            </span>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Drag to any slot or tap to add to {DAY_NAMES[activeDay]}
            </p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
            {QUICK_CHIPS.map((chip) => (
              <div
                key={chip.title}
                draggable
                onDragStart={(e) =>
                  e.dataTransfer.setData(
                    'text/plain',
                    JSON.stringify({
                      type: 'chip',
                      title: chip.title,
                      category: chip.category,
                      duration: chip.duration,
                    })
                  )
                }
                className="p-2.5 rounded-xl bg-[#0A0C0B] border border-white/[0.09] hover:border-[#22C55E]/45 cursor-grab active:cursor-grabbing flex items-center justify-between gap-2 transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: chip.color }}
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">{chip.title}</div>
                    <div className="text-[10px] font-mono text-zinc-500">{chip.duration}h</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    dispatch({
                      type: 'ADD_BLOCK',
                      block: {
                        id: createId('wb'),
                        title: chip.title,
                        day: activeDay,
                        startHour: 10,
                        duration: chip.duration,
                        category: chip.category,
                        done: false,
                      },
                    });
                    showToast(`Added ${chip.title} to ${DAY_NAMES[activeDay]} 10 AM`, 'success');
                  }}
                  title={`Tap to assign to ${DAY_NAMES[activeDay]}`}
                  className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-[#22C55E]/20 text-[10px] font-mono text-[#22C55E] shrink-0 cursor-pointer"
                >
                  +Add
                </button>
              </div>
            ))}
          </div>
        </aside>
      </div>

      {/* Block Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? 'Edit Time Block' : 'New Time Block'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div>
            <label className="block text-xs text-muted mb-1">Title</label>
            <input
              type="text"
              required
              value={fTitle}
              onChange={(e) => setFTitle(e.target.value)}
              placeholder="e.g. Deep Work: Product Spec"
              className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3 py-2 text-base sm:text-sm text-white focus:outline-none focus:border-[var(--color-focus)]"
            />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs text-muted mb-1">Day</label>
              <select
                value={fDay}
                onChange={(e) => setFDay(Number(e.target.value))}
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-2 py-2 text-base sm:text-xs text-white"
              >
                {DAY_NAMES.map((d, i) => (
                  <option key={d} value={i}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Start Hour</label>
              <select
                value={fHour}
                onChange={(e) => setFHour(Number(e.target.value))}
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-2 py-2 text-base sm:text-xs font-mono text-white"
              >
                {HOURS.map((h) => (
                  <option key={h} value={h}>
                    {formatHourLabel(h)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted mb-1">Duration</label>
              <select
                value={fDuration}
                onChange={(e) => setFDuration(Number(e.target.value))}
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-2 py-2 text-base sm:text-xs font-mono text-white"
              >
                {[0.5, 1, 1.5, 2, 2.5, 3, 4].map((d) => (
                  <option key={d} value={d}>
                    {d}h
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Category</label>
            <select
              value={fCategory}
              onChange={(e) => setFCategory(e.target.value as TaskCategory)}
              className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3 py-2 text-base sm:text-xs text-white"
            >
              <option value="deep">Deep Work (Blue)</option>
              <option value="health">Health (Emerald)</option>
              <option value="personal">Personal (Amber)</option>
              <option value="admin">Admin (Rose)</option>
            </select>
          </div>
          <div className="flex items-center justify-between pt-2">
            <div className="flex gap-2">
              {editId && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const b = state.week.blocks.find((x) => x.id === editId);
                      if (b) dispatch({ type: 'UPDATE_BLOCK', id: editId, patch: { done: !b.done } });
                      setModalOpen(false);
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 text-xs font-semibold"
                  >
                    Toggle Done
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      dispatch({ type: 'DELETE_BLOCK', id: editId });
                      setModalOpen(false);
                      showToast('Time block deleted', 'info');
                    }}
                    className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-semibold"
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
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
                className="app-btn-primary px-4 py-2 text-xs"
              >
                Save
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </section>
  );
};
