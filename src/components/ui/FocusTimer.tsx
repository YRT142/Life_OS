import React, { useEffect, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { useAndroidBackButton } from '../../hooks/useAndroidBackButton';
import { brownNoise } from '../../lib/audio';
import { RollingNumber } from '../RollingNumber';
import { soundEffects } from '../../utils/soundEffects';
import { cn, createId, getTodayKey } from '../../lib/utils';

interface FocusTimerProps {
  onTimerUpdate: (label: string, running: boolean) => void;
}

export const FocusTimer: React.FC<FocusTimerProps> = ({ onTimerUpdate }) => {
  const {
    focusOpen,
    setFocusOpen,
    focusTaskTitle,
    focusTaskId,
    dispatch,
    showToast,
    setFocusTelemetry,
    registerTimerToggle,
  } = useLifeOS();

  const [totalSec, setTotalSec] = useState(25 * 60);
  const [remainingSec, setRemainingSec] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [customMin, setCustomMin] = useState('');
  const [noiseEnabled, setNoiseEnabled] = useState(false);
  const [noiseVolume, setNoiseVolume] = useState(0.35);
  const [captureInput, setCaptureInput] = useState('');

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const progress = totalSec > 0 ? (totalSec - remainingSec) / totalSec : 0;

  useEffect(() => {
    onTimerUpdate(formatted, running);
    setFocusTelemetry(formatted, running, noiseEnabled);
  }, [formatted, running, noiseEnabled, onTimerUpdate, setFocusTelemetry]);

  useEffect(() => {
    registerTimerToggle(() => setRunning((r) => !r));
  }, [registerTimerToggle]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev <= 1) {
          setRunning(false);
          const loggedMins = Math.max(1, Math.round(totalSec / 60));
          dispatch({
            type: 'LOG_FOCUS_SESSION',
            minutes: loggedMins,
            taskTitle: focusTaskTitle,
            taskId: focusTaskId,
          });
          soundEffects.playSuccessChord();
          showToast(`Focus session complete. +${loggedMins}m logged.`, 'success');
          return totalSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, totalSec, dispatch, focusTaskTitle, focusTaskId, showToast]);

  useEffect(() => {
    if (noiseEnabled && (focusOpen || zenMode)) {
      brownNoise.start(noiseVolume);
    } else if (!noiseEnabled) {
      brownNoise.stop();
    }
  }, [noiseEnabled, focusOpen, zenMode, noiseVolume]);

  useEffect(() => {
    brownNoise.setVolume(noiseVolume);
  }, [noiseVolume]);

  useEffect(() => {
    return () => {
      brownNoise.stop();
    };
  }, []);

  useAndroidBackButton(zenMode, () => setZenMode(false));

  useEffect(() => {
    if (!zenMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setZenMode(false);
      } else if (e.key === ' ') {
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName;
        if (
          tag !== 'INPUT' &&
          tag !== 'TEXTAREA' &&
          tag !== 'SELECT' &&
          !target?.isContentEditable
        ) {
          e.preventDefault();
          setRunning((r) => !r);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zenMode]);

  const setPreset = (minutes: number) => {
    setRunning(false);
    setTotalSec(minutes * 60);
    setRemainingSec(minutes * 60);
  };

  const applyCustom = () => {
    const val = parseInt(customMin, 10);
    if (!Number.isFinite(val) || val < 1 || val > 180) {
      showToast('Enter 1–180 minutes', 'warn');
      return;
    }
    setPreset(val);
    setCustomMin('');
  };

  const handleClose = () => {
    setFocusOpen(false);
    setZenMode(false);
  };

  const handleCapture = (e: React.FormEvent) => {
    e.preventDefault();
    if (!captureInput.trim()) return;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    dispatch({
      type: 'ADD_TASK',
      task: {
        id: createId('t'),
        text: captureInput.trim(),
        done: false,
        status: 'todo',
        priority: 'medium',
        quadrant: 'q2_schedule',
        drip: 'invest',
        category: 'personal',
        scheduledDate: getTodayKey(tomorrow),
        tags: ['tomorrow'],
        subtasks: [],
        createdAt: new Date().toISOString(),
      },
    });
    setCaptureInput('');
    showToast('Captured for tomorrow', 'success');
  };

  if (!focusOpen && !zenMode) return null;

  const ringCirc = 2 * Math.PI * 124;

  if (zenMode) {
    return (
      <div
        className="fixed inset-0 h-[100dvh] z-[70] bg-[#070908] flex flex-col items-center justify-between p-6 sm:p-10 pb-safe toast-enter"
        role="dialog"
        aria-modal="true"
        aria-label="Zen Focus Room"
      >
        {/* Top bar */}
        <div className="w-full max-w-4xl flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
            <span className="text-xs font-mono text-[#22C55E]">Focus Room</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZenMode(false)}
              className="app-btn-secondary px-3 py-1.5 text-xs flex items-center gap-1.5"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Exit Fullscreen</span>
            </button>
          </div>
        </div>

        {/* Center Timer */}
        <div className="flex flex-col items-center justify-center my-auto">
          <div className="text-sm sm:text-base font-medium text-zinc-200 mb-6 max-w-md text-center truncate px-4">
            {focusTaskTitle}
          </div>

          <div className="relative w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center">
            {running && (
              <div
                aria-hidden="true"
                className="zen-breathe pointer-events-none absolute inset-4 rounded-full bg-[#22C55E]/[0.07] blur-2xl"
              />
            )}
            <svg className="w-full h-full -rotate-90" viewBox="0 0 280 280">
              <circle
                cx="140"
                cy="140"
                r="124"
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="7"
              />
              <circle
                cx="140"
                cy="140"
                r="124"
                fill="none"
                stroke="#22C55E"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringCirc * (1 - progress)}
                style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <RollingNumber
                value={formatted}
                className="text-6xl sm:text-7xl font-bold text-white tracking-tight"
              />
              <span className="text-xs font-mono text-zinc-500 mt-2">
                {running ? 'In Flow' : 'Paused'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 mt-8">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="obsidian-btn-primary px-7 py-3 text-sm flex items-center gap-2 cursor-pointer"
            >
              {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{running ? 'Pause' : 'Start Focus'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setRemainingSec(totalSec);
              }}
              aria-label="Reset timer"
              className="obsidian-btn-secondary p-3 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2 mt-5">
            {[25, 50, 90].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPreset(m)}
                className={cn(
                  'px-3.5 py-1.5 rounded-lg text-xs font-mono border transition-colors',
                  totalSec === m * 60
                    ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
                    : 'bg-white/[0.04] border-white/[0.08] text-zinc-400 hover:text-white'
                )}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Audio + Quick Capture */}
        <div className="w-full max-w-2xl grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bento-card px-4 py-2.5 flex items-center gap-3">
            <button
              type="button"
              onClick={() => setNoiseEnabled((v) => !v)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors shrink-0',
                noiseEnabled
                  ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
                  : 'bg-white/[0.05] border-white/[0.08] text-zinc-400 hover:text-white'
              )}
            >
              {noiseEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>Brown Noise</span>
              {noiseEnabled && (
                <span className="flex items-end gap-[2px] h-3 ml-0.5" aria-hidden="true">
                  {[0.7, 0.5, 0.85, 0.6].map((d, i) => (
                    <span
                      key={i}
                      className="eq-bar w-[2px] h-full rounded-full bg-[#22C55E]"
                      style={{ '--eq-dur': `${d}s`, '--eq-delay': `${i * 0.12}s` } as React.CSSProperties}
                    />
                  ))}
                </span>
              )}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={noiseVolume}
              onChange={(e) => setNoiseVolume(parseFloat(e.target.value))}
              aria-label="Brown noise volume"
              className="life-slider flex-1"
            />
          </div>

          <form onSubmit={handleCapture} className="bento-card px-3 py-2 flex items-center gap-2">
            <input
              type="text"
              value={captureInput}
              onChange={(e) => setCaptureInput(e.target.value)}
              placeholder="Capture thought for tomorrow..."
              className="flex-1 bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none"
            />
            <button type="submit" aria-label="Save tomorrow task" className="app-btn-primary p-1.5">
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-50 w-[calc(100vw-2rem)] max-w-xs bento-card p-5 shadow-2xl border-white/[0.12] toast-enter"
      role="region"
      aria-label="Focus Timer"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className={cn('w-2 h-2 rounded-full bg-[#22C55E]', running && 'animate-pulse')} />
          <span className="text-xs font-semibold uppercase tracking-wider text-white">
            Focus Room
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZenMode(true)}
            title="Enter Fullscreen Focus Room"
            aria-label="Enter fullscreen Focus Room"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-[#22C55E] hover:bg-white/[0.06] transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Minimize Focus Timer"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="text-xs text-[#22C55E] truncate mb-2">{focusTaskTitle}</div>

      <div className="text-center my-2">
        <div className="text-5xl font-bold font-mono tabular-nums text-white tracking-tight">
          {formatted}
        </div>
      </div>

      {/* Presets */}
      <div className="flex items-center justify-center gap-1.5 mb-3">
        {[25, 50, 90].map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setPreset(m)}
            className={cn(
              'px-2.5 py-1 rounded-lg text-[11px] font-mono border transition-colors',
              totalSec === m * 60
                ? 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/40'
                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] text-white'
            )}
          >
            {m}m
          </button>
        ))}
        <input
          type="number"
          min={1}
          max={180}
          placeholder="Min"
          value={customMin}
          onChange={(e) => setCustomMin(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && applyCustom()}
          className="w-12 bg-[#0A0C0B] border border-white/[0.1] rounded-lg px-1.5 py-1 text-[11px] font-mono text-white text-center focus:outline-none focus:border-[#22C55E]/50"
        />
        <button
          type="button"
          onClick={applyCustom}
          className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-[11px] font-mono text-[#22C55E]"
        >
          Set
        </button>
      </div>

      <div className="flex items-center gap-2 mb-3.5 px-2.5 py-1.5 rounded-lg bg-[#0A0C0B] border border-white/[0.06]">
        <button
          type="button"
          onClick={() => setNoiseEnabled((v) => !v)}
          className={cn(
            'flex items-center gap-1 text-[11px] font-medium whitespace-nowrap transition-colors',
            noiseEnabled ? 'text-[#22C55E]' : 'text-zinc-400 hover:text-white'
          )}
        >
          {noiseEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
          <span>Brown Noise</span>
        </button>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={noiseVolume}
          onChange={(e) => setNoiseVolume(parseFloat(e.target.value))}
          aria-label="Brown noise volume"
          className="life-slider flex-1"
        />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="app-btn-primary flex-1 py-2 text-xs flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{running ? 'Pause' : 'Start'}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setRemainingSec(totalSec);
          }}
          className="app-btn-secondary px-3.5 py-2 text-xs cursor-pointer"
        >
          Reset
        </button>
      </div>
    </div>
  );
};
