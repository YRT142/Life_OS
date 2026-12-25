import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Bot,
  Check,
  Clock,
  Lightbulb,
  ListTodo,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Target,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  CopilotContextPayload,
  CopilotHistoryTurn,
  CopilotResponse,
} from '../types/copilot';
import { CATEGORY_LABELS, CATEGORY_STYLES } from '../types/lifeos';
import { useLifeOS } from '../store/LifeOSContext';
import { useSync } from '../store/SyncContext';
import { useFocusTrap } from '../hooks/useFocusTrap';
import { useAndroidBackButton } from '../hooks/useAndroidBackButton';
import { BlueprintImporter } from './BlueprintImporter';
import { AICoreOrb, type AICoreStatus } from './AICoreOrb';
import { soundEffects } from '../utils/soundEffects';
import { cn, createId, getTodayKey } from '../lib/utils';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  data?: CopilotResponse;
  error?: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const QUICK_SHUFFLE_CHIPS = [
  'Low energy today — lighten my schedule',
  'Push unfinished tasks to tomorrow',
  'Block 2h deep work now',
] as const;

const EXAMPLE_CHIPS = [
  'Plan my college + gym + projects day',
  'Rebalance my remaining evening',
  'I have 3 deadlines and need 8h sleep',
];

function formatDurationMin(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export const AICopilot: React.FC = () => {
  const { session } = useSync();
  const {
    state,
    dispatch,
    showToast,
    copilotOpen,
    setCopilotOpen,
    copilotTab,
    setCopilotTab,
    copilotDraft,
    setCopilotDraft,
    setCopilotStatus,
  } = useLifeOS();

  const prefersReducedMotion = useReducedMotion();
  const drawerRef = useRef<HTMLDivElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speechPulse, setSpeechPulse] = useState(0);
  const [turns, setTurns] = useState<ChatTurn[]>([]);

  // Approval card state for the latest structured AI response
  const [planTab, setPlanTab] = useState<'original' | 'balanced'>('original');
  const [selectedBlocks, setSelectedBlocks] = useState<Set<number>>(new Set());
  const [selectedTasks, setSelectedTasks] = useState<Set<number>>(new Set());
  const [applyTop3, setApplyTop3] = useState(true);
  const [applyTargets, setApplyTargets] = useState(true);

  const closeDrawer = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
    setCopilotOpen(false);
  }, [setCopilotOpen]);

  useFocusTrap(drawerRef, copilotOpen, closeDrawer);
  useAndroidBackButton(copilotOpen, closeDrawer);

  // Check browser SpeechRecognition support
  const speechSupported = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const w = window as unknown as Record<string, unknown>;
    return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
  }, []);

  // Sync external draft (e.g., from "Ask AI to Sort" in Clear Your Head)
  useEffect(() => {
    if (copilotOpen && copilotDraft.trim()) {
      setInput(copilotDraft);
      setCopilotDraft('');
    }
  }, [copilotOpen, copilotDraft, setCopilotDraft]);

  // Auto-scroll chat feed
  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [turns, loading]);

  const orbStatus: AICoreStatus = useMemo(() => {
    if (listening) return 'listening';
    if (loading) return 'thinking';
    if (turns.some((t) => t.role === 'assistant' && t.data)) return 'ready';
    return 'idle';
  }, [listening, loading, turns]);

  useEffect(() => {
    setCopilotStatus(orbStatus);
  }, [orbStatus, setCopilotStatus]);

  // Latest assistant turn that has structured plan data
  const latestDataTurn = useMemo(() => {
    for (let i = turns.length - 1; i >= 0; i--) {
      if (turns[i].role === 'assistant' && turns[i].data) return turns[i];
    }
    return null;
  }, [turns]);

  // Reset checkboxes when a new structured plan arrives or user switches Original vs Balanced
  const activePlan = useMemo(() => {
    const data = latestDataTurn?.data;
    if (!data) return null;
    if (planTab === 'balanced' && data.optimizedAlternative) {
      return {
        timeBlocks: data.optimizedAlternative.timeBlocks,
        tasks: data.optimizedAlternative.tasks,
        topThree: data.proposedChanges.topThree,
        targets: data.proposedChanges.habitsOrTargets,
        reason: data.optimizedAlternative.reason,
      };
    }
    return {
      timeBlocks: data.proposedChanges.timeBlocks,
      tasks: data.proposedChanges.tasks,
      topThree: data.proposedChanges.topThree,
      targets: data.proposedChanges.habitsOrTargets,
      reason: undefined,
    };
  }, [latestDataTurn, planTab]);

  useEffect(() => {
    if (!activePlan) return;
    setSelectedBlocks(new Set(activePlan.timeBlocks.map((_, i) => i)));
    setSelectedTasks(new Set(activePlan.tasks.map((_, i) => i)));
    setApplyTop3(Boolean(activePlan.topThree?.length));
    setApplyTargets(
      Boolean(
        activePlan.targets?.moveTargetMin ||
          activePlan.targets?.sleepTargetHrs ||
          activePlan.targets?.waterTargetMl
      )
    );
  }, [latestDataTurn?.id, planTab]); // eslint-disable-line react-hooks/exhaustive-deps

  const buildContext = useCallback((): CopilotContextPayload => {
    const now = new Date();
    return {
      localTime: now.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }),
      todayDate: getTodayKey(now),
      existingPlan: state.today.plan.map((p) => ({
        time: p.time,
        title: p.title,
        duration: p.duration,
        done: p.done,
      })),
      existingTasks: state.tasks.slice(0, 25).map((t) => ({
        title: t.text,
        category: t.category,
        priority: t.priority,
        done: t.done,
      })),
      activeHabits: state.today.habits.map((h) => h.name),
      topThree: state.today.top3.map((t) => ({ text: t.text, done: t.done })),
      targets: {
        moveMin: state.profile.targets.move,
        sleepHrs: state.profile.targets.sleep,
        waterMl: state.profile.targets.water * (state.profile.targets.waterMlPerGlass || 250),
      },
    };
  }, [state]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    const userTurn: ChatTurn = { id: createId('u'), role: 'user', text };
    const history: CopilotHistoryTurn[] = turns
      .filter((t) => !t.error)
      .slice(-8)
      .map((t) => ({ role: t.role, text: t.text }));

    setTurns((prev) => [...prev, userTurn]);
    if (!textOverride) setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai-copilot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          message: text,
          history,
          context: buildContext(),
        }),
      });

      const json = (await res.json()) as CopilotResponse & { error?: string };

      if (!res.ok || json.error) {
        setTurns((prev) => [
          ...prev,
          {
            id: createId('err'),
            role: 'assistant',
            text: json.error ?? `Request failed (${res.status})`,
            error: json.error ?? 'Could not reach AI Co-Pilot.',
          },
        ]);
      } else {
        setPlanTab(json.optimizedAlternative && json.analysis.overloadWarning ? 'balanced' : 'original');
        setTurns((prev) => [
          ...prev,
          {
            id: createId('ai'),
            role: 'assistant',
            text: json.reply,
            data: json,
          },
        ]);
      }
    } catch {
      setTurns((prev) => [
        ...prev,
        {
          id: createId('err'),
          role: 'assistant',
          text: 'Network error reaching /api/ai-copilot. If testing locally, run `vercel dev` or deploy to Vercel with GEMINI_API_KEY.',
          error: 'Network error',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;

    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';

    const baseText = input.trim();
    rec.onresult = (ev) => {
      let combined = '';
      for (let i = 0; i < ev.results.length; i++) {
        combined += ev.results[i][0].transcript;
      }
      setSpeechPulse((p) => p + 1);
      setInput(baseText ? `${baseText} ${combined.trim()}` : combined.trim());
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);

    recognitionRef.current = rec;
    rec.start();
    setListening(true);
  };

  const handleApply = () => {
    if (!activePlan) return;

    const chosenBlocks = activePlan.timeBlocks.filter((_, i) => selectedBlocks.has(i));
    const chosenTasks = activePlan.tasks.filter((_, i) => selectedTasks.has(i));
    const chosenTop3 = applyTop3 ? activePlan.topThree : undefined;
    const chosenTargets = applyTargets ? activePlan.targets : undefined;

    if (
      chosenBlocks.length === 0 &&
      chosenTasks.length === 0 &&
      (!chosenTop3 || chosenTop3.length === 0) &&
      !chosenTargets
    ) {
      showToast('Select at least one item to apply.', 'warn');
      return;
    }

    // Exact pre-apply snapshot for 1-click Undo
    const snapshot = structuredClone(state);

    dispatch({
      type: 'APPLY_COPILOT_PLAN',
      timeBlocks: chosenBlocks,
      tasks: chosenTasks,
      topThree: chosenTop3,
      targets: chosenTargets,
    });

    const summaryParts: string[] = [];
    if (chosenBlocks.length) summaryParts.push(`${chosenBlocks.length} blocks`);
    if (chosenTasks.length) summaryParts.push(`${chosenTasks.length} tasks`);
    if (chosenTop3?.length) summaryParts.push('Top 3');

    soundEffects.playSuccessChord();
    showToast(`Applied ${summaryParts.join(', ')} to Life OS`, 'success', {
      actionLabel: 'Undo',
      onAction: () => {
        dispatch({ type: 'SET_STATE', payload: snapshot, preserveTimestamp: true });
        showToast('Reverted AI Co-Pilot changes', 'info');
      },
    });
  };

  if (!copilotOpen) return null;

  const data = latestDataTurn?.data;

  return (
    <div
      className="fixed inset-0 z-[75] bg-black/65 backdrop-blur-sm flex items-end sm:items-stretch justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="AI Life Co-Pilot"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeDrawer();
      }}
    >
      <aside
        ref={drawerRef}
        className="w-full max-w-xl h-[92dvh] sm:h-[100dvh] rounded-t-xl sm:rounded-none bg-canvas border-t sm:border-t-0 sm:border-l border-[var(--color-rule-2)] shadow-2xl flex flex-col toast-enter pb-safe"
      >
        {/* Drawer Header with Alive AI Core Orb */}
        <div className="px-5 py-3.5 border-b border-[var(--color-rule)] flex items-center justify-between gap-3 bg-card">
          <AICoreOrb status={orbStatus} speechPulse={speechPulse} size={52} />

          <div className="flex items-center gap-1.5">
            {copilotTab === 'daily' && turns.length > 0 && (
              <button
                type="button"
                onClick={() => setTurns([])}
                title="Clear conversation"
                aria-label="Clear conversation"
                className="p-1.5 rounded-lg text-muted hover:text-white hover:bg-white/[0.06]"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              data-modal-close="true"
              onClick={closeDrawer}
              aria-label="Close AI Co-Pilot"
              className="p-1.5 rounded-lg text-muted hover:text-white hover:bg-white/[0.06]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 2-Tab Mode Switcher: Daily Co-Pilot vs Whole Year & Week Architect */}
        <div className="px-4 py-2.5 border-b border-[var(--color-rule)] bg-card">
          <div className="grid grid-cols-2 gap-1.5 bg-canvas p-1 rounded-[4px] border border-[var(--color-rule)]">
            <button
              type="button"
              onClick={() => setCopilotTab('daily')}
              className={cn(
                'py-1.5 px-3 rounded-[2px] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5',
                copilotTab === 'daily'
                  ? 'bg-accent text-[var(--color-accent-ink)] font-semibold'
                  : 'text-muted hover:text-white'
              )}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Daily Co-Pilot</span>
            </button>
            <button
              type="button"
              onClick={() => setCopilotTab('architect')}
              className={cn(
                'py-1.5 px-3 rounded-[2px] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5',
                copilotTab === 'architect'
                  ? 'bg-accent text-[var(--color-accent-ink)] font-semibold'
                  : 'text-[var(--color-accent)] hover:text-white'
              )}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Architect Year &amp; Week</span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {copilotTab === 'architect' ? (
            <BlueprintImporter buildContext={buildContext} />
          ) : (
            <>
              {turns.length === 0 ? (
            <div className="space-y-4 py-4">
              <div className="bento-card p-4 space-y-2 border-blue-500/20">
                <div className="flex items-center gap-2 text-xs font-semibold text-blue-300">
                  <Sparkles className="w-4 h-4" />
                  <span>Dump your day in plain English or voice</span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Tell me your classes, workouts, deadlines, commute, and sleep goal. I&apos;ll sort
                  everything into blocks &amp; tasks, warn you if you&apos;re overbooked, and offer a
                  balanced alternative you can review before applying.
                </p>
              </div>

              <div className="space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-wider text-muted">
                  Try an example
                </div>
                <div className="flex flex-wrap gap-2">
                  {EXAMPLE_CHIPS.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void sendMessage(chip)}
                      className="text-left text-xs px-3 py-2 rounded-[4px] bg-card hover:bg-accent/15 border border-[var(--color-rule)] hover:border-accent/45 text-slate-200 transition-colors"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            turns.map((turn) => (
              <div
                key={turn.id}
                className={cn(
                  'flex flex-col gap-2',
                  turn.role === 'user' ? 'items-end' : 'items-start'
                )}
              >
                <div
                  className={cn(
                    'max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed',
                    turn.role === 'user'
                      ? 'bg-accent/25 border border-accent/45 text-white'
                      : turn.error
                        ? 'bg-rose-500/10 border border-rose-500/30 text-rose-200'
                        : 'bg-card border border-[var(--color-rule)] text-slate-200'
                  )}
                >
                  {turn.text}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-blue-300 px-3 py-2 rounded-[4px] bg-card border border-accent/30 w-fit">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Analyzing schedule, conflicts &amp; sleep budget...</span>
            </div>
          )}

          {/* Interactive Preview & Approval Card with Kinetic Cascade */}
          {data && activePlan && !loading && (
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ staggerChildren: 0.04, duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
              className="bento-card p-4 space-y-4 border-[#22C55E]/35"
            >
              {/* Reality Check Banner */}
              <div
                className={cn(
                  'p-3 rounded-xl border space-y-1.5',
                  data.analysis.overloadWarning
                    ? 'bg-amber-500/10 border-amber-500/35'
                    : 'bg-emerald-500/10 border-emerald-500/30'
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                  <span className="text-white font-semibold">
                    Planned: {formatDurationMin(data.analysis.totalPlannedMinutes)}
                  </span>
                  <span className="text-slate-300">
                    Bedtime ~{data.analysis.estimatedBedtime} · Sleep ~
                    {data.analysis.estimatedSleepHours}h
                  </span>
                </div>
                {data.analysis.overloadWarning && (
                  <div className="flex items-start gap-2 text-xs text-amber-200 pt-1">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{data.analysis.overloadWarning}</span>
                  </div>
                )}
              </div>

              {/* AI Suggestions */}
              {data.suggestions.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-muted">
                    Smart Coach Suggestions
                  </div>
                  {data.suggestions.map((s, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-[4px] bg-canvas border border-[var(--color-rule)] flex items-start gap-2"
                    >
                      {s.type === 'warning' ? (
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                      ) : s.type === 'energy' ? (
                        <Zap className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <Lightbulb className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                      )}
                      <div className="text-xs">
                        <div className="font-semibold text-white">{s.title}</div>
                        <div className="text-muted mt-0.5">{s.detail}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Original vs AI Balanced Plan Toggle */}
              {data.optimizedAlternative && (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-1.5 bg-canvas p-1 rounded-[4px] border border-[var(--color-rule)]">
                    <button
                      type="button"
                      onClick={() => setPlanTab('original')}
                      className={cn(
                        'py-1.5 px-2 rounded-[2px] text-xs font-medium transition-colors',
                        planTab === 'original'
                          ? 'bg-white/[0.12] text-white'
                          : 'text-muted hover:text-white'
                      )}
                    >
                      My Original Plan
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlanTab('balanced')}
                      className={cn(
                        'py-1.5 px-2 rounded-[2px] text-xs font-semibold transition-colors flex items-center justify-center gap-1',
                        planTab === 'balanced'
                          ? 'bg-accent text-[var(--color-accent-ink)]'
                          : 'text-[var(--color-accent)] hover:bg-accent/15'
                      )}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>AI Balanced Plan</span>
                    </button>
                  </div>
                  {activePlan.reason && (
                    <div className="text-[11px] text-[#22C55E] bg-[#22C55E]/10 border border-[#22C55E]/30 rounded-xl px-3 py-2">
                      {activePlan.reason}
                    </div>
                  )}
                </div>
              )}

              {/* Proposed Time Blocks */}
              {activePlan.timeBlocks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-muted">
                    <Clock className="w-3 h-3 text-blue-400" />
                    <span>Time Blocks ({activePlan.timeBlocks.length})</span>
                  </div>
                  {activePlan.timeBlocks.map((tb, idx) => {
                    const checked = selectedBlocks.has(idx);
                    return (
                      <label
                        key={idx}
                        className="flex items-start gap-2.5 p-2.5 rounded-[4px] bg-canvas border border-[var(--color-rule)] cursor-pointer hover:border-accent/40"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedBlocks((prev) => {
                              const next = new Set(prev);
                              if (next.has(idx)) next.delete(idx);
                              else next.add(idx);
                              return next;
                            })
                          }
                          className="mt-0.5 rounded border-white/20 bg-transparent text-blue-500"
                        />
                        <div className="flex-1 min-w-0 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-white truncate">{tb.title}</span>
                            <span className="font-mono text-blue-400 shrink-0">
                              {tb.startTime} · {tb.durationMin}m
                            </span>
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <span
                              className={cn(
                                'px-1.5 py-0.5 rounded border text-[10px] font-mono',
                                CATEGORY_STYLES[tb.category]
                              )}
                            >
                              {CATEGORY_LABELS[tb.category]}
                            </span>
                            {tb.notes && <span className="text-muted truncate">{tb.notes}</span>}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* Proposed Tasks */}
              {activePlan.tasks.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-muted">
                    <ListTodo className="w-3 h-3 text-emerald-400" />
                    <span>Tasks ({activePlan.tasks.length})</span>
                  </div>
                  {activePlan.tasks.map((t, idx) => {
                    const checked = selectedTasks.has(idx);
                    return (
                      <label
                        key={idx}
                        className="flex items-start gap-2.5 p-2.5 rounded-[4px] bg-canvas border border-[var(--color-rule)] cursor-pointer hover:border-accent/40"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedTasks((prev) => {
                              const next = new Set(prev);
                              if (next.has(idx)) next.delete(idx);
                              else next.add(idx);
                              return next;
                            })
                          }
                          className="mt-0.5 rounded border-white/20 bg-transparent text-blue-500"
                        />
                        <div className="flex-1 min-w-0 text-xs">
                          <div className="font-medium text-white">{t.title}</div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[10px] font-mono">
                            <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-slate-300">
                              {t.priority}
                            </span>
                            {t.project && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300">
                                #{t.project}
                              </span>
                            )}
                            {t.estimateMin && (
                              <span className="text-muted">{t.estimateMin}m</span>
                            )}
                          </div>
                          {t.subtasks.length > 0 && (
                            <ul className="mt-1.5 space-y-0.5 text-[11px] text-muted list-disc list-inside">
                              {t.subtasks.map((st, sIdx) => (
                                <li key={sIdx}>{st}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {/* Proposed Top 3 */}
              {activePlan.topThree && activePlan.topThree.length > 0 && (
                <label className="flex items-start gap-2.5 p-2.5 rounded-[4px] bg-canvas border border-[var(--color-rule)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyTop3}
                    onChange={(e) => setApplyTop3(e.target.checked)}
                    className="mt-0.5 rounded border-white/20 bg-transparent text-blue-500"
                  />
                  <div className="flex-1 text-xs">
                    <div className="flex items-center gap-1.5 font-semibold text-amber-300 mb-1">
                      <Target className="w-3.5 h-3.5" />
                      <span>Update Top 3 Priorities</span>
                    </div>
                    <ol className="list-decimal list-inside space-y-0.5 text-slate-200">
                      {activePlan.topThree.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ol>
                  </div>
                </label>
              )}

              {/* Proposed Target Updates */}
              {activePlan.targets &&
                (activePlan.targets.moveTargetMin ||
                  activePlan.targets.sleepTargetHrs ||
                  activePlan.targets.waterTargetMl) && (
                  <label className="flex items-center gap-2.5 p-2.5 rounded-[4px] bg-canvas border border-[var(--color-rule)] cursor-pointer text-xs">
                    <input
                      type="checkbox"
                      checked={applyTargets}
                      onChange={(e) => setApplyTargets(e.target.checked)}
                      className="rounded border-white/20 bg-transparent text-blue-500"
                    />
                    <span className="text-slate-200">
                      Update Targets:{' '}
                      {[
                        activePlan.targets.moveTargetMin
                          ? `Move ${activePlan.targets.moveTargetMin}m`
                          : null,
                        activePlan.targets.sleepTargetHrs
                          ? `Sleep ${activePlan.targets.sleepTargetHrs}h`
                          : null,
                        activePlan.targets.waterTargetMl
                          ? `Water ${activePlan.targets.waterTargetMl}ml`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </label>
                )}

              <button
                type="button"
                onClick={handleApply}
                className="obsidian-btn-primary w-full py-2.5 px-4 text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Apply to Life OS</span>
              </button>
            </motion.div>
          )}

          <div ref={scrollEndRef} />
            </>
          )}
        </div>

        {/* Voice + Text Composer (Daily Co-Pilot mode) */}
        {copilotTab === 'daily' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-4 border-t border-[var(--color-rule)] bg-card space-y-2.5"
          >
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="Talk or type your day... (e.g. 'College till 3pm, gym 1h, finish Trade Bot & Digital Marketing, sleep by 11pm')"
              className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3.5 py-2.5 text-base sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[var(--color-focus)] resize-none"
            />
            {/* Amie-style 1-Tap Quick-Shuffle Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {QUICK_SHUFFLE_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    soundEffects.playSoftClick();
                    void sendMessage(chip);
                  }}
                  className="px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-[#22C55E]/15 border border-white/[0.08] hover:border-[#22C55E]/35 text-[11px] text-zinc-300 hover:text-white whitespace-nowrap transition-colors cursor-pointer"
                >
                  {chip}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  soundEffects.playSoftClick();
                  setCopilotTab('architect');
                }}
                className="px-2.5 py-1 rounded-full bg-[#22C55E]/10 hover:bg-[#22C55E]/20 border border-[#22C55E]/35 text-[11px] text-[#22C55E] font-medium whitespace-nowrap transition-colors cursor-pointer"
              >
                Architect my full 2027 &amp; week
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {speechSupported && (
                  <button
                    type="button"
                    onClick={toggleVoice}
                    aria-label={listening ? 'Stop voice recording' : 'Start voice input'}
                    className={cn(
                      'px-3 py-1.5 rounded-[4px] border text-xs font-medium flex items-center gap-1.5 transition-colors',
                      listening
                        ? 'bg-rose-500/20 border-rose-500/50 text-rose-200 animate-pulse'
                        : 'bg-white/[0.05] hover:bg-white/[0.1] border-[var(--color-rule)] text-slate-200'
                    )}
                  >
                    {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{listening ? 'Listening...' : 'Voice'}</span>
                  </button>
                )}
                <span className="text-[10px] font-mono text-muted hidden sm:inline">
                  Enter to send · Shift+Enter newline
                </span>
              </div>
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="app-btn-primary px-4 py-1.5 disabled:opacity-45 text-xs flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{turns.length > 0 ? 'Refine' : 'Sort & Coach'}</span>
              </button>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
};
