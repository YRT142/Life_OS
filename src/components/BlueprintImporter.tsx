import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  Check,
  ChevronDown,
  Compass,
  Copy,
  Droplets,
  ExternalLink,
  GitFork,
  HeartPulse,
  Lightbulb,
  ListTodo,
  Loader2,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  BLUEPRINT_DAY_KEYS,
  parseLifeOSBlueprint,
  type BlueprintMindMapNode,
  type LifeOSBlueprintV1,
} from '../types/blueprint';
import type { CopilotContextPayload } from '../types/copilot';
import { generateMasterLifePrompt, type PromptMode } from '../utils/masterPrompt';
import { useLifeOS } from '../store/LifeOSContext';
import { useSync } from '../store/SyncContext';
import { cn } from '../lib/utils';

type PreviewTab = 'goals' | 'week' | 'tasks' | 'habits' | 'map' | 'coach';

const DAY_LABELS: Record<string, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

const CELEBRATION_DOTS = [
  { tx: '-55px', ty: '-45px', color: '#3B82F6' },
  { tx: '58px', ty: '-48px', color: '#22D3EE' },
  { tx: '-72px', ty: '8px', color: '#10B981' },
  { tx: '72px', ty: '10px', color: '#F59E0B' },
  { tx: '-26px', ty: '-68px', color: '#60A5FA' },
  { tx: '28px', ty: '-64px', color: '#34D399' },
  { tx: '0px', ty: '-74px', color: '#A5F3FC' },
];

function countMapNodes(node: BlueprintMindMapNode): number {
  return 1 + node.children.reduce((sum, c) => sum + countMapNodes(c), 0);
}

interface BlueprintImporterProps {
  buildContext: () => CopilotContextPayload;
}

