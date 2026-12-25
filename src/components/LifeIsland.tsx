import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Check,
  Droplets,
  Pause,
  Play,
  Plus,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLifeOS } from '../store/LifeOSContext';
import { calculateTripleRings } from '../lib/analytics';
import { RollingNumber } from './RollingNumber';
import { soundEffects } from '../utils/soundEffects';
import { cn } from '../lib/utils';

/**
 * Floating Dynamic Island for the authenticated Life OS workspace.
 * Morphs spatially across idle time/pulse, water pour confirmations,
 * live Focus timer controls, AI listening/thinking waveforms, and Undo actions.
 */
export const LifeIsland: React.FC = () => {
  const {
    state,
    dispatch,
    focusOpen,
    setFocusOpen,
    timerLabel,
    timerRunning,
    noisePlaying,
    toggleTimerRun,
    copilotStatus,
    setCopilotOpen,
    islandNotice,
    dismissIslandNotice,
    triggerWaterIsland,
  } = useLifeOS();

  const prefersReducedMotion = useReducedMotion();
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
  );
  const [expanded, setExpanded] = useState(false);
  const [muted, setMuted] = useState(() => soundEffects.isMuted());
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }));
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => soundEffects.subscribe(setMuted), []);

  useEffect(() => {
    if (!expanded) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  const rings = useMemo(() => calculateTripleRings(state), [state]);
  const mlPerGlass = state.profile.targets.waterMlPerGlass || 250;
  const waterGoal = Math.max(1, state.profile.targets.water);

  // Determine highest-priority Island state
  const activeMode: 'water' | 'ai' | 'notice' | 'focus' | 'idle' = useMemo(() => {
    if (islandNotice?.kind === 'water') return 'water';
    if (copilotStatus === 'listening' || copilotStatus === 'thinking') return 'ai';
    if (islandNotice?.kind === 'toast') return 'notice';
    if (timerRunning) return 'focus';
    return 'idle';
  }, [islandNotice, copilotStatus, timerRunning]);

  const toggleSound = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextMuted = soundEffects.toggleMute();
    if (!nextMuted) soundEffects.playSoftClick();
  };

  const quickAddWater = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next = Math.min(waterGoal + 6, state.today.water + 1);
    dispatch({ type: 'UPDATE_WATER', delta: 1 });
    soundEffects.playWaterPour();
    triggerWaterIsland(mlPerGlass, next * mlPerGlass, waterGoal * mlPerGlass);
  };

  return (
    <div ref={containerRef} className="relative flex justify-center z-40">
      <motion.div
        layout
        transition={
          prefersReducedMotion
            ? { duration: 0.01 }
            : { type: 'spring', stiffness: 380, damping: 32, mass: 0.8 }
        }
        onClick={() => {
          soundEffects.playSoftClick();
          setExpanded((v) => !v);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setExpanded((v) => !v);
          }
        }}
        aria-expanded={expanded}
        aria-label="Life Island live status and quick controls"
        style={{ borderRadius: expanded ? 20 : 9999 }}
        className={cn(
          'cursor-pointer select-none border bg-[#0E1110]/95 backdrop-blur-md shadow-[0_10px_30px_-10px_rgba(0,0,0,0.9)] transition-colors',
          activeMode === 'water'
            ? 'border-sky-400/50 bg-[#0A1318]/95'
            : activeMode === 'ai' || activeMode === 'focus'
              ? 'border-[#22C55E]/45'
              : 'border-white/[0.12] hover:border-white/[0.22]'
        )}
      >
        {/* Main Morphing Capsule Row */}
        <div className="px-3 py-1.5 flex items-center gap-2.5 min-h-[34px]">
          {activeMode === 'water' && islandNotice && (
            <div className="flex items-center gap-2 text-xs whitespace-nowrap">
              <Droplets className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="font-mono font-bold text-sky-300">{islandNotice.text}</span>
              <span className="text-zinc-500">·</span>
              <span className="font-mono text-zinc-200 flex items-center gap-1">
                <RollingNumber
                  value={islandNotice.waterCurrentMl ?? 0}
                  format={(n) => n.toLocaleString()}
                />
                <span className="text-zinc-500">/</span>
                <span>{(islandNotice.waterGoalMl ?? 2000).toLocaleString()}ml</span>
              </span>
            </div>
          )}

          {activeMode === 'ai' && (
            <div className="flex items-center gap-2 text-xs whitespace-nowrap">
              <div className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
                {[0.6, 0.9, 0.5, 0.8].map((dur, i) => (
                  <span
                    key={i}
                    className="eq-bar w-[2px] h-full rounded-full bg-[#22C55E]"
                    style={{ '--eq-dur': `${dur}s`, '--eq-delay': `${i * 0.12}s` } as React.CSSProperties}
                  />
                ))}
              </div>
              <span className="font-medium text-[#22C55E]">
                {copilotStatus === 'listening' ? 'Listening to voice...' : 'AI Architecting...'}
              </span>
            </div>
          )}

          {activeMode === 'notice' && islandNotice && (
            <div className="flex items-center gap-2 text-xs whitespace-nowrap max-w-[260px] sm:max-w-[340px]">
              <span
                className={cn(
                  'w-4 h-4 rounded-full flex items-center justify-center shrink-0',
                  islandNotice.type === 'warn'
                    ? 'bg-amber-500/20 text-amber-300'
                    : islandNotice.type === 'error'
                      ? 'bg-rose-500/20 text-rose-300'
                      : 'bg-[#22C55E]/20 text-[#22C55E]'
                )}
              >
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </span>
              <span className="text-zinc-100 truncate">{islandNotice.text}</span>
              {islandNotice.actionLabel && islandNotice.onAction && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    islandNotice.onAction?.();
                    dismissIslandNotice();
                  }}
                  className="px-2 py-0.5 rounded-full bg-[#22C55E] text-[#05120A] font-semibold text-[11px] shrink-0"
                >
                  {islandNotice.actionLabel}
                </button>
              )}
            </div>
          )}

          {activeMode === 'focus' && (
            <div className="flex items-center gap-2 text-xs whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-[#22C55E] motion-safe:animate-pulse" />
              <RollingNumber value={timerLabel} className="font-bold text-[#22C55E]" />
              {noisePlaying && (
                <div className="flex items-end gap-[2px] h-3" aria-hidden="true">
                  {[0.7, 0.5, 0.85].map((dur, i) => (
                    <span
                      key={i}
                      className="eq-bar w-[2px] h-full rounded-full bg-[#22C55E]/75"
                      style={{ '--eq-dur': `${dur}s`, '--eq-delay': `${i * 0.14}s` } as React.CSSProperties}
                    />
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  soundEffects.playSoftClick();
                  toggleTimerRun();
                }}
                aria-label={timerRunning ? 'Pause Focus Timer' : 'Resume Focus Timer'}
                className="p-1 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white"
              >
                {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
            </div>
          )}

          {activeMode === 'idle' && (
            <div className="flex items-center gap-2.5 text-xs whitespace-nowrap">
              <span
                className={cn(
                  'w-2 h-2 rounded-full shrink-0',
                  rings.pulse >= 70
                    ? 'bg-[#22C55E]'
                    : rings.pulse >= 35
                      ? 'bg-amber-400'
                      : 'bg-zinc-500'
                )}
                title={`Daily Pulse ${rings.pulse}%`}
              />
              <span className="font-mono font-medium text-zinc-200 tabular-nums">{clock}</span>
              <span className="hidden sm:inline font-mono text-[11px] text-zinc-400 tabular-nums">
                {rings.pulse}%
              </span>

              <div className="flex items-center gap-1 pl-1 border-l border-white/[0.08]">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    soundEffects.playSoftClick();
                    setFocusOpen(!focusOpen);
                  }}
                  aria-label="Quick Focus Timer"
                  title="Focus Timer"
                  className="p-1 rounded-full text-zinc-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                >
                  <Timer className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    soundEffects.playSoftClick();
                    setCopilotOpen(true);
                  }}
                  aria-label="Open AI Co-Pilot"
                  title="AI Co-Pilot"
                  className="p-1 rounded-full text-zinc-400 hover:text-[#22C55E] hover:bg-white/[0.08] transition-colors"
                >
                  <Sparkles className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={toggleSound}
                  aria-label={muted ? 'Unmute tactile sounds' : 'Mute tactile sounds'}
                  title={muted ? 'Sounds Muted (Click to enable)' : 'Tactile Sounds On'}
                  className={cn(
                    'p-1 rounded-full transition-colors',
                    muted
                      ? 'text-zinc-500 hover:text-zinc-300'
                      : 'text-[#22C55E] hover:bg-[#22C55E]/15'
                  )}
                >
                  {muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Expanded Popover Right Out of the Pill */}
        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="border-t border-white/[0.08] px-3.5 py-3 space-y-2.5 w-[270px] sm:w-[300px] overflow-hidden"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-400">Daily Pulse</span>
                <span className="font-mono text-[#22C55E] font-semibold">
                  {rings.pulse}% · Tasks {rings.tasks}% · Habits {rings.habits}%
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={quickAddWater}
                  className="px-2.5 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-200 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+{mlPerGlass}ml Water</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    soundEffects.playSoftClick();
                    setFocusOpen(true);
                    setExpanded(false);
                  }}
                  className="px-2.5 py-2 rounded-xl bg-[#22C55E]/15 hover:bg-[#22C55E]/25 border border-[#22C55E]/35 text-[#22C55E] text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span>Focus ({timerLabel})</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06] text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setCopilotOpen(true);
                    setExpanded(false);
                  }}
                  className="text-zinc-300 hover:text-white inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#22C55E]" />
                  <span>Open AI Co-Pilot</span>
                </button>

                <button
                  type="button"
                  onClick={toggleSound}
                  className="px-2 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[11px] font-mono text-zinc-300 inline-flex items-center gap-1"
                >
                  {muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3 text-[#22C55E]" />}
                  <span>{muted ? 'Muted' : 'Sound On'}</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
};
