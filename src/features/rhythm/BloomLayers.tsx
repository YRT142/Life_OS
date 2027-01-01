import { motion, useReducedMotion } from 'motion/react';
import { bloomStage, reward } from './garden';

const spring = { type: 'spring', stiffness: 270, damping: 16, mass: 0.8 } as const;

export function Blossom({ petals = 8 }) {
  return <>
    {Array.from({ length: petals }, (_, i) =>
      <path key={i} transform={`rotate(${360 * i / petals})`} fill="currentColor"
        opacity={i % 2 ? 1 : 0.78} d="M0 2C-13-9-9-24 0-21C9-24 13-9 0 2Z" />)}
    <circle r="7" fill="#ffcd69" /><circle r="4" fill="#fff3bd" />
  </>;
}

type Props = { stage: ReturnType<typeof bloomStage>; animate: boolean; index: number };

export function BloomLayers({ stage, animate, index }: Props) {
  const reduced = useReducedMotion();
  const play = animate && !reduced;
  const open = stage === 'flower';
  const height = open ? 1 : stage === 'bud' ? 0.72 : 0.45;
  return <span className="plant-art">
    <svg viewBox="0 0 104 124" aria-hidden="true">
      <ellipse cx="52" cy="110" rx="38" ry="6" fill="var(--base)" opacity=".4" />
      <g transform="translate(52 96)">
        <motion.g style={{ originX: '50%', originY: '100%' }}
          initial={play ? { scaleY: 0.3 } : false} animate={{ scaleY: height }}
          transition={{ duration: play ? 0.22 : 0 }}>
          <path d="M0 0Q-8-29 0-58" stroke="#62bc91" strokeWidth="4" fill="none" />
          <motion.g initial={play ? { scale: 0 } : false} animate={{ scale: 1 }}
            transition={{ delay: play ? 0.12 : 0, duration: play ? 0.26 : 0 }}>
            <path d="M-3-15Q-28-12-33-37Q-9-38-3-15" fill="#58ba94" />
            <path d="M-3-26Q2-51 28-49Q24-25-3-26" fill="#8cdba2" />
          </motion.g>
        </motion.g>
        <g transform={`translate(0 ${-58 * height})`}>
          {open ? <motion.g initial={play ? { scale: 0.1, rotate: -18 } : false}
            animate={{ scale: 1, rotate: 0 }} transition={{ ...spring, delay: 0.22 }}>
            <Blossom petals={6 + index % 4} />
          </motion.g> : <path d="M0 2Q-14-6 0-19Q14-6 0 2" fill={stage === 'bud' ? 'currentColor' : '#8cdba2'} />}
        </g>
      </g>
      <path d="M31 88H73L67 109Q52 115 37 109Z" fill="#c7785c"/>
      <rect x="28" y="84" width="48" height="9" rx="4" fill="#f7b68a"/>
      <path d="M39 98L45 103L52 98L59 103L65 98" stroke="#ffe2ac" fill="none" strokeWidth="2"/>
    </svg>
    {play && open && <motion.span className="plant-xp" aria-hidden
      initial={{ opacity: 0, y: 0, scale: 0.65 }} animate={{ opacity: [0, 1, 1, 0], scale: 1, y: -32 }}
      transition={{ delay: 0.26, duration: 0.69, scale: { ...spring, delay: 0.26 } }}>
      +{reward} XP
    </motion.span>}
  </span>;
}
