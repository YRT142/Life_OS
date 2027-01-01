import { useRef, useState, type PointerEvent } from 'react';
import { TactileButton } from '../../components/motion/TactileButton';
import { CursorSpotlightCard } from '../../components/motion/CursorSpotlightCard';
import { useSurface } from '../surface/ThemeScope';
import { arcHours, clampSleep, formatSleep, sleepMax, sleepStep } from './measurements';
import './health.css';

export type SleepPanelProps = { goal?: number; haptic?: boolean } & (
  | { mode: 'preview' }
  | { mode: 'app'; date: string; hours: number | null; onChange: (date: string, hours: number) => void }
);

export function SleepPanel(props: SleepPanelProps) {
  const surface = useSurface();
  const [demo, setDemo] = useState(7.5);
  const hours = props.mode === 'app' ? props.hours : demo;
  const date = props.mode === 'app' ? props.date : undefined;
  function commit(value: number) {
    const next = clampSleep(value);
    if (next === hours) return;
    if (props.mode === 'preview') setDemo(next);
    else props.onChange(props.date, next);
  }
  return <section className="lum health-panel" {...surface} aria-label="Sleep">
    <CursorSpotlightCard>
      <div className="health-body">
        <h2>Sleep</h2>
        {date && <time dateTime={date}>{date}</time>}
        <SleepArcDial key={date} hours={hours} goal={props.goal ?? 8} commit={commit}/>
        <div className="health-actions">
          <TactileButton aria-label="Subtract 15 minutes" disabled={!hours}
            haptic={props.haptic} onClick={() => commit((hours ?? 0) - sleepStep)}>−</TactileButton>
          <input key={date + ':' + hours} aria-label="Hours slept" inputMode="decimal" type="number"
            min={0} max={sleepMax} step={sleepStep} placeholder="Hours" defaultValue={hours ?? ''}
            onKeyDown={event => {
              if (event.key === 'Enter') event.currentTarget.blur();
              if (event.key === 'Escape') {
                event.currentTarget.value = String(hours ?? '');
                event.currentTarget.blur();
              }
            }}
            onBlur={({ currentTarget: field }) => {
              if (Number.isFinite(field.valueAsNumber) && field.valueAsNumber !== hours) {
                const value = clampSleep(field.valueAsNumber);
                field.value = String(value);
                commit(value);
              } else field.value = String(hours ?? '');
            }}/>
          <TactileButton aria-label="Add 15 minutes" disabled={(hours ?? 0) >= sleepMax}
            haptic={props.haptic} onClick={() => commit((hours ?? 0) + sleepStep)}>+</TactileButton>
        </div>
      </div>
    </CursorSpotlightCard>
  </section>;
}

type DialProps = { hours: number | null; goal: number; commit: (value: number) => void };

function SleepArcDial({ hours, goal, commit }: DialProps) {
  const arc = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [draft, setDraft] = useState<number | null>(null);
  const display = draft ?? hours;
  const value = clampSleep(display ?? 0);
  const rotation = `rotate(${180 * value / sleepMax}deg)`;
  const keys: Record<string, number> = {
    ArrowLeft: value - sleepStep, ArrowDown: value - sleepStep,
    ArrowRight: value + sleepStep, ArrowUp: value + sleepStep, Home: 0, End: sleepMax,
  };

  function finish(event: PointerEvent<HTMLDivElement>, save: boolean) {
    const start = drag.current;
    if (!start || start.id !== event.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(start.id)) event.currentTarget.releasePointerCapture(start.id);
    if (save && draft !== null) commit(arcHours(event.clientX - start.x, event.clientY - start.y));
    setDraft(null);
  }

  return <>
    <div className="sleep-arc" ref={arc} data-dragging={draft !== null}>
      <span className="sleep-halo" style={{ opacity: Math.min(1, value / Math.max(goal, 1)) }}/>
      <div className="sleep-mask" aria-hidden>
        <svg viewBox="0 0 200 100">
          <path d="M6 100A94 94 0 0 1 194 100" stroke="var(--muted)" opacity=".26"/>
          <path className="sleep-fill" style={{ transform: rotation }}
            d="M6 100A94 94 0 0 0 194 100" stroke="var(--action)"/>
        </svg>
      </div>
      <div className="sleep-arm" style={{ transform: rotation }}>
        <div className="sleep-grip" role="slider" aria-label="Hours of sleep" tabIndex={0}
          aria-valuemin={0} aria-valuemax={sleepMax} aria-valuenow={value} aria-valuetext={formatSleep(display)}
          onKeyDown={event => {
            if (Object.hasOwnProperty.call(keys, event.key)) {
              event.preventDefault();
              commit(keys[event.key]);
            }
          }}
          onPointerDown={event => {
            if (!event.isPrimary || event.button !== 0 || drag.current) return;
            const rect = arc.current!.getBoundingClientRect();
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { id: event.pointerId, x: rect.left + rect.width / 2, y: rect.bottom };
          }}
          onPointerMove={event => {
            const start = drag.current;
            if (!start || start.id !== event.pointerId) return;
            const next = arcHours(event.clientX - start.x, event.clientY - start.y);
            if (next !== value) setDraft(next);
          }}
          onPointerUp={event => finish(event, true)}
          onPointerCancel={event => finish(event, false)}
          onLostPointerCapture={event => finish(event, false)}
        />
      </div>
    </div>
    <p role="status">{formatSleep(display)}</p>
    <small>Goal {formatSleep(goal)} · 0–12h dial</small>
  </>;
}