export const BlueprintImporter: React.FC<BlueprintImporterProps> = ({ buildContext }) => {
  const { state, dispatch, showToast } = useLifeOS();
  const { session } = useSync();

  const [promptMode, setPromptMode] = useState<PromptMode>('guided');
  const [showPromptPreview, setShowPromptPreview] = useState(false);
  const [copied, setCopied] = useState(false);

  const [pasteInput, setPasteInput] = useState('');
  const [busyAi, setBusyAi] = useState(false);
  const [parseSource, setParseSource] = useState<'local' | 'ai' | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [blueprint, setBlueprint] = useState<LifeOSBlueprintV1 | null>(null);

  const [previewTab, setPreviewTab] = useState<PreviewTab>('goals');
  const [rebuildMode, setRebuildMode] = useState<'merge' | 'rebuild'>('merge');
  const [sections, setSections] = useState({
    year2027: true,
    weekly: true,
    todayPlan: true,
    tasks: true,
    habitsAndTargets: true,
    mindMap: true,
  });
  const [burstKey, setBurstKey] = useState(0);

  const masterPrompt = useMemo(
    () => generateMasterLifePrompt(['deep', 'health', 'personal', 'admin'], 2027, promptMode),
    [promptMode]
  );

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(masterPrompt);
      setCopied(true);
      showToast('Master Prompt copied! Paste it into ChatGPT, Gemini, or Claude.', 'success');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      showToast('Select the prompt preview and copy manually.', 'warn');
      setShowPromptPreview(true);
    }
  };

  const handleProcessPaste = async () => {
    const text = pasteInput.trim();
    if (!text) {
      showToast('Paste your Blueprint JSON or plain-text plan first.', 'warn');
      return;
    }

    setParseError(null);
    setBlueprint(null);

    // 1. Always attempt zero-cost client-side JSON extraction first
    const localResult = parseLifeOSBlueprint(text);
    if (localResult.ok) {
      setBlueprint(localResult.blueprint);
      setParseSource('local');
      setPreviewTab(
        localResult.blueprint.summary.overloadWarnings.length > 0 ? 'coach' : 'goals'
      );
      showToast('Blueprint parsed locally (zero API cost)! Review below.', 'success');
      return;
    }

    // 2. Fallback: Plain-text yearly/weekly plan -> convert via /api/ai-copilot (full_blueprint mode)
    setBusyAi(true);
    try {
      const res = await fetch('/api/ai-copilot', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          mode: 'full_blueprint',
          message: text,
          context: buildContext(),
        }),
      });
      const json = (await res.json()) as { blueprint?: LifeOSBlueprintV1; error?: string };
      if (!res.ok || !json.blueprint) {
        setParseError(json.error ?? localResult.reason);
      } else {
        setBlueprint(json.blueprint);
        setParseSource('ai');
        setPreviewTab(
          json.blueprint.summary.overloadWarnings.length > 0 ? 'coach' : 'goals'
        );
        showToast('AI converted your plan into a Full-Life Blueprint!', 'success');
      }
    } catch {
      setParseError('Network error converting plain-text plan. Try pasting valid JSON directly.');
    } finally {
      setBusyAi(false);
    }
  };

  const handleApplyBlueprint = () => {
    if (!blueprint) return;
    if (!Object.values(sections).some(Boolean)) {
      showToast('Select at least one Life OS module to apply.', 'warn');
      return;
    }

    const snapshot = structuredClone(state);
    dispatch({
      type: 'APPLY_BLUEPRINT',
      blueprint,
      sections,
      rebuildMode,
    });

    setBurstKey((k) => k + 1);
    navigator.vibrate?.([20, 40, 25]);

    showToast('Full Life OS Blueprint applied!', 'success', {
      actionLabel: 'Undo',
      onAction: () => {
        dispatch({ type: 'SET_STATE', payload: snapshot, preserveTimestamp: true });
        showToast('Restored pre-blueprint state', 'info');
      },
    });
  };

  const totalWeekBlocks = blueprint
    ? BLUEPRINT_DAY_KEYS.reduce((s, d) => s + blueprint.weeklyTemplate.days[d].length, 0)
    : 0;
  const totalMilestones = blueprint
    ? blueprint.year2027.yearlyGoals.reduce((s, g) => s + g.quarters.length, 0)
    : 0;
  const totalSubtasks = blueprint
    ? blueprint.tasksAndProjects.reduce((s, t) => s + t.subtasks.length, 0)
    : 0;
  const totalMapNodes = blueprint ? countMapNodes(blueprint.mindMap) : 0;

  return (
    <div className="space-y-4">
      {/* STEP 1: GET MASTER PROMPT */}
      <div className="bento-card p-4 space-y-3 border-blue-500/25">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-[11px] font-mono font-bold flex items-center justify-center">
              1
            </span>
            <h3 className="text-xs sm:text-sm font-bold text-white">
              Copy Master Prompt for External AI
            </h3>
          </div>

          <div className="flex items-center bg-[#090C12] p-0.5 rounded-lg border border-white/[0.08]">
            {(
              [
                { id: 'guided', label: 'Guided Interview' },
                { id: 'quick', label: 'Quick Dump' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setPromptMode(m.id)}
                className={cn(
                  'px-2 py-1 rounded-md text-[11px] font-medium transition-colors',
                  promptMode === m.id ? 'bg-blue-600 text-white' : 'text-muted hover:text-white'
                )}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <p className="text-[11px] text-slate-300 leading-relaxed">
          {promptMode === 'guided'
            ? 'Paste into ChatGPT, Gemini, or Claude. It will interview you in 4 short questions, reality-check your sleep, and output a 1-click JSON Blueprint.'
            : 'Paste into your favorite AI followed by your messy life brain-dump to get a complete JSON Blueprint in one reply.'}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-blue-600/20"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy Master Prompt'}</span>
          </button>

          {[
            { label: 'ChatGPT', url: 'https://chatgpt.com' },
            { label: 'Gemini', url: 'https://gemini.google.com' },
            { label: 'Claude', url: 'https://claude.ai' },
          ].map((ext) => (
            <a
              key={ext.label}
              href={ext.url}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[11px] text-slate-200 inline-flex items-center gap-1 transition-colors"
            >
              <span>Open {ext.label}</span>
              <ExternalLink className="w-3 h-3 text-muted" />
            </a>
          ))}

          <button
            type="button"
            onClick={() => setShowPromptPreview((v) => !v)}
            className="ml-auto text-[11px] text-muted hover:text-white inline-flex items-center gap-1"
          >
            <span>{showPromptPreview ? 'Hide' : 'Preview'}</span>
            <ChevronDown
              className={cn('w-3.5 h-3.5 transition-transform', showPromptPreview && 'rotate-180')}
            />
          </button>
        </div>

        {showPromptPreview && (
          <pre className="max-h-48 overflow-y-auto p-3 rounded-xl bg-[#090C12] border border-white/[0.08] text-[10px] font-mono text-slate-300 whitespace-pre-wrap leading-relaxed">
            {masterPrompt}
          </pre>
        )}
      </div>

      {/* STEP 2: PASTE RESULT */}
      <div className="bento-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-cyan-500 text-[#090C12] text-[11px] font-mono font-bold flex items-center justify-center">
              2
            </span>
            <h3 className="text-xs sm:text-sm font-bold text-white">
              Paste Blueprint JSON or Plain-Text Year Plan
            </h3>
          </div>
          {parseSource && (
            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
              {parseSource === 'local' ? 'Parsed Locally (0 API)' : 'AI Structured'}
            </span>
          )}
        </div>

        <textarea
          rows={5}
          value={pasteInput}
          onChange={(e) => setPasteInput(e.target.value)}
          placeholder="Paste the <<<LIFEOS_BLUEPRINT_START>>> ... JSON response from ChatGPT/Gemini/Claude here — OR paste a written yearly/weekly schedule and click Preview Blueprint..."
          className="w-full bg-[#090C12] border border-white/[0.1] rounded-xl p-3 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 resize-y"
        />

        {parseError && (
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
            {parseError}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] text-muted">
            JSON imports work 100% offline &amp; unlimited.
          </span>
          <button
            type="button"
            disabled={busyAi || !pasteInput.trim()}
            onClick={() => void handleProcessPaste()}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            {busyAi ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>{busyAi ? 'Architecting...' : 'Preview Blueprint'}</span>
          </button>
        </div>
      </div>

      {/* STEP 3: VISUAL BLUEPRINT PREVIEW & 1-CLICK APPLY */}
      {blueprint && (
        <div className="bento-card p-4 space-y-4 border-emerald-500/30 relative overflow-hidden">
          {burstKey > 0 && (
            <div key={burstKey} className="pointer-events-none fixed bottom-24 right-1/2 z-[90]">
              {CELEBRATION_DOTS.map((d, i) => (
                <span
                  key={i}
                  className="water-particle absolute w-2.5 h-2.5 rounded-full"
                  style={
                    {
                      backgroundColor: d.color,
                      '--tx': d.tx,
                      '--ty': d.ty,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}

          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-emerald-500 text-[#090C12] text-[11px] font-mono font-bold flex items-center justify-center">
                3
              </span>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-white">
                  {blueprint.summary.headline}
                </h3>
                <div className="text-[10px] font-mono text-muted">
                  Anchor: <strong className="text-blue-300">{blueprint.year2027.anchorWord}</strong> ·{' '}
                  {blueprint.year2027.yearlyGoals.length} goals · {totalWeekBlocks} week blocks ·{' '}
                  {blueprint.tasksAndProjects.length} tasks
                </div>
              </div>
            </div>
          </div>

          {blueprint.summary.overloadWarnings.length > 0 && (
            <div className="p-3 rounded-xl bg-amber-500/12 border border-amber-500/35 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Schedule Overload Warnings</span>
              </div>
              {blueprint.summary.overloadWarnings.map((w, i) => (
                <div key={i} className="text-[11px] text-amber-100/90 pl-5">
                  • {w}
                </div>
              ))}
            </div>
          )}

          {/* Tabbed Visual Preview */}
          <div className="flex items-center gap-1 bg-[#090C12] p-1 rounded-xl border border-white/[0.08] overflow-x-auto no-scrollbar">
            {(
              [
                {
                  id: 'goals',
                  label: `2027 (${blueprint.year2027.yearlyGoals.length}g/${totalMilestones}m)`,
                  icon: Compass,
                },
                { id: 'week', label: `Week (${totalWeekBlocks})`, icon: CalendarRange },
                {
                  id: 'tasks',
                  label: `Tasks (${blueprint.tasksAndProjects.length}/${totalSubtasks})`,
                  icon: ListTodo,
                },
                {
                  id: 'habits',
                  label: `Habits (${blueprint.habits.length})`,
                  icon: HeartPulse,
                },
                { id: 'map', label: `Map (${totalMapNodes})`, icon: GitFork },
                {
                  id: 'coach',
                  label: `Coach (${blueprint.summary.coachingNotes.length})`,
                  icon: Lightbulb,
                },
              ] as Array<{ id: PreviewTab; label: string; icon: React.FC<{ className?: string }> }>
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPreviewTab(t.id)}
                  className={cn(
                    'px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap flex items-center gap-1 transition-colors',
                    previewTab === t.id ? 'bg-blue-600 text-white' : 'text-muted hover:text-white'
                  )}
                >
                  <Icon className="w-3 h-3" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="max-h-56 overflow-y-auto p-3 rounded-xl bg-[#090C12]/80 border border-white/[0.07] space-y-2.5 text-xs">
            {previewTab === 'goals' && (
              <>
                <div className="text-slate-200">
                  <strong className="text-blue-400">North Star:</strong>{' '}
                  {blueprint.year2027.northStar || '—'}
                </div>
                <div className="grid grid-cols-7 gap-1 text-center font-mono text-[10px]">
                  {Object.entries(blueprint.year2027.lifeWheel).map(([k, v]) => (
                    <div key={k} className="p-1.5 rounded-lg bg-white/[0.04]">
                      <div className="text-muted capitalize">{k}</div>
                      <div className="text-blue-300 font-bold">{v}/10</div>
                    </div>
                  ))}
                </div>
                {blueprint.year2027.yearlyGoals.map((g, i) => (
                  <div key={i} className="p-2.5 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                    <div className="font-semibold text-white">
                      {g.title}{' '}
                      <span className="text-[10px] font-mono text-cyan-300">({g.pillar})</span>
                    </div>
                    <div className="text-[11px] text-muted mt-1 space-y-0.5">
                      {g.quarters.map((q, qi) => (
                        <div key={qi}>
                          <strong className="text-blue-400">{q.quarter}:</strong> {q.milestone}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </>
            )}

            {previewTab === 'week' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {BLUEPRINT_DAY_KEYS.map((day) => {
                  const blocks = blueprint.weeklyTemplate.days[day];
                  return (
                    <div key={day} className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                      <div className="text-[11px] font-mono font-bold text-blue-300 mb-1">
                        {DAY_LABELS[day]} ({blocks.length})
                      </div>
                      {blocks.length === 0 ? (
                        <div className="text-[10px] text-muted italic">Rest / Open</div>
                      ) : (
                        <div className="space-y-1">
                          {blocks.map((b, bi) => (
                            <div key={bi} className="text-[11px] text-slate-200 flex justify-between gap-2">
                              <span className="truncate">{b.title}</span>
                              <span className="font-mono text-muted shrink-0">
                                {b.startTime} · {b.durationMin}m
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {previewTab === 'tasks' && (
              <div className="space-y-2">
                {blueprint.topThreeToday.length > 0 && (
                  <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/25">
                    <div className="text-[10px] font-mono uppercase text-amber-300 mb-1">
                      Top 3 Today
                    </div>
                    {blueprint.topThreeToday.map((t, i) => (
                      <div key={i} className="text-[11px] text-white">
                        {i + 1}. {t}
                      </div>
                    ))}
                  </div>
                )}
                {blueprint.tasksAndProjects.map((t, i) => (
                  <div key={i} className="p-2 rounded-lg bg-white/[0.03] border border-white/[0.05]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-white">{t.title}</span>
                      <span className="text-[10px] font-mono text-blue-300">{t.estimateMin}m</span>
                    </div>
                    {t.subtasks.length > 0 && (
                      <div className="text-[10px] text-muted mt-1">
                        Subtasks: {t.subtasks.join(' · ')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {previewTab === 'habits' && (
              <div className="space-y-2">
                <div className="p-2.5 rounded-lg bg-cyan-500/10 border border-cyan-500/25 flex flex-wrap gap-3 text-[11px] font-mono text-cyan-200">
                  <span className="inline-flex items-center gap-1">
                    <Droplets className="w-3.5 h-3.5" /> {blueprint.targets.waterTargetMl}ml
                  </span>
                  <span>Sleep: {blueprint.targets.sleepTargetHrs}h</span>
                  <span>Move: {blueprint.targets.moveTargetMin}m</span>
                  <span>
                    Read: {blueprint.targets.readingDailyPages}p (
                    {blueprint.targets.readingBookTitle || 'Book'})
                  </span>
                </div>
                {blueprint.habits.map((h, i) => (
                  <div key={i} className="text-[11px] text-slate-200 flex justify-between">
                    <span>• {h.name}</span>
                    <span className="font-mono text-emerald-300">{h.frequency}</span>
                  </div>
                ))}
                {blueprint.avoidanceStreaks.map((s, i) => (
                  <div key={i} className="text-[11px] text-rose-300 flex justify-between">
                    <span>Shield: {s.name}</span>
                    <span className="font-mono">{s.targetDays}d goal</span>
                  </div>
                ))}
              </div>
            )}

            {previewTab === 'map' && (
              <div className="space-y-1.5">
                <div className="font-bold text-blue-300">{blueprint.mindMap.title}</div>
                {blueprint.mindMap.children.map((branch, i) => (
                  <div key={i} className="pl-3 border-l border-blue-500/30 space-y-0.5">
                    <div className="font-semibold text-white">{branch.title}</div>
                    {branch.children.map((leaf, li) => (
                      <div key={li} className="pl-3 text-[11px] text-muted">
                        └ {leaf.title}
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            )}

            {previewTab === 'coach' && (
              <div className="space-y-2">
                {blueprint.summary.coachingNotes.map((note, i) => (
                  <div key={i} className="flex items-start gap-2 text-slate-200">
                    <Zap className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>{note}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Selective Apply Toggles */}
          <div className="space-y-2">
            <div className="text-[10px] font-mono uppercase tracking-wider text-muted">
              Modules to Configure
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
              {[
                { key: 'year2027', label: '2027 Wheel & Goals' },
                { key: 'weekly', label: 'Weekly Schedule' },
                { key: 'todayPlan', label: "Sync Today's Plan" },
                { key: 'tasks', label: 'Tasks & Top 3' },
                { key: 'habitsAndTargets', label: 'Habits & Targets' },
                { key: 'mindMap', label: 'Mind Map' },
              ].map((sec) => {
                const k = sec.key as keyof typeof sections;
                return (
                  <label
                    key={sec.key}
                    className="flex items-center gap-2 p-2 rounded-xl bg-[#090C12]/70 border border-white/[0.08] cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={sections[k]}
                      onChange={(e) => setSections((p) => ({ ...p, [k]: e.target.checked }))}
                      className="rounded border-white/20 bg-transparent text-blue-500"
                    />
                    <span className="text-slate-200 truncate">{sec.label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Merge vs Fresh Rebuild */}
          <div className="grid grid-cols-2 gap-2 bg-[#090C12] p-1 rounded-xl border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setRebuildMode('merge')}
              className={cn(
                'py-2 px-2.5 rounded-lg text-xs font-medium transition-colors',
                rebuildMode === 'merge' ? 'bg-blue-600 text-white' : 'text-muted hover:text-white'
              )}
            >
              Merge with Existing
            </button>
            <button
              type="button"
              onClick={() => setRebuildMode('rebuild')}
              className={cn(
                'py-2 px-2.5 rounded-lg text-xs font-medium transition-colors',
                rebuildMode === 'rebuild'
                  ? 'bg-amber-500/25 border border-amber-500/40 text-amber-200'
                  : 'text-muted hover:text-white'
              )}
            >
              Fresh System Rebuild
            </button>
          </div>
          {rebuildMode === 'rebuild' && (
            <div className="text-[10px] text-amber-300/90 font-mono">
              Replaces active schedule/goals/tasks/map cleanly while keeping Year in Pixels &amp;
              hydration/sleep/focus history intact.
            </div>
          )}

          <button
            type="button"
            onClick={handleApplyBlueprint}
            className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-cyan-500 hover:from-emerald-500 hover:to-cyan-400 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20"
          >
            <Check className="w-4 h-4" />
            <span>Apply Full Blueprint to Life OS</span>
          </button>
        </div>
      )}
    </div>
  );
};
