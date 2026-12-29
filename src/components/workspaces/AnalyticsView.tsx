import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  BatteryCharging,
  Check,
  Clock,
  Copy,
  Droplets,
  Flame,
  Sparkles,
  Sprout,
  TrendingUp,
} from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import {
  buildWeeklyAuditPrompt,
  get7DayHydrationSeries,
  getCategoryBreakdown,
  getWeeklyPerformanceReview,
} from '../../lib/analytics';
import { RollingNumber } from '../RollingNumber';
import { SpotlightCard } from '../SpotlightCard';
import { cn } from '../../lib/utils';

export const AnalyticsView: React.FC = () => {
  const { state, dispatch, showToast, openCopilotWithPrompt, setGrowthTreeOpen } = useLifeOS();
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const review = useMemo(() => getWeeklyPerformanceReview(state), [state]);
  const categories = useMemo(() => getCategoryBreakdown(state), [state]);
  const hydrationSeries = useMemo(() => get7DayHydrationSeries(state), [state]);
  const maxCatHours = Math.max(1, ...categories.map((c) => c.hours));

  const totalTaggedEnergyHours = Math.max(0.1, review.chargingHours + review.drainingHours);
  const chargingPct =
    review.chargingHours + review.drainingHours > 0
      ? Math.round((review.chargingHours / totalTaggedEnergyHours) * 100)
      : 0;

  const handleCopyAuditPrompt = async () => {
    const prompt = buildWeeklyAuditPrompt(state);
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      showToast('Weekly audit prompt copied with your real metrics', 'success');
      window.setTimeout(() => setCopiedPrompt(false), 2200);
    } catch {
      showToast('Clipboard blocked — click Review in AI Co-Pilot instead', 'warn');
    }
  };

  return (
    <section className="space-y-4">
      {/* Header & Weekly Audit Prompt Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="editorial-serif text-3xl sm:text-4xl text-white">Weekly Performance Review</h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Strict real-data rollup computed exclusively from your logged sessions, tasks, and shutdown reflections
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setGrowthTreeOpen(true)}
            className="app-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sprout className="w-3.5 h-3.5 text-[#22C55E]" />
            <span>Open Growth Tree</span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyAuditPrompt()}
            className="app-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedPrompt ? (
              <Check className="w-3.5 h-3.5 text-[#22C55E]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>{copiedPrompt ? 'Copied Audit Prompt' : 'Copy Weekly Audit Prompt'}</span>
          </button>

          <button
            type="button"
            onClick={() => openCopilotWithPrompt(buildWeeklyAuditPrompt(state))}
            className="app-btn-primary px-3.5 py-2 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Analyze in AI Co-Pilot</span>
          </button>
        </div>
      </div>

      {/* Top 4 Real-Data KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SpotlightCard tilt className="p-5">
          <div className="text-xs text-zinc-400 mb-1">Habit Consistency (7d)</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#22C55E] inline-flex items-baseline">
            <RollingNumber value={review.habitConsistencyPct} />
            <span>%</span>
          </div>
          <div className="text-[11px] font-mono text-zinc-500 mt-1">
            {state.today.habits.length} tracked habits
          </div>
        </SpotlightCard>

        <SpotlightCard tilt className="p-5">
          <div className="text-xs text-zinc-400 mb-1">Avg Execution Score</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-white inline-flex items-baseline">
            {review.avgExecutionScore !== null ? (
              <>
                <RollingNumber value={review.avgExecutionScore} />
                <span>/10</span>
              </>
            ) : (
              '—'
            )}
          </div>
          <div className="text-[11px] font-mono text-zinc-500 mt-1">
            {review.shutdownHistory.length} shutdown logs
          </div>
        </SpotlightCard>

        <SpotlightCard tilt className="p-5">
          <div className="text-xs text-zinc-400 mb-1">Emotional Energy Wave</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-purple-400 inline-flex items-baseline">
            {review.avgEnergyWave !== null ? (
              <>
                <RollingNumber value={review.avgEnergyWave} />
                <span>/10</span>
              </>
            ) : (
              '—'
            )}
          </div>
          <div className="text-[11px] font-mono text-zinc-500 mt-1">
            Logged in Evening Shutdown
          </div>
        </SpotlightCard>

        <SpotlightCard tilt className="p-5">
          <div className="text-xs text-zinc-400 mb-1">Focus Time Accuracy</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-sky-400 inline-flex items-baseline">
            {review.timeAccuracyPct !== null ? (
              <>
                <RollingNumber value={review.timeAccuracyPct} />
                <span>%</span>
              </>
            ) : (
              '—'
            )}
          </div>
          <div className="text-[11px] font-mono text-zinc-500 mt-1">
            {review.focusTotalMinutes}m across {review.focusSessionsCount} sessions
          </div>
        </SpotlightCard>
      </div>

      {/* Main Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Charging vs Draining Hours Split */}
        <div className="bento-card p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <BatteryCharging className="w-4 h-4 text-[#22C55E]" />
              <h2 className="text-sm font-bold text-white">Charging vs. Draining Energy</h2>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              {review.chargingHours + review.drainingHours > 0 ? `${chargingPct}% charging` : 'No energy tags'}
            </span>
          </div>

          <div className="space-y-2">
            <div className="w-full h-3 rounded-full bg-white/[0.06] overflow-hidden flex">
              {review.chargingHours > 0 && (
                <div
                  className="h-full bg-[#22C55E]"
                  style={{ width: `${chargingPct}%` }}
                />
              )}
              {review.drainingHours > 0 && (
                <div
                  className="h-full bg-amber-400"
                  style={{ width: `${100 - chargingPct}%` }}
                />
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 text-xs font-mono">
              <div className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.06]">
                <div className="text-[#22C55E] font-bold">{review.chargingHours}h</div>
                <div className="text-[10px] text-zinc-500 mt-0.5">Charging</div>
              </div>
              <div className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.06]">
                <div className="text-amber-300 font-bold">{review.drainingHours}h</div>
                <div className="text-[10px] text-zinc-500 mt-0.5">Draining</div>
              </div>
              <div className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.06]">
                <div className="text-zinc-300 font-bold">{review.untaggedHours}h</div>
                <div className="text-[10px] text-zinc-500 mt-0.5">Untagged</div>
              </div>
            </div>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed">
            Tag tasks as Charging or Draining in Tasks, then move draining low-leverage items into Delegate or Replace inside DRIP Matrix.
          </p>
        </div>

        {/* Category Time Breakdown */}
        <div className="bento-card p-6 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#22C55E]" />
              <h2 className="text-sm font-bold text-white">Weekly Time &amp; Task Allocation</h2>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              {review.tasksCompletedCount} done / {review.tasksOpenCount} open
            </span>
          </div>

          <div className="space-y-3">
            {categories.map((cat) => (
              <div key={cat.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-200">{cat.label}</span>
                  <span className="font-mono text-zinc-400 tabular-nums">
                    {cat.hours}h planned · {cat.tasks} tasks
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-opacity"
                    style={{
                      width: `${Math.min(100, (cat.hours / maxCatHours) * 100)}%`,
                      backgroundColor: cat.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Execution vs Emotional Energy Wave History */}
        <div className="bento-card p-6 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#22C55E]" />
              <h2 className="text-sm font-bold text-white">Shutdown Execution &amp; Energy Wave</h2>
            </div>
            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'SET_RHYTHM_STAGE', stage: 'shutdown' });
                dispatch({ type: 'SET_VIEW', view: 'today' });
              }}
              className="text-xs font-mono text-[#22C55E] hover:underline"
            >
              Open Evening Shutdown
            </button>
          </div>

          {review.shutdownHistory.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              Complete your first Evening Shutdown in Today to plot your real execution and emotional energy wave.
            </div>
          ) : (
            <div className="space-y-2.5">
              {review.shutdownHistory.map((item) => (
                <div
                  key={item.date}
                  className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.06] space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-zinc-300">{item.date}</span>
                    <div className="flex items-center gap-3">
                      <span className="text-[#22C55E]">Exec {item.executionScore}/10</span>
                      <span className="text-purple-400">Wave {item.energyWave}/10</span>
                    </div>
                  </div>
                  {(item.win || item.snag) && (
                    <div className="text-xs text-zinc-400 flex flex-col sm:flex-row sm:gap-4">
                      {item.win && (
                        <span>
                          <strong className="text-zinc-200">Win:</strong> {item.win}
                        </span>
                      )}
                      {item.snag && (
                        <span>
                          <strong className="text-zinc-200">Snag:</strong> {item.snag}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Chronic Rollover Detector */}
        <div className="bento-card p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <h2 className="text-sm font-bold text-white">Chronic Rollover Tasks</h2>
            </div>
            <span className="text-xs font-mono text-amber-300">
              {review.chronicRolloverTasks.length} flagged
            </span>
          </div>

          {review.chronicRolloverTasks.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No chronic rollovers. Tasks pushed 2+ times during Evening Shutdown surface here automatically.
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {review.chronicRolloverTasks.map((t) => (
                <div
                  key={t.id}
                  className="p-3 rounded-xl bg-[#0A0C0B] border border-amber-500/25 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-white truncate">{t.text}</div>
                    <div className="text-[10px] font-mono text-amber-300 mt-0.5">
                      Pushed {t.rolloverCount ?? 0}x
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'SET_VIEW', view: 'tasks' })}
                    className="app-btn-secondary px-2.5 py-1 text-[11px] shrink-0"
                  >
                    Triage
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-[#22C55E]" />
              <span>WIP Status</span>
            </span>
            <span
              className={cn(
                'font-mono',
                review.activeProjects.length > 3 ? 'text-amber-300' : 'text-[#22C55E]'
              )}
            >
              {review.activeProjects.length}/3 Active Projects
            </span>
          </div>

          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#22C55E]" />
              <span>Check-ins logged</span>
            </span>
            <span className="font-mono text-zinc-300">{state.today.checkinHistory.length} days</span>
          </div>
        </div>

        {/* 7-Day Real Hydration Trend */}
        <div className="bento-card p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-sky-400" />
              <h2 className="text-sm font-bold text-white">7-Day Hydration Trend</h2>
            </div>
            <span className="text-xs font-mono text-zinc-400 tabular-nums">
              Target{' '}
              {(state.profile.targets.water || 8) *
                (state.profile.targets.waterMlPerGlass || 250)}
              ml/day
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
            {hydrationSeries.map((day) => {
              const barPct = Math.min(
                100,
                Math.round((day.waterMl / Math.max(1, day.targetMl)) * 100)
              );
              return (
                <div key={day.date} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[9px] font-mono text-zinc-400 tabular-nums">
                    {day.waterMl > 0 ? `${Math.round(day.waterMl / 100) / 10}L` : '0'}
                  </span>
                  <div className="w-full max-w-[28px] h-20 rounded-lg bg-[#0A0C0B] border border-white/[0.06] flex items-end overflow-hidden p-0.5">
                    <div
                      className={cn(
                        'w-full rounded-md transition-[height] duration-300',
                        day.met
                          ? 'bg-[#22C55E]'
                          : day.waterMl > 0
                            ? 'bg-sky-400/80'
                            : 'bg-transparent'
                      )}
                      style={{ height: `${Math.max(day.waterMl > 0 ? 12 : 0, barPct)}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-zinc-400">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Skill Tree & Rollover Ledger Snapshot */}
        <div className="bento-card p-6 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#22C55E]" />
              <h2 className="text-sm font-bold text-white">Skill Tree &amp; System Ledger</h2>
            </div>
            <span className="text-xs font-mono text-zinc-400">
              {Object.keys(state.dailyLogs ?? {}).length} days archived
            </span>
          </div>

          <div className="space-y-2.5 max-h-36 overflow-y-auto pr-1">
            {(state.skills ?? []).length === 0 ? (
              <div className="text-xs text-zinc-500 py-6 text-center">
                No skills configured yet. Manage your Skill Tree in 2027 Vision.
              </div>
            ) : (
              (state.skills ?? []).map((sk) => {
                const pct = Math.min(
                  100,
                  Math.round(((sk.xpInLevel ?? 0) / Math.max(1, sk.targetXpForNextLevel || 100)) * 100)
                );
                return (
                  <div key={sk.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-200 font-medium">
                        {sk.name}{' '}
                        <span className="text-[10px] font-mono text-[#22C55E]">Lv {sk.level}</span>
                      </span>
                      <span className="text-[11px] font-mono text-zinc-400 tabular-nums">
                        {sk.xpInLevel ?? 0}/{sk.targetXpForNextLevel} XP · {sk.xp} total
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#22C55E]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
