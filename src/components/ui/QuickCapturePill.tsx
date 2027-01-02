import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from 'framer-motion';
import { Calendar, Clock, CornerDownLeft, Hash, Layers, Plus, Timer, X, Zap } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { parseLiveQuickCapture } from '../../lib/nlp';
import { getWeekdayIndex } from '../../utils/dailyRollover';
import { soundEffects } from '../../utils/soundEffects';
import { cn, createId, getTodayKey } from '../../lib/utils';

const TOKEN_STYLES = {
  date: 'bg-sky-500/15 border-sky-500/35 text-sky-300',
  time: 'bg-[#22C55E]/15 border-[#22C55E]/35 text-[#22C55E]',
  category: 'bg-purple-500/15 border-purple-500/35 text-purple-300',
  priority: 'bg-amber-500/15 border-amber-500/35 text-amber-300',
  duration: 'bg-white/[0.08] border-white/[0.16] text-zinc-200',
};

/**
 * Floating Quick-Capture pill that morphs smoothly into an NLP-aware
 * inline composer right where tapped, highlighting time/date/tag tokens live.
 */
export const QuickCapturePill: React.FC = () => {
  const { state, dispatch, showToast } = useLifeOS();
  const prefersReducedMotion = useReducedMotion();

  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const parsed = useMemo(() => parseLiveQuickCapture(text), [text]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onPointerDown = (e: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;

    const taskId = createId('t');
    const date = parsed.dueDate ?? getTodayKey();
    const duration = Math.min(8, Math.max(.5, (parsed.estimateMin ?? 45) / 60));
    if (parsed.hour24 !== undefined && parsed.hour24 + duration > 24) {
      showToast('Choose a time that ends by midnight', 'warn');
      return;
    }
    dispatch({
      type: 'ADD_TASK',
      task: {
        id: taskId,
        creationXp: 1,
        text: parsed.cleanTitle,
        done: false,
        status: 'todo',
        priority: parsed.priority,
        quadrant: parsed.priority === 'urgent' || parsed.priority === 'high' ? 'q1_do' : 'q2_schedule',
        drip: 'invest',
        category: parsed.category,
        dueDate: parsed.dueDate,
        scheduledDate: parsed.dueDate,
        estimateMin: parsed.estimateMin,
        tags: [],
        subtasks: [],
        createdAt: new Date().toISOString(),
      },
    });

    if (parsed.hour24 !== undefined) {
      dispatch({
        type: 'SCHEDULE_TASK_WEEK', taskId, date, day:getWeekdayIndex(date),
        startHour:parsed.hour24, duration,
      });
    }

    soundEffects.playTaskComplete();
    showToast(`Captured "${parsed.cleanTitle}"`, 'success');
    setText('');
    setOpen(false);
  };

  if (state.activeView === 'today') return null;
  return (
    <LayoutGroup>
      <div
        ref={wrapperRef}
        className="fixed bottom-20 md:bottom-6 right-4 md:right-6 z-40"
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {!open ? (
            <motion.button
              key="pill"
              layoutId={prefersReducedMotion ? undefined : 'nap-quick-capture'}
              type="button"
              onClick={() => {
                soundEffects.playSoftClick();
                setOpen(true);
              }}
              aria-label="Open Quick Capture"
              style={{ borderRadius: 9999 }}
              className="obsidian-btn-primary h-11 px-4 text-xs inline-flex items-center gap-2 shadow-[0_12px_32px_-8px_rgba(34,197,94,0.5)] cursor-pointer"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Quick Capture</span>
            </motion.button>
          ) : (
            <motion.form
              key="composer"
              layoutId={prefersReducedMotion ? undefined : 'nap-quick-capture'}
              onSubmit={handleSubmit}
              style={{ borderRadius: 16 }}
              className="w-[min(92vw,420px)] bg-[#0E1110]/95 backdrop-blur-md border border-[#22C55E]/40 p-4 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.92)] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-mono text-[#22C55E]">
                  <Zap className="w-3.5 h-3.5" />
                  <span>Quick Capture</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Quick Capture"
                  className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.08]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="relative">
                <input
                  ref={inputRef}
                  type="text"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder='e.g. "Finish landing tomorrow 4pm #work !high 45m"'
                  className="w-full bg-[#0A0C0B] border border-white/[0.1] rounded-xl px-3.5 py-2.5 text-base sm:text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/60"
                />
              </div>

              {/* Live Detected NLP Tokens */}
              <div className="flex flex-wrap items-center gap-1.5 min-h-[24px]">
                {parsed.tokens.length === 0 ? (
                  <span className="text-[11px] text-zinc-500 font-mono">
                    Try tomorrow, 4pm, #work, !high, or 45m
                  </span>
                ) : (
                  parsed.tokens.map((tok, i) => (
                    <motion.span
                      key={`${tok.kind}-${tok.label}-${i}`}
                      initial={prefersReducedMotion ? false : { scale: 0.85, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.14 }}
                      className={cn(
                        'px-2 py-0.5 rounded-full border text-[10px] font-mono inline-flex items-center gap-1',
                        TOKEN_STYLES[tok.kind]
                      )}
                    >
                      {tok.kind === 'date' && <Calendar className="w-2.5 h-2.5" />}
                      {tok.kind === 'time' && <Clock className="w-2.5 h-2.5" />}
                      {tok.kind === 'category' && <Hash className="w-2.5 h-2.5" />}
                      {tok.kind === 'priority' && <Layers className="w-2.5 h-2.5" />}
                      {tok.kind === 'duration' && <Timer className="w-2.5 h-2.5" />}
                      <span>{tok.label}</span>
                    </motion.span>
                  ))
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="app-btn-secondary px-3 py-1.5 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!text.trim()}
                  className="app-btn-primary px-4 py-1.5 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <span>Add Task</span>
                  <CornerDownLeft className="w-3 h-3" />
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
};
