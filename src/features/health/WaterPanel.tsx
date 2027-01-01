import { useEffect, useId, useRef, useState } from 'react';
import { CursorSpotlightCard } from '../../components/motion/CursorSpotlightCard';
import { TactileButton } from '../../components/motion/TactileButton';
import type { WaterLogEntry } from '../../types/lifeos';
import { useSurface } from '../surface/ThemeScope';
import { waterAfter, waterLimit, type WaterAction } from './measurements';
import './health.css';

export type WaterPanelProps = { haptic?: boolean } & (
  | { mode: 'preview' }
  | { mode: 'app'; water: number; goal: number; waterMlPerGlass: number;
      waterHistory: readonly WaterLogEntry[];
      dispatch: (action: WaterAction | { type: 'UNDO_WATER' }) => void }
);

export function WaterPanel(props: WaterPanelProps) {
  const surface = useSurface();
  const [demo, setDemo] = useState(3);
  const app = props.mode === 'app' ? props : null;
  const count = app?.water ?? demo;
  const goal = app?.goal ?? 8;
  const limit = waterLimit(goal, props.mode);
  const pour = { type: 'UPDATE_WATER', delta: 1 } as const;

  function request(action: WaterAction) {
    if (waterAfter(count, limit, action) === count) return;
    if (app) app.dispatch(action);
    else setDemo(previous => waterAfter(previous, limit, action));
  }

  return <section className="lum health-panel" {...surface} aria-label="Hydration">
    <CursorSpotlightCard>
      <div className="health-body">
        <h2>Water</h2>
        <WaterVessel count={count} goal={goal}/>
        <p role="status">{count} of {goal} glasses</p>
        {app && <small>{app.waterMlPerGlass} ml per glass{count > goal && ` · +${count - goal} over goal`}</small>}
        <TactileButton disabled={count >= limit} haptic={props.haptic} onClick={() => request(pour)}>
          + Pour a glass
        </TactileButton>
        <div className="health-actions">
          {app && <TactileButton disabled={!app.waterHistory.length}
            onClick={() => app.dispatch({ type: 'UNDO_WATER' })}>Undo</TactileButton>}
          <TactileButton disabled={count === 0} onClick={() => request({ type: 'RESET_WATER' })}>Reset</TactileButton>
        </div>
        {app && app.waterHistory.length > 0 && <details>
          <summary>Glass history</summary>
          {app.waterHistory.map(entry => <p key={entry.id}>
            {entry.amount > 0 ? '+' : ''}{entry.amount} · {entry.ml} ml
          </p>)}
        </details>}
      </div>
    </CursorSpotlightCard>
  </section>;
}

function WaterVessel({ count, goal }: { count: number; goal: number }) {
  const id = useId();
  const vessel = useRef<SVGSVGElement>(null);
  const previous = useRef(count);
  useEffect(() => {
    const node = vessel.current!;
    let visible = false;
    function update() {
      node.style.setProperty('--wave-state', visible && !document.hidden ? 'running' : 'paused');
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(node);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  useEffect(() => {
    if (count > previous.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      vessel.current?.querySelector('.water-stream')?.animate([
        { transform: 'scaleY(0)', opacity: 0 },
        { transform: 'scaleY(1)', opacity: 1, offset: 0.45 },
        { transform: 'scaleY(1)', opacity: 0 },
      ], 260);
    }
    previous.current = count;
  }, [count]);

  const outline = 'M24 28H136L125 150Q124 162 112 162H48Q36 162 35 150Z';
  const fill = Math.max(0, Math.min(1, count / Math.max(1, goal)));
  return <svg className="water-vessel" ref={vessel} viewBox="0 0 160 180" aria-hidden>
    <defs>
      <clipPath id={id + 'cup'}><path d={outline}/></clipPath>
      <linearGradient id={id + 'liquid'} x2="0" y2="1">
        <stop stopColor="#91f3ff"/><stop offset="1" stopColor="#347bcc"/>
      </linearGradient>
    </defs>
    <ellipse cx="80" cy="166" rx="53" ry="6" fill="var(--glow)" opacity=".18"/>
    <path d={outline} fill="var(--info)" fillOpacity=".1" stroke="var(--info)" strokeWidth="2"/>
    <path className="water-stream" d="M80 2V157" stroke="var(--info)" strokeWidth="7" strokeLinecap="round"/>
    <g clipPath={`url(#${id}cup)`}>
      <g className="water-level" style={{ transform: `scaleY(${fill})` }}>
        <path className="water-wave" fill="var(--info)" opacity=".6" d="M0 36Q40 22 80 36T160 36V165H0Z"/>
        <path className="water-wave" fill={`url(#${id}liquid)`} d="M0 37Q40 50 80 37T160 37V165H0Z"/>
        <g fill="white" opacity=".55">
          <circle cx="60" cy="67" r="4"/><circle cx="70" cy="82" r="2"/><circle cx="106" cy="128" r="3"/>
        </g>
      </g>
    </g>
    <path d="M36 40L44 132" stroke="white" strokeWidth="5" strokeLinecap="round" opacity=".55"/>
    <ellipse cx="80" cy="28" rx="56" ry="5" stroke="var(--info)" fill="none" strokeWidth="2"/>
  </svg>;
}
