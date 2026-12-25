import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Droplets,
  Layers,
  MoveHorizontal,
  ShieldCheck,
  Target,
  Timer,
} from 'lucide-react';
import { soundEffects } from '../utils/soundEffects';

/**
 * Interactive pointer & touch drag-reveal slider comparing fragmented 6-app chaos
 * against Life OS's calm unified command center.
 */
export const ChaosVsClaritySlider: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [splitPct, setSplitPct] = useState(52);
  const [dragging, setDragging] = useState(false);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    const clamped = Math.max(8, Math.min(92, Math.round(pct)));
    if (clamped !== splitPct) {
      if (Math.abs(clamped - splitPct) >= 3) {
        soundEffects.playMechanicalTick();
      }
      setSplitPct(clamped);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400 px-1">
        <span className="text-rose-300">Scattered 6-App Chaos</span>
        <span className="text-zinc-500 hidden sm:inline">Drag hairline divider to compare</span>
        <span className="text-[#22C55E]">Life OS Command Center</span>
      </div>

      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="slider"
        tabIndex={0}
        aria-label="Drag comparison slider between 6-app chaos and Life OS"
        aria-valuemin={8}
        aria-valuemax={92}
        aria-valuenow={splitPct}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            setSplitPct((v) => Math.max(8, v - 5));
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            setSplitPct((v) => Math.min(92, v + 5));
          }
        }}
        style={{ touchAction: 'pan-y' }}
        className="relative h-[300px] sm:h-[260px] rounded-2xl border border-white/[0.1] bg-[#0A0C0B] overflow-hidden select-none cursor-ew-resize"
      >
        {/* UNDERLAY: LIFE OS UNIFIED CLARITY */}
        <div className="absolute inset-0 bg-[#090C0A] p-5 sm:p-7 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E]" />
              <span className="text-xs font-mono uppercase tracking-wider text-[#22C55E] font-semibold">
                One Calm Command Center
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/35 text-[10px] font-mono text-[#22C55E]">
              0 Open Loops
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-[#0E1110] border border-[#22C55E]/25 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Target className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>Locked Top 3</span>
              </div>
              <div className="text-[11px] text-zinc-400">2/3 complete · High leverage only</div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0E1110] border border-sky-500/25 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Droplets className="w-3.5 h-3.5 text-sky-400" />
                <span>Habits &amp; Water</span>
              </div>
              <div className="text-[11px] font-mono text-sky-300">2,000 / 2,000 ml · 14d streak</div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#0E1110] border border-white/[0.1] space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                <Timer className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>Focus Room Ready</span>
              </div>
              <div className="text-[11px] text-zinc-400">Shutdown locks tomorrow at 9pm</div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-zinc-400 border-t border-white/[0.06] pt-3">
            <span className="inline-flex items-center gap-1.5 text-[#22C55E]">
              <ShieldCheck className="w-3.5 h-3.5" />
              Single source of truth from 2027 goals to next 25m
            </span>
            <span className="font-mono text-zinc-500 hidden sm:inline">Startup → Focus → Shutdown</span>
          </div>
        </div>

        {/* OVERLAY CLIPPED BY DRAG: SCATTERED 6-APP CHAOS */}
        <div
          style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
          className="absolute inset-0 bg-[#120D0E] p-5 sm:p-7 flex flex-col justify-between"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-400" />
              <span className="text-xs font-mono uppercase tracking-wider text-rose-300 font-semibold">
                Scattered Tools &amp; Unclosed Tabs
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/35 text-[10px] font-mono text-rose-300">
              19 Overdue
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 opacity-95">
            <div className="p-3 rounded-xl bg-black/55 border border-rose-500/30 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-rose-200">
                <Bell className="w-3.5 h-3.5 text-rose-400" />
                <span>Todo App #1</span>
              </div>
              <div className="text-[11px] font-mono text-rose-300/80">14 overdue items pushed 5x</div>
            </div>

            <div className="p-3 rounded-xl bg-black/55 border border-amber-500/30 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-amber-200">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>Clunky Doc Template</span>
              </div>
              <div className="text-[11px] font-mono text-zinc-400">6 database tabs still broken</div>
            </div>

            <div className="p-3 rounded-xl bg-black/55 border border-white/[0.12] space-y-1 col-span-2 sm:col-span-1">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                <Calendar className="w-3.5 h-3.5 text-zinc-400" />
                <span>Disconnected Calendar</span>
              </div>
              <div className="text-[11px] font-mono text-zinc-500">Calendar never matches list</div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-rose-300/80 border-t border-rose-500/20 pt-3">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 opacity-40" />
              Zero nightly triage — restarting from scratch tomorrow
            </span>
          </div>
        </div>

        {/* VERTICAL LUMINOUS EMERALD HAIRLINE DIVIDER + HANDLE */}
        <div
          aria-hidden="true"
          style={{ left: `${splitPct}%` }}
          className="pointer-events-none absolute top-0 bottom-0 -translate-x-1/2 w-[2px] bg-[#22C55E] shadow-[0_0_18px_rgba(34,197,94,0.85)] z-20"
        >
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-[#0E1110] border-2 border-[#22C55E] shadow-[0_0_20px_rgba(34,197,94,0.5)] flex items-center justify-center">
            <MoveHorizontal className="w-4 h-4 text-[#22C55E]" />
          </div>
        </div>
      </div>
    </div>
  );
};
