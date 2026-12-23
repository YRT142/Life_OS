import React, { useEffect, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { useAndroidBackButton } from '../../hooks/useAndroidBackButton';
import { brownNoise } from '../../lib/audio';
import { cn } from '../../lib/utils';

interface FocusTimerProps {
  onTimerUpdate: (label: string, running: boolean) => void;
}

export const FocusTimer: React.FC<FocusTimerProps> = ({ onTimerUpdate }) => {
  const { focusOpen, setFocusOpen, focusTaskTitle, dispatch, showToast } = useLifeOS();

  const [totalSec, setTotalSec] = useState(25 * 60);
  const [remainingSec, setRemainingSec] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [customMin, setCustomMin] = useState('');
  const [noiseEnabled, setNoiseEnabled] = useState(false);
  const [noiseVolume, setNoiseVolume] = useState(0.35);

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const progress = totalSec > 0 ? (totalSec - remainingSec) / totalSec : 0;

  // Report label & running state to header
  useEffect(() => {
    onTimerUpdate(formatted, running);
  }, [formatted, running, onTimerUpdate]);

  // Timer tick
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
          });
          showToast(`Focus session complete! +${loggedMins}m logged.`, 'success');
          return totalSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, totalSec, dispatch, focusTaskTitle, showToast]);

  // Sync brown noise playback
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

  // Spacebar toggles play/pause & Esc exits Zen mode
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

  const setPreset = (m: number) => {
    setRunning(false);
    setTotalSec(m * 60);
    setRemainingSec(m * 60);
  };

  const applyCustom = () => {
    const val = parseInt(customMin, 10);
    if (val && val > 0 && val <= 180) {
      setPreset(val);
      setCustomMin('');
    }
  };

  const handleClose = () => {
    setZenMode(false);
    setFocusOpen(false);
  };

  if (!focusOpen && !zenMode) return null;

  const ringCirc = 2 * Math.PI * 124;

  // Fullscreen Zen Mode
  if (zenMode) {
    return (
      <div
        className="fixed inset-0 h-[100dvh] z-[70] bg-[#06080D]/98 backdrop-blur-2xl flex flex-col items-center justify-between p-6 sm:p-10 pb-safe toast-enter"
        role="dialog"
        aria-modal="true"
        aria-label="Zen Focus Mode"
      >
        {/* Top bar */}
        <div className="w-full max-w-4xl flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className={cn('w-2.5 h-2.5 rounded-full bg-blue-400', running && 'animate-ping')} />
            <span className="text-xs font-mono uppercase tracking-[0.2em] text-blue-300">
              Zen Focus Engine
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZenMode(false)}
              className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-xs text-white flex items-center gap-1.5 transition-colors"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Exit Zen</span>
            </button>
          </div>
        </div>

        {/* Center Breathing Ring & Timer */}
        <div className="flex flex-col items-center justify-center my-auto">
          <div className="text-sm sm:text-base font-medium text-blue-200/90 mb-8 max-w-md text-center truncate px-4">
            {focusTaskTitle}
          </div>

          <div className="relative w-72 h-72 sm:w-80 sm:h-80 flex items-center justify-center">
            <div
              className={cn(
                'absolute inset-4 rounded-full bg-blue-500/15 blur-3xl',
                running && 'zen-breathe'
              )}
            />
            <svg className="w-full h-full -rotate-90" viewBox="0 0 280 280">
              <circle
                cx="140"
                cy="140"
                r="124"
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="8"
              />
              <circle
                cx="140"
                cy="140"
                r="124"
                fill="none"
                stroke="url(#zenRingGrad)"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringCirc * (1 - progress)}
                className="transition-all duration-700"
              />
              <defs>
                <linearGradient id="zenRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#3B82F6" />
                  <stop offset="100%" stopColor="#22D3EE" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-6xl sm:text-7xl font-bold font-mono tabular-nums text-white tracking-tight">
                {formatted}
              </span>
              <span className="text-xs font-mono uppercase tracking-widest text-muted mt-2">
                {running ? 'In Flow' : 'Paused'}
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 mt-10">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="px-7 py-3 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white font-semibold text-sm flex items-center gap-2 glow-blue transition-all"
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
              className="p-3 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-white transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Presets */}
          <div className="flex items-center gap-2 mt-6">
            {[25, 50, 90].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setPreset(m)}
                className={cn(
                  'px-3.5 py-1.5 rounded-xl text-xs font-mono border transition-colors',
                  totalSec === m * 60
                    ? 'bg-blue-500/20 border-blue-500/50 text-blue-200'
                    : 'bg-white/[0.04] border-white/[0.08] text-muted hover:text-white'
                )}
              >
                {m}m
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Audio Bar */}
        <div className="w-full max-w-md bento-card px-4 py-3 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setNoiseEnabled((v) => !v)}
            className={cn(
              'px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors',
              noiseEnabled
                ? 'bg-cyan-500/20 border-cyan-500/40 text-cyan-200'
                : 'bg-white/[0.05] border-white/[0.08] text-muted hover:text-white'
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
          <span className="text-[10px] font-mono text-muted w-8 text-right tabular-nums">
            {Math.round(noiseVolume * 100)}%
          </span>
        </div>
      </div>
    );
  }

  // Floating Mini Focus Timer
  return (
    <div
      className="fixed bottom-20 md:bottom-5 right-4 sm:right-5 z-50 w-[calc(100vw-2rem)] max-w-xs bento-card p-5 shadow-2xl glow-blue border-blue-500/30 toast-enter"
      role="region"
      aria-label="Focus Timer"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className={cn('w-2 h-2 rounded-full bg-blue-400', running && 'animate-ping')} />
          <span className="text-xs font-semibold uppercase tracking-wider text-white">
            Focus Engine
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setZenMode(true)}
            title="Enter Zen Mode"
            aria-label="Enter fullscreen Zen Mode"
            className="p-1.5 rounded-lg text-muted hover:text-blue-300 hover:bg-blue-500/10 transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Minimize Focus Timer"
            className="p-1.5 rounded-lg text-muted hover:text-white hover:bg-white/[0.06] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="text-xs text-blue-300 truncate mb-2">{focusTaskTitle}</div>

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
              'px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors',
              totalSec === m * 60
                ? 'bg-blue-500/25 text-blue-200 border border-blue-500/40'
                : 'bg-white/[0.06] hover:bg-blue-500/20 text-white'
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
          className="w-12 bg-[#090C12] border border-white/[0.1] rounded-lg px-1.5 py-1 text-[11px] font-mono text-white text-center focus:outline-none focus:border-blue-500"
        />
        <button
          type="button"
          onClick={applyCustom}
          className="px-2 py-1 rounded-lg bg-white/[0.06] hover:bg-blue-500/20 text-[11px] font-mono text-blue-300"
        >
          Set
        </button>
      </div>

      {/* Brown Noise Control */}
      <div className="flex items-center gap-2 mb-3.5 px-2.5 py-1.5 rounded-xl bg-[#090C12]/60 border border-white/[0.06]">
        <button
          type="button"
          onClick={() => setNoiseEnabled((v) => !v)}
          className={cn(
            'flex items-center gap-1 text-[11px] font-medium whitespace-nowrap transition-colors',
            noiseEnabled ? 'text-cyan-300' : 'text-muted hover:text-white'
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
          className="flex-1 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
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
          className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white text-xs font-semibold transition-colors"
        >
          Reset
        </button>
      </div>
    </div>
  );
};
