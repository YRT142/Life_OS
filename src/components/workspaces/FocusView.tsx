import React, { useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Target,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { brownNoise } from '../../lib/audio';
import { RollingNumber } from '../RollingNumber';
import { TactileCheckbox } from '../ui/TactileCheckbox';
import { soundEffects } from '../../utils/soundEffects';
import { cn, createId, getTodayKey } from '../../lib/utils';

export const FocusView: React.FC = () => {
  const { state, dispatch, showToast, focusTaskTitle, focusTaskId } = useLifeOS();

  const openTasks = useMemo(() => state.tasks.filter((t) => !t.done), [state.tasks]);
  const [selectedTaskId, setSelectedTaskId] = useState<string>(() => focusTaskId ?? '');
  const [customTitle, setCustomTitle] = useState<string>(() =>
    focusTaskId ? '' : focusTaskTitle || 'Deep Work Session'
  );
  const [totalSec, setTotalSec] = useState(25 * 60);
  const [remainingSec, setRemainingSec] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [noiseEnabled, setNoiseEnabled] = useState(false);
  const [noiseVolume, setNoiseVolume] = useState(0.35);
  const [captureText, setCaptureText] = useState('');
  const [playlistInput, setPlaylistInput] = useState(state.today.focusPlaylistUrl ?? '');

  const activeTask = useMemo(
    () => openTasks.find((t) => t.id === selectedTaskId) ?? state.tasks.find((t) => t.id === selectedTaskId),
    [openTasks, state.tasks, selectedTaskId]
  );

  const sessionTitle = activeTask ? activeTask.text : customTitle.trim() || 'Deep Work Session';

  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const progress = totalSec > 0 ? (totalSec - remainingSec) / totalSec : 0;
  const ringCirc = 2 * Math.PI * 116;

  useEffect(() => {
    if (focusTaskId) setSelectedTaskId(focusTaskId);
    else if (focusTaskTitle) setCustomTitle(focusTaskTitle);
  }, [focusTaskId, focusTaskTitle]);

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
            taskTitle: sessionTitle,
            taskId: activeTask?.id,
          });
          soundEffects.playSuccessChord();
          showToast(`Focus block complete. +${loggedMins}m logged.`, 'success');
          return totalSec;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, totalSec, dispatch, sessionTitle, activeTask?.id, showToast]);

  useEffect(() => {
    if (noiseEnabled) brownNoise.start(noiseVolume);
    else brownNoise.stop();
  }, [noiseEnabled, noiseVolume]);

  useEffect(() => {
    brownNoise.setVolume(noiseVolume);
  }, [noiseVolume]);

  useEffect(() => {
    return () => brownNoise.stop();
  }, []);

  const setPreset = (m: number) => {
    setRunning(false);
    setTotalSec(m * 60);
    setRemainingSec(m * 60);
  };

  const handleCaptureTomorrow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!captureText.trim()) return;
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    dispatch({
      type: 'ADD_TASK',
      task: {
        id: createId('t'),
        text: captureText.trim(),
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
    setCaptureText('');
    showToast('Captured for tomorrow so you can stay in flow', 'success');
  };

  const accuracyPct = useMemo(() => {
    if (!activeTask?.estimateMin || !activeTask?.actualMinutes) return null;
    const est = activeTask.estimateMin;
    const act = activeTask.actualMinutes;
    return Math.round((Math.min(est, act) / Math.max(est, act)) * 100);
  }, [activeTask]);

  return (
    <section className="max-w-5xl mx-auto space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="obsidian-display text-2xl text-white">Focus Room</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Single-task deep work with automatic actual-time tracking and tomorrow capture
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono text-zinc-400">
          <span>Today total: {state.profile.focusMinutes}m</span>
          {accuracyPct !== null && (
            <span className="px-2.5 py-1 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/35 text-[#22C55E]">
              Time accuracy: {accuracyPct}%
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Main Timer Column */}
        <div className="bento-card p-6 sm:p-8 lg:col-span-7 flex flex-col items-center justify-between space-y-6">
          {/* Active Task Picker */}
          <div className="w-full space-y-2">
            <label htmlFor="focus-task-select" className="block text-xs text-zinc-400">
              Active target
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <select
                id="focus-task-select"
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-[#22C55E]/50"
              >
                <option value="">Custom session label...</option>
                {openTasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.text}
                    {t.estimateMin ? ` (${t.estimateMin}m est)` : ''}
                  </option>
                ))}
              </select>
              {!selectedTaskId && (
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="What are you finishing?"
                  className="flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
                />
              )}
            </div>
          </div>

          {/* Oversized Timer Gauge */}
          <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
            {running && (
              <div
                aria-hidden="true"
                className="zen-breathe pointer-events-none absolute inset-3 rounded-full bg-[#22C55E]/[0.08] blur-2xl"
              />
            )}
            <svg className="w-full h-full -rotate-90" viewBox="0 0 264 264">
              <circle
                cx="132"
                cy="132"
                r="116"
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="7"
              />
              <circle
                cx="132"
                cy="132"
                r="116"
                fill="none"
                stroke="#22C55E"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={ringCirc}
                strokeDashoffset={ringCirc * (1 - progress)}
                style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
              <RollingNumber
                value={formatted}
                className="text-5xl sm:text-6xl font-bold text-white tracking-tight"
              />
              <span className="text-xs text-zinc-400 mt-2 max-w-[180px] truncate">
                {sessionTitle}
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="w-full space-y-4">
            <div className="flex items-center justify-center gap-2">
              {[25, 50, 90].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPreset(m)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-lg text-xs font-mono border transition-colors',
                    totalSec === m * 60
                      ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E] font-semibold'
                      : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:bg-white/[0.08]'
                  )}
                >
                  {m}m
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="obsidian-btn-primary min-h-[46px] px-7 text-sm flex items-center gap-2 cursor-pointer"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{running ? 'Pause Focus' : 'Start Focus'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setRemainingSec(totalSec);
                }}
                aria-label="Reset timer"
                className="obsidian-btn-secondary min-h-[46px] px-4 text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Sidecar: Subtasks + Soundscape + Capture for Tomorrow */}
        <div className="lg:col-span-5 space-y-4">
          {/* Active Task Subtasks */}
          <div className="bento-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-[#22C55E]" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white">
                  Active Task Subtasks
                </h2>
              </div>
              {activeTask && (
                <button
                  type="button"
                  onClick={() => {
                    dispatch({ type: 'TOGGLE_TASK', id: activeTask.id });
                    showToast('Marked task complete', 'success');
                  }}
                  className="text-xs font-medium text-[#22C55E] hover:underline"
                >
                  Complete task
                </button>
              )}
            </div>

            {activeTask ? (
              activeTask.subtasks.length > 0 ? (
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {activeTask.subtasks.map((st) => (
                    <div
                      key={st.id}
                      className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-[#0A0C0B] border border-white/[0.06] text-left hover:border-white/[0.15]"
                    >
                      <TactileCheckbox
                        checked={st.done}
                        ariaLabel={`Toggle subtask ${st.text}`}
                        onToggle={() =>
                          dispatch({
                            type: 'UPDATE_TASK',
                            id: activeTask.id,
                            patch: {
                              subtasks: activeTask.subtasks.map((x) =>
                                x.id === st.id ? { ...x, done: !x.done } : x
                              ),
                            },
                          })
                        }
                      />
                      <span className={cn('text-xs', st.done ? 'task-done' : 'text-zinc-200')}>
                        {st.text}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-xs text-zinc-500 py-3">
                  No subtasks broken out on this task yet.
                  {activeTask.estimateMin ? ` Estimated ${activeTask.estimateMin}m` : ''}
                  {activeTask.actualMinutes ? ` / Logged ${activeTask.actualMinutes}m.` : '.'}
                </div>
              )
            ) : (
              <div className="text-xs text-zinc-500 py-3">
                Select a task from the dropdown to inspect subtasks and log actual minutes directly to it.
              </div>
            )}
          </div>

          {/* Brown Noise + Focus Playlist */}
          <div className="bento-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-white">
                Acoustic Environment
              </span>
              <button
                type="button"
                onClick={() => setNoiseEnabled((v) => !v)}
                className={cn(
                  'px-3 py-1 rounded-full border text-xs font-medium flex items-center gap-1.5 transition-colors',
                  noiseEnabled
                    ? 'bg-[#22C55E]/15 border-[#22C55E]/40 text-[#22C55E]'
                    : 'bg-white/[0.05] border-white/[0.08] text-zinc-300'
                )}
              >
                {noiseEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{noiseEnabled ? 'Brown Noise On' : 'Brown Noise Off'}</span>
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
            </div>

            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={noiseVolume}
              onChange={(e) => setNoiseVolume(parseFloat(e.target.value))}
              aria-label="Brown noise volume"
              className="life-slider w-full"
            />

            <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
              <label htmlFor="focus-playlist-url" className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Music className="w-3.5 h-3.5" />
                <span>Optional Focus Playlist URL</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="focus-playlist-url"
                  type="url"
                  value={playlistInput}
                  onChange={(e) => {
                    setPlaylistInput(e.target.value);
                    dispatch({ type: 'UPDATE_FOCUS_PLAYLIST', url: e.target.value });
                  }}
                  placeholder="https://open.spotify.com/playlist/..."
                  className="flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-lg px-3 py-1.5 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-[#22C55E]/50"
                />
                {playlistInput.trim().startsWith('http') && (
                  <a
                    href={playlistInput.trim()}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="app-btn-secondary px-3 py-1.5 text-xs inline-flex items-center gap-1"
                  >
                    <span>Open</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* 1-Tap Capture for Tomorrow */}
          <form onSubmit={handleCaptureTomorrow} className="bento-card p-5 space-y-2.5">
            <label htmlFor="capture-tomorrow-input" className="block text-xs font-semibold uppercase tracking-wider text-white">
              Capture for Tomorrow
            </label>
            <p className="text-xs text-zinc-400">
              Drop distracting ideas here so your flow stays unbroken.
            </p>
            <div className="flex gap-2">
              <input
                id="capture-tomorrow-input"
                type="text"
                value={captureText}
                onChange={(e) => setCaptureText(e.target.value)}
                placeholder="Offload thought for tomorrow..."
                className="flex-1 bg-[#0A0C0B] border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/50"
              />
              <button
                type="submit"
                aria-label="Capture task for tomorrow"
                className="app-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </section>
  );
};
