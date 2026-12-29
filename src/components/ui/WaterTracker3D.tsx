import React, { useState } from 'react';
import { Droplets, Flame, History, Minus, Plus, RotateCcw, Undo2 } from 'lucide-react';
import { useLifeOS } from '../../store/LifeOSContext';
import { WaterVessel } from '../WaterVessel';
import { RollingNumber } from '../RollingNumber';
import { formatTimeShort } from '../../lib/utils';
import { soundEffects } from '../../utils/soundEffects';

export const WaterTracker3D: React.FC = () => {
  const { state, dispatch, showToast, triggerWaterIsland, triggerXpPopup } = useLifeOS();
  const goal = Math.max(1, state.profile.targets.water);
  const mlPerGlass = state.profile.targets.waterMlPerGlass || 250;
  const bottleGlasses = Math.max(1, Math.round(500 / mlPerGlass));
  const current = state.today.water;
  const totalMl = current * mlPerGlass;
  const goalMl = goal * mlPerGlass;

  const [pourNonce, setPourNonce] = useState(0);
  const [showHistory, setShowHistory] = useState(false);

  const handleAdjust = (delta: number, ev?: React.MouseEvent) => {
    const next = Math.max(0, Math.min(goal + 6, current + delta));
    if (next === current) return;
    dispatch({ type: 'UPDATE_WATER', delta });
    if (delta > 0) {
      soundEffects.playWaterPour();
      setPourNonce((n) => n + 1);
      triggerWaterIsland(delta * mlPerGlass, next * mlPerGlass, goalMl);
      triggerXpPopup(`+${delta * 5} XP`, ev?.clientX, ev?.clientY);
      if (current < goal && next >= goal) {
        soundEffects.playSuccessChord();
        showToast('Hydration goal reached! Streak updated.', 'success');
      }
    }
  };

  const handleUndo = () => {
    if (state.today.waterHistory.length === 0) return;
    soundEffects.playSoftClick();
    navigator.vibrate?.(15);
    dispatch({ type: 'UNDO_WATER' });
  };

  const handleReset = () => {
    if (current === 0 && state.today.waterHistory.length === 0) return;
    soundEffects.playSoftClick();
    dispatch({ type: 'RESET_WATER' });
    showToast('Water log reset for today', 'info');
  };

  return (
    <div className="bento-card p-5 flex flex-col justify-between relative overflow-hidden">
      {/* Header */}
      <div className="w-full flex items-center justify-between gap-2 relative z-10">
        <div className="flex items-center gap-2">
          <Droplets className="w-4 h-4 text-sky-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white">Water</h2>
          {state.today.waterStreak > 0 && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-[10px] font-mono text-sky-300">
              <Flame className="w-2.5 h-2.5 text-amber-400" />
              <RollingNumber value={state.today.waterStreak} />d
            </span>
          )}
        </div>
        <div className="text-right text-xs font-mono font-bold text-sky-400 flex items-center gap-1">
          <RollingNumber value={current} />
          <span>/</span>
          <span>{goal}</span>
        </div>
      </div>

      {/* Signature Pouring Water Carafe + 3D Vessel */}
      <div className="my-2 flex flex-col items-center justify-center relative">
        <WaterVessel
          current={current}
          goal={goal}
          mlPerGlass={mlPerGlass}
          pourTrigger={pourNonce}
        />

        <div className="text-[11px] font-mono text-zinc-400 tabular-nums -mt-1 flex items-center gap-1">
          <RollingNumber value={totalMl} format={(n) => n.toLocaleString()} />
          <span>/</span>
          <span>{goalMl.toLocaleString()} ml</span>
        </div>
      </div>

      {/* Thumb-friendly Action Buttons */}
      <div className="flex flex-col gap-2 w-full relative z-10">
        <div className="flex items-center gap-2 w-full">
          <button
            type="button"
            onClick={(e) => handleAdjust(-1, e)}
            aria-label="Remove one glass of water"
            className="min-w-[44px] min-h-[44px] px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Minus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={(e) => handleAdjust(1, e)}
            aria-label="Add one glass of water"
            className="min-h-[44px] flex-1 py-2 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 font-mono text-xs font-bold flex items-center justify-center gap-1 transition-colors active:scale-[0.98] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>+{mlPerGlass}mL</span>
          </button>
          <button
            type="button"
            onClick={(e) => handleAdjust(bottleGlasses, e)}
            aria-label="Add 500mL bottle of water"
            className="min-h-[44px] px-2.5 py-2 rounded-xl bg-sky-400/15 hover:bg-sky-400/25 border border-sky-400/35 text-sky-300 font-mono text-xs font-bold flex items-center justify-center gap-0.5 transition-colors active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3 h-3" />
            <span>500mL</span>
          </button>
        </div>
        <div className="flex items-center justify-end gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={state.today.waterHistory.length === 0}
            title="Undo last log"
            aria-label="Undo last water log"
            className="min-h-[34px] px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-zinc-400 hover:text-white disabled:opacity-35 inline-flex items-center gap-1 text-[11px] font-mono transition-colors cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEffects.playSoftClick();
              setShowHistory((v) => !v);
            }}
            title="Toggle hydration history"
            aria-label="Toggle hydration history"
            className={`min-h-[34px] px-2.5 rounded-lg border inline-flex items-center gap-1 text-[11px] font-mono transition-colors cursor-pointer ${
              showHistory
                ? 'bg-sky-500/20 border-sky-500/40 text-sky-300'
                : 'bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.08] text-zinc-400 hover:text-white'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Log</span>
          </button>
        </div>
      </div>

      {/* Collapsible Timestamped Log */}
      {showHistory && (
        <div className="mt-3 pt-2.5 border-t border-white/[0.07] space-y-1.5 relative z-10">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-500">
              Intake Log
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="text-[10px] font-mono text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Reset
            </button>
          </div>
          {state.today.waterHistory.length === 0 ? (
            <div className="text-[11px] text-zinc-500 py-1">No drinks logged yet today.</div>
          ) : (
            <div className="max-h-24 overflow-y-auto space-y-1 pr-1">
              {state.today.waterHistory.slice(0, 8).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between text-[10px] font-mono px-2 py-1 rounded-lg bg-[#0A0C0B] border border-white/[0.06]"
                >
                  <span className={entry.amount > 0 ? 'text-sky-300' : 'text-rose-300'}>
                    {entry.amount > 0 ? `+${entry.ml}ml` : `${entry.ml}ml`}
                  </span>
                  <span className="text-zinc-500">{formatTimeShort(entry.timestamp)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
