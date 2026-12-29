import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Laptop,
  Plane,
  Plus,
  Shield,
  Sparkles,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { Modal } from '../ui/Modal';
import { RollingNumber } from '../RollingNumber';
import { createId } from '../../lib/utils';
import { getLocalDateKey } from '../../utils/dailyRollover';
import { soundEffects } from '../../utils/soundEffects';
import type { BudgetCategory, SavingsJar } from '../../types/lifeos';
import { cn } from '../../lib/utils';

const CATEGORIES: BudgetCategory[] = ['Food', 'Tech', 'Health', 'Travel', 'Learning', 'Other'];

const CATEGORY_COLORS: Record<BudgetCategory, string> = {
  Food: '#F59E0B',
  Tech: '#38BDF8',
  Health: '#22C55E',
  Travel: '#A855F7',
  Learning: '#818CF8',
  Other: '#94A3B8',
};

const JAR_ICON_MAP = {
  shield: Shield,
  laptop: Laptop,
  plane: Plane,
  sparkles: Sparkles,
  target: Target,
};

export const BudgetView: React.FC = () => {
  const { state, dispatch, showToast, triggerXpPopup } = useLifeOS();
  const budget = state.budget ?? {
    currency: 'INR' as const,
    monthlyIncome: 0,
    transactions: [],
    jars: [],
  };

  const symbol = budget.currency === 'USD' ? '$' : '₹';

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txType, setTxType] = useState<'expense' | 'income'>('expense');
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState<BudgetCategory>('Food');

  const [jarModalOpen, setJarModalOpen] = useState(false);
  const [jarName, setJarName] = useState('');
  const [jarTarget, setJarTarget] = useState('25000');
  const [jarColor, setJarColor] = useState('#22C55E');
  const [jarIcon, setJarIcon] = useState<SavingsJar['icon']>('target');

  const [adjustJar, setAdjustJar] = useState<SavingsJar | null>(null);
  const [adjustAmount, setAdjustAmount] = useState('1000');

  const { totalIncome, totalSpent, netBalance, slices } = useMemo(() => {
    const txIncome = budget.transactions
      .filter((t) => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);
    const income = Math.max(budget.monthlyIncome, txIncome);
    const expenses = budget.transactions.filter((t) => t.type === 'expense');
    const spent = expenses.reduce((sum, t) => sum + t.amount, 0);

    const byCat: Record<BudgetCategory, number> = {
      Food: 0,
      Tech: 0,
      Health: 0,
      Travel: 0,
      Learning: 0,
      Other: 0,
    };
    for (const ex of expenses) {
      byCat[ex.category] = (byCat[ex.category] ?? 0) + ex.amount;
    }

    const r = 56;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const computedSlices = CATEGORIES.map((cat) => {
      const val = byCat[cat];
      const frac = spent > 0 ? val / spent : 0;
      const dash = frac * circ;
      const item = {
        cat,
        val,
        pct: Math.round(frac * 100),
        color: CATEGORY_COLORS[cat],
        dash,
        offset,
      };
      offset += dash;
      return item;
    }).filter((s) => s.val > 0);

    return {
      totalIncome: income,
      totalSpent: spent,
      netBalance: income - spent,
      slices: computedSlices,
    };
  }, [budget.monthlyIncome, budget.transactions]);

  const handleAddTx = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(txAmount);
    if (!txTitle.trim() || !Number.isFinite(amount) || amount <= 0) return;
    dispatch({
      type: 'ADD_TRANSACTION',
      tx: {
        id: createId('tx'),
        type: txType,
        amount,
        category: txCategory,
        title: txTitle.trim(),
        date: getLocalDateKey(),
      },
    });
    soundEffects.playSoftClick();
    triggerXpPopup('+5 XP');
    showToast(`Logged ${txType}: ${symbol}${amount.toLocaleString()}`, 'success');
    setTxTitle('');
    setTxAmount('');
    setTxModalOpen(false);
  };

  const handleCreateJar = (e: React.FormEvent) => {
    e.preventDefault();
    const target = Number(jarTarget);
    if (!jarName.trim() || !Number.isFinite(target) || target <= 0) return;
    dispatch({
      type: 'ADD_JAR',
      jar: {
        id: createId('jar'),
        name: jarName.trim(),
        target,
        saved: 0,
        color: jarColor,
        icon: jarIcon,
      },
    });
    soundEffects.playTaskComplete();
    showToast(`Created "${jarName.trim()}" jar`, 'success');
    setJarName('');
    setJarTarget('25000');
    setJarModalOpen(false);
  };

  const handleJarMove = (sign: 1 | -1) => {
    if (!adjustJar) return;
    const amt = Number(adjustAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const delta = amt * sign;
    const nextSaved = Math.max(0, adjustJar.saved + delta);
    const hitGoal = adjustJar.saved < adjustJar.target && nextSaved >= adjustJar.target;
    dispatch({ type: 'UPDATE_JAR_BALANCE', id: adjustJar.id, delta });
    if (hitGoal) {
      soundEffects.playSuccessChord();
      triggerXpPopup('+50 XP Jar Filled!');
      showToast(`${adjustJar.name} reached 100%!`, 'success');
    } else if (sign > 0) {
      soundEffects.playTaskComplete();
      triggerXpPopup(`+10 XP Saved`);
      showToast(`Deposited ${symbol}${amt.toLocaleString()} into ${adjustJar.name}`, 'success');
    } else {
      soundEffects.playSoftClick();
      showToast(`Withdrew ${symbol}${amt.toLocaleString()} from ${adjustJar.name}`, 'info');
    }
    setAdjustJar(null);
  };

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="editorial-serif text-3xl sm:text-4xl text-white flex items-center gap-2.5">
            <Wallet className="w-6 h-6 text-[#22C55E]" />
            <span>Budget &amp; Savings Jars</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Track monthly cashflow, see where spending goes, and fill glass savings jars
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center bg-[#0E1110] p-0.5 rounded-lg border border-white/[0.08]">
            {(['INR', 'USD'] as const).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => dispatch({ type: 'SET_BUDGET_CURRENCY', currency: cur })}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer',
                  budget.currency === cur
                    ? 'bg-[#22C55E] text-[#05120A] font-bold'
                    : 'text-zinc-400 hover:text-white'
                )}
              >
                {cur === 'INR' ? '₹ INR' : '$ USD'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setJarModalOpen(true)}
            className="app-btn-secondary min-h-[40px] px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#22C55E]" />
            <span>New Jar</span>
          </button>

          <button
            type="button"
            onClick={() => setTxModalOpen(true)}
            className="obsidian-btn-primary min-h-[40px] px-3.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log Transaction</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bento-card p-5">
          <div className="text-xs text-zinc-400 flex items-center justify-between">
            <span>Income</span>
            <ArrowDownLeft className="w-4 h-4 text-[#22C55E]" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-[#22C55E] tabular-nums mt-1 inline-flex items-baseline gap-0.5">
            <span>{symbol}</span>
            <RollingNumber value={totalIncome} format={(n) => Math.round(n).toLocaleString()} />
          </div>
        </div>

        <div className="bento-card p-5">
          <div className="text-xs text-zinc-400 flex items-center justify-between">
            <span>Spent</span>
            <ArrowUpRight className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold font-mono text-white tabular-nums mt-1 inline-flex items-baseline gap-0.5">
            <span>{symbol}</span>
            <RollingNumber value={totalSpent} format={(n) => Math.round(n).toLocaleString()} />
          </div>
        </div>

        <div className="bento-card p-5">
          <div className="text-xs text-zinc-400">Net Balance</div>
          <div
            className={cn(
              'text-2xl sm:text-3xl font-bold font-mono tabular-nums mt-1 inline-flex items-baseline gap-0.5',
              netBalance >= 0 ? 'text-white' : 'text-rose-400'
            )}
          >
            <span>{netBalance < 0 ? `-${symbol}` : symbol}</span>
            <RollingNumber
              value={Math.abs(netBalance)}
              format={(n) => Math.round(n).toLocaleString()}
            />
          </div>
        </div>
      </div>

      {/* Visual Glass Savings Jars */}
      <div className="bento-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            Savings Jars
          </h2>
          <span className="text-[11px] font-mono text-zinc-500">Tap any jar to deposit</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {budget.jars.map((jar) => {
            const pct = jar.target > 0 ? Math.min(100, Math.round((jar.saved / jar.target) * 100)) : 0;
            const Icon = JAR_ICON_MAP[jar.icon] ?? Target;
            const isFull = pct >= 100;
            return (
              <div
                key={jar.id}
                className="p-4 rounded-2xl bg-[#0A0C0B] border border-white/[0.08] flex flex-col justify-between gap-3 relative"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border border-white/10"
                      style={{ backgroundColor: `${jar.color}20`, color: jar.color }}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-white truncate">{jar.name}</h3>
                      <span className="text-[10px] font-mono text-zinc-400">
                        {symbol}
                        {jar.saved.toLocaleString()} / {symbol}
                        {jar.target.toLocaleString()}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'DELETE_JAR', id: jar.id })}
                    aria-label={`Delete ${jar.name}`}
                    className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Glass Jar SVG */}
                <div className="flex justify-center py-1">
                  <div className="relative w-28 h-36 rounded-b-[28px] rounded-t-[10px] border-2 border-white/25 bg-white/[0.03] overflow-hidden shadow-inner">
                    {/* Jar lid */}
                    <div className="absolute top-0 inset-x-0 h-3 bg-white/15 border-b border-white/25 z-20" />
                    {/* Liquid fill */}
                    <div
                      className="absolute bottom-0 inset-x-0 transition-[height] duration-500 ease-out"
                      style={{
                        height: `${pct}%`,
                        background: `linear-gradient(180deg, ${jar.color}dd 0%, ${jar.color}99 100%)`,
                      }}
                    >
                      {pct > 8 && (
                        <>
                          <span
                            className="jar-bubble absolute bottom-2 left-4 w-2 h-2 rounded-full bg-white/45"
                            style={{ animationDelay: '0s' }}
                          />
                          <span
                            className="jar-bubble absolute bottom-4 right-5 w-1.5 h-1.5 rounded-full bg-white/55"
                            style={{ animationDelay: '0.8s' }}
                          />
                        </>
                      )}
                    </div>
                    {/* Readout */}
                    <div className="absolute inset-0 flex items-center justify-center z-10 pointer-events-none">
                      <span className="px-2 py-0.5 rounded-full bg-black/45 backdrop-blur-sm font-mono text-xs font-bold text-white">
                        {isFull ? '100%' : `${pct}%`}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAdjustJar(jar);
                    setAdjustAmount('1000');
                  }}
                  className="app-btn-secondary w-full min-h-[38px] text-xs font-mono cursor-pointer"
                >
                  + Deposit / Withdraw
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Breakdown Donut + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="bento-card p-5 lg:col-span-5 flex flex-col items-center">
          <div className="w-full flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Where It Went
            </h2>
            <span className="text-[11px] font-mono text-zinc-500">By category</span>
          </div>

          <div className="relative w-40 h-40 my-2">
            <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
              <circle
                cx="70"
                cy="70"
                r="56"
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="16"
              />
              {slices.map((s) => (
                <circle
                  key={s.cat}
                  cx="70"
                  cy="70"
                  r="56"
                  fill="none"
                  stroke={s.color}
                  strokeWidth="16"
                  strokeDasharray={`${s.dash} ${2 * Math.PI * 56 - s.dash}`}
                  strokeDashoffset={-s.offset}
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[10px] font-mono text-zinc-400">Spent</span>
              <span className="text-sm font-bold font-mono text-white">
                {symbol}
                {totalSpent.toLocaleString()}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 w-full mt-2">
            {slices.length === 0 ? (
              <p className="col-span-2 text-center text-xs text-zinc-500 py-2">
                Log expenses to view breakdown
              </p>
            ) : (
              slices.map((s) => (
                <div
                  key={s.cat}
                  className="flex items-center justify-between text-[11px] font-mono px-2.5 py-1.5 rounded-lg bg-[#0A0C0B] border border-white/[0.06]"
                >
                  <span className="flex items-center gap-1.5 text-zinc-300">
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: s.color }}
                    />
                    {s.cat}
                  </span>
                  <span className="text-white">{s.pct}%</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bento-card p-5 lg:col-span-7 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Recent Transactions
            </h2>
            <span className="text-[11px] font-mono text-zinc-500">
              {budget.transactions.length} entries
            </span>
          </div>

          {budget.transactions.length === 0 ? (
            <p className="text-xs text-zinc-500 py-8 text-center">No transactions logged yet.</p>
          ) : (
            <div className="space-y-1.5 max-h-[320px] overflow-y-auto pr-1">
              {budget.transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#0A0C0B] border border-white/[0.06]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: CATEGORY_COLORS[tx.category] }}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-white truncate">{tx.title}</div>
                      <div className="text-[10px] font-mono text-zinc-500">
                        {tx.category} · {tx.date}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={cn(
                        'font-mono text-xs font-bold tabular-nums',
                        tx.type === 'income' ? 'text-[#22C55E]' : 'text-zinc-200'
                      )}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                      {symbol}
                      {tx.amount.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'DELETE_TRANSACTION', id: tx.id })}
                      aria-label={`Delete ${tx.title}`}
                      className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Transaction Modal */}
      <Modal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        title="Log Transaction"
        subtitle="Record an expense or income item."
      >
        <form onSubmit={handleAddTx} className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2">
            {(['expense', 'income'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTxType(t)}
                className={cn(
                  'py-2 rounded-xl text-xs font-mono uppercase border cursor-pointer',
                  txType === t
                    ? t === 'income'
                      ? 'bg-[#22C55E]/20 border-[#22C55E]/50 text-[#22C55E]'
                      : 'bg-rose-500/20 border-rose-500/50 text-rose-300'
                    : 'bg-[#0A0C0B] border-white/[0.1] text-zinc-400'
                )}
              >
                {t}
              </button>
            ))}
          </div>
          <input
            type="text"
            required
            value={txTitle}
            onChange={(e) => setTxTitle(e.target.value)}
            placeholder="Title (e.g. Groceries, Client Invoice)"
            className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              required
              min={1}
              step="any"
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              placeholder={`Amount (${symbol})`}
              className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm font-mono text-white"
            />
            <select
              value={txCategory}
              onChange={(e) => setTxCategory(e.target.value as BudgetCategory)}
              className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="obsidian-btn-primary w-full min-h-[44px] text-sm cursor-pointer">
            Save Entry
          </button>
        </form>
      </Modal>

      {/* New Jar Modal */}
      <Modal
        open={jarModalOpen}
        onClose={() => setJarModalOpen(false)}
        title="New Savings Jar"
        subtitle="Create a visual goal jar that fills up as you save."
      >
        <form onSubmit={handleCreateJar} className="space-y-3.5">
          <input
            type="text"
            required
            value={jarName}
            onChange={(e) => setJarName(e.target.value)}
            placeholder="e.g. New Camera, Investment Reserve"
            className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
          />
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              required
              min={100}
              value={jarTarget}
              onChange={(e) => setJarTarget(e.target.value)}
              placeholder="Target amount"
              className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm font-mono text-white"
            />
            <select
              value={jarIcon}
              onChange={(e) => setJarIcon(e.target.value as SavingsJar['icon'])}
              className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2 text-base sm:text-sm text-white"
            >
              <option value="target">Target</option>
              <option value="shield">Shield</option>
              <option value="laptop">Tech</option>
              <option value="plane">Travel</option>
              <option value="sparkles">Goal</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            {['#22C55E', '#38BDF8', '#F59E0B', '#A855F7', '#EC4899'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setJarColor(c)}
                className={cn(
                  'w-7 h-7 rounded-lg cursor-pointer',
                  jarColor === c ? 'ring-2 ring-white scale-110' : 'opacity-75'
                )}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <button type="submit" className="obsidian-btn-primary w-full min-h-[44px] text-sm cursor-pointer">
            Create Jar
          </button>
        </form>
      </Modal>

      {/* Deposit / Withdraw Modal */}
      <Modal
        open={Boolean(adjustJar)}
        onClose={() => setAdjustJar(null)}
        title={adjustJar?.name ?? 'Update Jar'}
        subtitle={
          adjustJar
            ? `Saved ${symbol}${adjustJar.saved.toLocaleString()} of ${symbol}${adjustJar.target.toLocaleString()}`
            : undefined
        }
      >
        <div className="space-y-4">
          <input
            type="number"
            min={1}
            value={adjustAmount}
            onChange={(e) => setAdjustAmount(e.target.value)}
            className="w-full bg-[#0A0C0B] border border-white/[0.12] rounded-xl px-3 py-2.5 text-base font-mono text-white"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleJarMove(-1)}
              className="app-btn-secondary min-h-[44px] text-xs font-mono cursor-pointer"
            >
              Withdraw
            </button>
            <button
              type="button"
              onClick={() => handleJarMove(1)}
              className="obsidian-btn-primary min-h-[44px] text-xs font-mono cursor-pointer"
            >
              + Deposit
            </button>
          </div>
        </div>
      </Modal>
    </section>
  );
};
