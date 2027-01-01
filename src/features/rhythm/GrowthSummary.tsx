import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { TactileButton } from '../../components/motion/TactileButton';
import { shiftDateKey } from '../../utils/dailyRollover';
import { Blossom } from './BloomLayers';
import { gardenStats, growth } from './garden';

type Props = { stats: ReturnType<typeof gardenStats>; today: string };

export function GrowthSummary({ stats, today }: Props) {
  const [weeks, setWeeks] = useState(12);
  const reduced = useReducedMotion();
  const { level, progress, target, stage, stageLabel } = growth(stats.xp);
  const scale = { seed: 0.58, sapling: 0.74, canopy: 0.9, luminous: 1 }[stage];
  const flowers = Math.min(24, stats.xp / 15);
  return <div className="garden-summary">
    <svg viewBox="0 0 300 190" role="img" aria-label={stageLabel}>
      <ellipse cx="150" cy="171" rx="95" ry="6" fill="var(--glow)" opacity=".2" />
      <motion.g style={{ transformOrigin: '150px 170px', transformBox: 'view-box' }}
        initial={reduced ? false : { scale: scale * 0.85 }} animate={{ scale }}
        transition={{ duration: reduced ? 0 : 0.6 }}>
        <path fill="var(--action)" d="M100 173Q149 165 141 114Q93 100 79 61Q115 101 142 103L150 30L158 100Q202 82 219 49Q212 88 159 112Q153 166 204 173L162 169L174 180L148 171L120 180L135 169Z"/>
        {[ [81,79], [113,55], [150,39], [189,54], [222,76], [150,80] ].map(([x,y], i) =>
          <g key={i} transform={`translate(${x} ${y})`}>
            <circle r="32" fill="var(--positive)" opacity=".44"/>
            <circle cx="-6" cy="-7" r="22" fill="var(--positive)" opacity=".36"/>
            {Array.from({ length: 4 }, (_, j) => i + j * 6 < flowers &&
              <g key={j} transform={`rotate(${90*j+15*i}) translate(0 -16) scale(.43)`} color={j%2 ? '#ffbaac' : '#fff1cb'}>
                <Blossom petals={5}/>
              </g>)}
          </g>)}
      </motion.g>
    </svg>
    <strong>Level {level} · {stageLabel}</strong>
    <p>{stats.xp} habit XP · {level === 99 ? 'Maximum level' : `${target-progress} XP to level ${level+1}`}</p>
    <div className="garden-track" role="progressbar" aria-label="Level progress" aria-valuenow={progress}
      aria-valuemin={0} aria-valuemax={target}>
      <motion.div initial={reduced ? false : { scaleX: 0 }} animate={{ scaleX: progress / target }}
        transition={{ duration: reduced ? 0 : 0.52 }}/>
    </div>
    <div className="garden-row">{[12,24].map(n =>
      <TactileButton key={n} aria-pressed={weeks === n} onClick={() => setWeeks(n)}>{n} weeks</TactileButton>)}</div>
    <div className="garden-heat" style={{ gridTemplateColumns: `repeat(${weeks}, 1fr)` }}>
      {Array.from({ length: weeks * 7 }, (_, i) => {
        const date = shiftDateKey(today, i + 1 - weeks * 7);
        const count = stats.days.get(date)?.size ?? 0;
        return <span key={date} title={`${date} · ${count} completed`} style={{ opacity: Math.min(1, 0.1 + count * 0.18) }}/>;
      })}
    </div>
    <small>Each square is a day. Brighter days have more check-offs.</small>
  </div>;
}
