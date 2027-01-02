import React, { useMemo, useState } from 'react';
import { BookOpen, CheckSquare, Flame, HeartPulse, Sprout } from 'lucide-react';
import { InteractiveModal } from './motion/InteractiveModal';
import { GrowthTreeCanvas } from '../features/overview/GrowthTreeCanvas';
import { useLifeOS } from '../store/LifeOSContext';
import { buildRhythmHeatmap, calculateLifeXp } from '../utils/xpSystem';
import { cn } from '../lib/utils';

const HEAT_LEVEL_OPACITY = [0.06, 0.25, 0.48, 0.72, 1];

export const GrowthTreeModal: React.FC = () => {
  const { state, growthTreeOpen, setGrowthTreeOpen } = useLifeOS();
  const [weeks, setWeeks] = useState<12 | 24>(12);

  const xp = useMemo(() => calculateLifeXp(state), [state]);
  const heatmap = useMemo(() => buildRhythmHeatmap(state, weeks), [state, weeks]);

  return (
    <InteractiveModal
      open={growthTreeOpen}
      onOpenChange={setGrowthTreeOpen}
      title="Living Growth Tree & XP"
    >
      <div className="space-y-6">
        {/* Tree Hero + Level Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center p-4 rounded-2xl bg-[#0A0C0B] border border-white/[0.08]">
          <div className="sm:col-span-5 flex flex-col items-center justify-center">
            <div className="w-full h-48"><GrowthTreeCanvas xp={xp.totalXp}/></div>
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#22C55E] -mt-2">
              {xp.stageLabel}
            </span>
          </div>

          <div className="sm:col-span-7 space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sprout className="w-5 h-5 text-[#22C55E]" />
                <span className="text-2xl font-bold font-mono text-white tabular-nums">
                  Level {xp.level}
                </span>
              </div>
              <span className="text-xs font-mono text-[#22C55E] tabular-nums">
                {xp.totalXp.toLocaleString()} Total XP
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-mono text-zinc-400">
                <span>Progress to Level {xp.level + 1}</span>
                <span>
                  {xp.xpInLevel} / {xp.xpForNextLevel} XP ({xp.progressPct}%)
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#22C55E] transition-[width] duration-300 shadow-[0_0_16px_var(--theme-glow)]"
                  style={{ width: `${xp.progressPct}%` }}
                />
              </div>
            </div>

            {/* XP Breakdown Grid */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              {[
                { label: 'Tasks XP', val: xp.tasksXp, icon: CheckSquare, color: '#22C55E' },
                { label: 'Habits XP', val: xp.habitsXp, icon: Flame, color: '#F59E0B' },
                { label: 'Reading XP', val: xp.readingXp, icon: BookOpen, color: '#A855F7' },
                { label: 'Hydration XP', val: xp.hydrationXp, icon: HeartPulse, color: '#38BDF8' },
                { label: 'Sleep (tracked only)', val: 0, icon: HeartPulse, color: '#b597ff' },
                { label: 'Movement & focus', val: xp.wellnessXp-xp.hydrationXp, icon: HeartPulse, color: '#38BDF8' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="p-2.5 rounded-xl bg-[#0E1110] border border-white/[0.07] flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                      <Icon className="w-3.5 h-3.5" style={{ color: item.color }} />
                      {item.label}
                    </span>
                    <span className="font-mono text-xs font-bold text-white tabular-nums">
                      {item.val}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 12w / 24w GitHub-Style Rhythm Heatmap */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                Rhythm Heatmap
              </h3>
              <p className="text-[11px] text-zinc-400">
                Real consistency across tasks, habits, hydration, focus &amp; workouts
              </p>
            </div>
            <div className="inline-flex items-center bg-[#0A0C0B] p-0.5 rounded-lg border border-white/[0.08]">
              {([12, 24] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWeeks(w)}
                  className={cn(
                    'px-2.5 py-1 rounded-md text-[11px] font-mono transition-colors cursor-pointer',
                    weeks === w
                      ? 'bg-[#22C55E] text-[#05120A] font-bold'
                      : 'text-zinc-400 hover:text-white'
                  )}
                >
                  {w}w
                </button>
              ))}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.08] overflow-x-auto">
            <div className="grid grid-flow-col grid-rows-7 gap-1 w-max">
              {heatmap.map((cell) => (
                <div
                  key={cell.date}
                  title={`${cell.label} (${cell.date}) · Level ${cell.level}/4`}
                  className="w-3.5 h-3.5 rounded-[3px] border border-white/[0.05] transition-transform hover:scale-125"
                  style={{
                    backgroundColor:
                      cell.level === 0
                        ? 'rgba(255,255,255,0.06)'
                        : 'var(--color-accent)',
                    opacity: cell.level === 0 ? 1 : HEAT_LEVEL_OPACITY[cell.level],
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </InteractiveModal>
  );
};
