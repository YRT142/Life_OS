import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Cloud,
  Download,
  Droplets,
  Flame,
  LogOut,
  Palette,
  RefreshCw,
  Repeat,
  RotateCcw,
  Smartphone,
  Sparkles,
  Timer,
  Trash2,
  Upload,
  Wrench,
} from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { useSync } from '../../store/SyncContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { getCategoryBreakdown, getHabitConsistencyPct } from '../../lib/analytics';
import { getLocalDateKey, shiftDateKey } from '../../utils/dailyRollover';
import { THEMES } from '../../utils/xpSystem';
import { soundEffects } from '../../utils/soundEffects';
import { cn } from '../../lib/utils';
import { Modal } from '../ui/Modal';

export const MeView: React.FC = () => {
  const { state, dispatch, showToast, exportBackup, importBackupFile } = useLifeOS();
  const {
    user,
    isConfigured,
    syncStatus,
    licensePlan,
    lastSyncedAt,
    syncNow,
    signOut,
    setAuthModalOpen,
    updatePassword,
    deleteCloudData,
  } = useSync();

  const [resetOpen, setResetOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [updatingPass, setUpdatingPass] = useState(false);
  const { canInstall, isInstalled, promptInstall } = usePWAInstall();

  const tasksDone =
    state.today.top3.filter((t) => t.done).length +
    state.today.plan.filter((p) => p.done).length +
    state.tasks.filter((t) => t.done).length;
  const activeHabits = state.today.habits.length;
  const bestStreak = state.today.streaks.reduce((max, s) => Math.max(max, s.days), 0);
  const moodEnergy = `${state.today.checkin.mood}/5 · ${state.today.checkin.energy}/5`;
  const habitConsistency = getHabitConsistencyPct(state);
  const categories = useMemo(() => getCategoryBreakdown(state), [state]);
  const maxCatHours = Math.max(1, ...categories.map((c) => c.hours));

  const checkinTrend = state.today.checkinHistory.slice(-7);
  const sleepLogged = state.today.sleep.days.filter((d) => d > 0);
  const sleepAvg = sleepLogged.length
    ? (sleepLogged.reduce((a, b) => a + b, 0) / sleepLogged.length).toFixed(1)
    : '0.0';

  const summaryCards = [
    { label: 'Tasks Completed', val: String(tasksDone), icon: CheckSquare, color: 'text-blue-400' },
    { label: 'Active Habits', val: `${activeHabits} (${habitConsistency}%)`, icon: Repeat, color: 'text-emerald-400' },
    { label: 'Best Streak', val: `${bestStreak}d`, icon: Flame, color: 'text-rose-400' },
    { label: 'Mood & Energy', val: moodEnergy, icon: Activity, color: 'text-amber-400' },
    { label: 'Focus Logged', val: `${state.profile.focusMinutes}m`, icon: Timer, color: 'text-[#22C55E]' },
    {
      label: 'Hydration',
      val: `${state.today.water}/${state.profile.targets.water}`,
      icon: Droplets,
      color: 'text-sky-400',
    },
  ];

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await importBackupFile(file);
    e.target.value = '';
  };

  const handleDeleteAll = async () => {
    if (user) {
      if (!(await deleteCloudData())) return;
    }
    dispatch({ type: 'RESET_CLEAN' });
    setDeleteOpen(false);
    showToast('Account data cleared to clean slate', 'info');
  };

  return (
    <section className="space-y-5">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {summaryCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="bento-card p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] text-muted">{c.label}</span>
                <Icon className={`w-4 h-4 ${c.color}`} />
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white truncate">
                {c.val}
              </div>
            </div>
          );
        })}
      </div>

      {/* Real-Data Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Time Allocation by Category */}
        <div className="bento-card p-5 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white">Weekly Time Allocation</h2>
              <p className="text-[11px] text-muted">Computed live from your Week Calendar blocks</p>
            </div>
            <span className="text-[11px] font-mono text-blue-400">
              {categories.reduce((a, b) => a + b.hours, 0)}h total
            </span>
          </div>
          <div className="space-y-3">
            {categories.map((cat) => (
              <div key={cat.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-200">{cat.label}</span>
                  <span className="font-mono text-muted tabular-nums">
                    {cat.hours}h · {cat.tasks} tasks
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-opacity duration-500"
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

        {/* Mood & Energy Trend (Real Data) */}
        <div className="bento-card p-5 lg:col-span-6 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-bold text-white">Mood &amp; Energy Trend</h2>
              <p className="text-[11px] text-muted">
                Real check-in history · Sleep 7d avg: {sleepAvg}h
              </p>
            </div>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="text-blue-400">● Mood</span>
              <span className="text-emerald-400">● Energy</span>
            </div>
          </div>

          {checkinTrend.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-8 text-xs text-muted italic border border-dashed border-white/[0.08] rounded-xl">
              Log your Daily Check-In on Today to populate this real trend chart.
            </div>
          ) : (
            <svg viewBox="0 0 320 110" className="w-full h-28 overflow-visible" role="img" aria-label="Mood and energy trend chart">
              {[1, 2, 3, 4, 5].map((lvl) => (
                <line
                  key={lvl}
                  x1="0"
                  y1={100 - ((lvl - 1) / 4) * 84}
                  x2="320"
                  y2={100 - ((lvl - 1) / 4) * 84}
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="1"
                />
              ))}
              {checkinTrend.length > 1 && (
                <>
                  <polyline
                    fill="none"
                    stroke="#3B82F6"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={checkinTrend
                      .map((c, i) => {
                        const x = (i / (checkinTrend.length - 1)) * 300 + 10;
                        const y = 100 - ((c.mood - 1) / 4) * 84;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                  <polyline
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={checkinTrend
                      .map((c, i) => {
                        const x = (i / (checkinTrend.length - 1)) * 300 + 10;
                        const y = 100 - ((c.energy - 1) / 4) * 84;
                        return `${x},${y}`;
                      })
                      .join(' ')}
                  />
                </>
              )}
              {checkinTrend.map((c, i) => {
                const x =
                  checkinTrend.length > 1 ? (i / (checkinTrend.length - 1)) * 300 + 10 : 160;
                return (
                  <g key={c.date}>
                    <circle cx={x} cy={100 - ((c.mood - 1) / 4) * 84} r="3.5" fill="#60A5FA" />
                    <circle cx={x} cy={100 - ((c.energy - 1) / 4) * 84} r="3.5" fill="#34D399" />
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Appearance & Themes */}
      <div className="bento-card p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Palette className="w-4 h-4 text-[#22C55E]" />
              <span>Appearance &amp; Themes</span>
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Switch atmospheric palettes instantly across every workspace and modal
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {THEMES.map((t) => {
            const selected = (state.profile.theme ?? 'obsidian') === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  soundEffects.playSoftClick();
                  dispatch({ type: 'SET_PROFILE_THEME', theme: t.id });
                  showToast(`Switched theme to ${t.name}`, 'success');
                }}
                className={cn(
                  'p-3.5 rounded-2xl border text-left transition-all cursor-pointer active:scale-[0.98] flex items-start gap-3',
                  selected
                    ? 'bg-[#22C55E]/12 border-[#22C55E]/40'
                    : 'bg-[#0A0C0B] border-white/[0.08] hover:border-white/[0.18]'
                )}
              >
                <span
                  aria-hidden="true"
                  className="w-7 h-7 rounded-full shrink-0 border mt-0.5"
                  style={{
                    background: `linear-gradient(135deg, ${t.previewAccent} 50%, ${t.previewSecondary} 50%)`,
                    borderColor: selected ? t.previewAccent : 'var(--border-subtle)',
                  }}
                />
                <span className="flex-1 min-w-0">
                  <span className="flex items-center justify-between gap-1">
                    <span className="text-xs font-semibold text-white truncate">{t.name}</span>
                    {selected && <Check className="w-3.5 h-3.5 text-[#22C55E] shrink-0" />}
                  </span>
                  <span className="block text-[10px] text-zinc-400 mt-0.5 leading-snug">
                    {t.subtitle}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Profile + Account & Data */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Profile & Targets */}
        <div className="bento-card p-6 lg:col-span-7 space-y-5">
          <div>
            <h2 className="text-base font-bold text-white">Profile &amp; Daily Targets</h2>
            <p className="text-xs text-muted">
              Changes immediately update your Today dashboard rings and bars
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-muted mb-1.5">Display Name</label>
              <input
                type="text"
                value={state.profile.name}
                onChange={(e) => dispatch({ type: 'UPDATE_PROFILE_NAME', name: e.target.value })}
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3.5 py-2 text-base sm:text-sm text-white focus:outline-none focus:border-[var(--color-focus)]"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1.5">Water Goal (glasses)</label>
              <input
                type="number"
                min={1}
                max={24}
                value={state.profile.targets.water}
                onChange={(e) =>
                  dispatch({ type: 'UPDATE_TARGET', key: 'water', value: Number(e.target.value) })
                }
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3.5 py-2 text-base sm:text-sm font-mono text-white focus:outline-none focus:border-[var(--color-focus)]"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1.5">Reading Goal (pages/day)</label>
              <input
                type="number"
                min={1}
                max={300}
                value={state.profile.targets.reading}
                onChange={(e) =>
                  dispatch({ type: 'UPDATE_TARGET', key: 'reading', value: Number(e.target.value) })
                }
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3.5 py-2 text-base sm:text-sm font-mono text-white focus:outline-none focus:border-[var(--color-focus)]"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1.5">Move Goal (minutes/day)</label>
              <input
                type="number"
                min={5}
                max={300}
                value={state.profile.targets.move}
                onChange={(e) =>
                  dispatch({ type: 'UPDATE_TARGET', key: 'move', value: Number(e.target.value) })
                }
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3.5 py-2 text-base sm:text-sm font-mono text-white focus:outline-none focus:border-[var(--color-focus)]"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1.5">Sleep Goal (hours/night)</label>
              <input
                type="number"
                step={0.5}
                min={4}
                max={12}
                value={state.profile.targets.sleep}
                onChange={(e) =>
                  dispatch({ type: 'UPDATE_TARGET', key: 'sleep', value: Number(e.target.value) })
                }
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3.5 py-2 text-base sm:text-sm font-mono text-white focus:outline-none focus:border-[var(--color-focus)]"
              />
            </div>
            <div>
              <label className="block text-xs text-muted mb-1.5">Glass Size (ml)</label>
              <input
                type="number"
                step={50}
                min={100}
                max={1000}
                value={state.profile.targets.waterMlPerGlass}
                onChange={(e) =>
                  dispatch({
                    type: 'UPDATE_TARGET',
                    key: 'waterMlPerGlass',
                    value: Number(e.target.value),
                  })
                }
                className="w-full bg-canvas border border-[var(--color-rule-2)] rounded-[4px] px-3.5 py-2 text-base sm:text-sm font-mono text-white focus:outline-none focus:border-[var(--color-focus)]"
              />
            </div>
          </div>
        </div>

        {/* Account & Data Management */}
        <div className="bento-card p-6 lg:col-span-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <h2 className="text-base font-bold text-white">Account &amp; Data</h2>

            {/* Account Status Card */}
            <div className="p-3.5 rounded-[4px] bg-canvas border border-[var(--color-rule)] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Cloud className="w-4 h-4 text-[#22C55E] shrink-0" />
                  <span className="text-xs font-medium text-white truncate">
                    {user ? user.email : 'Not Signed In'}
                  </span>
                </div>
                <span className="text-[10px] font-mono uppercase text-emerald-300">
                  {licensePlan ? `${licensePlan} · ${syncStatus}` : syncStatus}
                </span>
              </div>
              {lastSyncedAt && (
                <div className="text-[10px] font-mono text-muted">
                  Last saved: {new Date(lastSyncedAt).toLocaleString()}
                </div>
              )}
              {!isConfigured && (
                <div className="text-[11px] text-amber-300/90">
                  Add Supabase keys in <code>.env</code> to enable cross-device accounts.
                </div>
              )}
              <div className="flex gap-2 pt-1">
                {user ? (
                  <>
                    <button
                      type="button"
                      onClick={() => void syncNow()}
                      className="app-btn-secondary flex-1 py-1.5 px-3 text-xs flex items-center justify-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Save Now
                    </button>
                    <button
                      type="button"
                      onClick={() => void signOut()}
                      className="py-1.5 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-200 text-xs flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      Sign Out
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="app-btn-primary w-full py-1.5 px-3 text-xs"
                  >
                    Sign In to Save Your Progress
                  </button>
                )}
              </div>
            </div>

            {user && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (newPassword.length < 6) {
                    showToast('Password must be at least 6 characters', 'warn');
                    return;
                  }
                  setUpdatingPass(true);
                  const err = await updatePassword(newPassword);
                  setUpdatingPass(false);
                  if (err) {
                    showToast(err, 'error');
                  } else {
                    setNewPassword('');
                  }
                }}
                className="p-3.5 rounded-[4px] bg-canvas border border-[var(--color-rule)] space-y-2"
              >
                <label htmlFor="me-new-password" className="block text-xs text-muted">
                  Set or change account password
                </label>
                <div className="flex gap-2">
                  <input
                    id="me-new-password"
                    type="password"
                    minLength={6}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="flex-1 min-h-[40px] bg-card border border-[var(--color-rule-2)] rounded-[4px] px-3 py-1.5 text-base sm:text-xs text-white focus:outline-none focus:border-[var(--color-focus)]"
                  />
                  <button
                    type="submit"
                    disabled={updatingPass || newPassword.length < 6}
                    className="midnight-btn-secondary px-3 py-1.5 text-xs disabled:opacity-50"
                  >
                    {updatingPass ? 'Saving...' : 'Update'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="space-y-2">
            {canInstall && (
              <button
                type="button"
                onClick={() => void promptInstall()}
                className="midnight-btn-secondary w-full py-2.5 px-4 text-xs flex items-center justify-center gap-2"
              >
                <Smartphone className="w-4 h-4 text-[var(--color-accent)]" />
                <span>Install Life OS App on Device</span>
              </button>
            )}
            {isInstalled && (
              <div className="w-full py-2 px-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 text-xs font-medium flex items-center justify-center gap-2">
                <Smartphone className="w-3.5 h-3.5" />
                <span>Installed as Standalone App</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                dispatch({ type: 'LOAD_SAMPLE_TEMPLATE' });
                showToast('Sample template loaded', 'success');
              }}
              className="w-full py-2 px-4 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Load Sample Template</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={exportBackup}
                className="app-btn-primary py-2 px-3 text-xs flex items-center justify-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export JSON</span>
              </button>

              <label className="py-2 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>Import JSON</span>
                <input type="file" accept=".json" onChange={handleImport} className="hidden" />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                className="py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.1] text-slate-300 text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Clean</span>
              </button>
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="py-2 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Data</span>
              </button>
            </div>
          </div>

          <div className="pt-2 border-t border-white/[0.06] space-y-2">
            <button
              type="button"
              onClick={() => setDiagnosticsOpen((v) => !v)}
              className="w-full flex items-center justify-between text-[11px] font-mono text-zinc-400 hover:text-white transition-colors"
            >
              <span className="inline-flex items-center gap-1.5">
                <Wrench className="w-3 h-3 text-[#22C55E]" />
                <span>System Diagnostics &amp; Rollover Test</span>
              </span>
              {diagnosticsOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
            </button>

            {diagnosticsOpen && (
              <div className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.07] space-y-2.5 text-xs">
                <div className="grid grid-cols-3 gap-2 font-mono text-[10px] text-zinc-400">
                  <div>
                    <div className="text-zinc-500">Active Date</div>
                    <div className="text-white mt-0.5">{state.lastActiveDate || getLocalDateKey()}</div>
                  </div>
                  <div>
                    <div className="text-zinc-500">Daily Archive</div>
                    <div className="text-white mt-0.5">
                      {Object.keys(state.dailyLogs ?? {}).length} days
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-500">XP Ledger</div>
                    <div className="text-[#22C55E] mt-0.5">
                      {Object.keys(state.xpLedger ?? {}).length} entries
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const snapshot = structuredClone(state);
                    const nextDayKey = shiftDateKey(state.lastActiveDate || getLocalDateKey(), 1);
                    dispatch({ type: 'RUN_ROLLOVER', todayKey: nextDayKey, force: true });
                    showToast(`Simulated new-day rollover to ${nextDayKey}`, 'success', {
                      actionLabel: 'Undo Rollover',
                      onAction: () => {
                        dispatch({ type: 'SET_STATE', payload: snapshot, preserveTimestamp: false });
                        showToast('Restored pre-rollover state', 'info');
                      },
                    });
                  }}
                  className="app-btn-secondary w-full py-2 px-3 text-xs font-medium"
                >
                  Test New-Day Rollover
                </button>
              </div>
            )}

            <div className="text-[11px] font-mono text-slate-500">
              Shortcuts: <span className="text-white">1–6</span> switch views ·{' '}
              <span className="text-white">Ctrl+K</span> command palette
            </div>
          </div>
        </div>
      </div>

      {/* Confirm Reset Clean */}
      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset to Clean Slate?"
        subtitle="Clears current items locally while preserving your account."
        maxWidthClass="max-w-sm"
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setResetOpen(false)}
            className="px-3.5 py-2 rounded-xl bg-white/[0.06] text-xs text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              dispatch({ type: 'RESET_CLEAN' });
              setResetOpen(false);
              showToast('Reset to clean slate', 'info');
            }}
            className="app-btn-primary px-4 py-2 text-xs"
          >
            Reset Clean
          </button>
        </div>
      </Modal>

      {/* Confirm Delete Account Data */}
      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete All Account Data?"
        subtitle={
          user
            ? 'This deletes your saved personal account data and resets local storage. Export a JSON backup first.'
            : 'This permanently wipes all locally saved Life OS data.'
        }
        maxWidthClass="max-w-sm"
      >
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setDeleteOpen(false)}
            className="px-3.5 py-2 rounded-xl bg-white/[0.06] text-xs text-white"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleDeleteAll()}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white"
          >
            Delete Everything
          </button>
        </div>
      </Modal>
    </section>
  );
};
