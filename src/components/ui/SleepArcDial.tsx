import React, { useRef, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { soundEffects } from '../../utils/soundEffects';

interface SleepArcDialProps {
  hours: number;
  onChange: (hours: number) => void;
  targetHours?: number;
}

const MIN_H = 4;
const MAX_H = 10;

export const SleepArcDial: React.FC<SleepArcDialProps> = ({
  hours,
  onChange,
  targetHours = 7.5,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const clamped = Math.max(MIN_H, Math.min(MAX_H, hours || 7.5));
  const ratio = (clamped - MIN_H) / (MAX_H - MIN_H); // 0..1

  const cx = 110;
  const cy = 104;
  const r = 74;

  // Angle from PI (left, 4h) -> 0 (right, 10h)
  const angle = Math.PI * (1 - ratio);
  const thumbX = cx + r * Math.cos(angle);
  const thumbY = cy - r * Math.sin(angle);

  const startX = cx - r;
  const startY = cy;
  const endX = cx + r;
  const endY = cy;

  const arcTrack = `M ${startX} ${startY} A ${r} ${r} 0 0 1 ${endX} ${endY}`;
  const arcActive = `M ${startX} ${startY} A ${r} ${r} 0 0 1 ${thumbX.toFixed(1)} ${thumbY.toFixed(1)}`;

  const qualityLabel =
    clamped >= 8 ? 'Great' : clamped >= 7 ? 'Rested' : clamped >= 6 ? 'Fair' : 'Poor';

  const updateFromPointer = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * 220;
    const py = ((clientY - rect.top) / rect.height) * 124;
    const dx = px - cx;
    const dy = Math.max(0, cy - py);
    const rad = Math.atan2(dy, dx); // 0 (right) -> PI (left)
    const nextRatio = Math.max(0, Math.min(1, 1 - rad / Math.PI));
    const snapped = Math.round((MIN_H + nextRatio * (MAX_H - MIN_H)) * 2) / 2;
    if (snapped !== hours) {
      soundEffects.playMechanicalTick();
      onChange(snapped);
    }
  };

  return (
    <div className="flex flex-col items-center select-none">
      <svg
        ref={svgRef}
        viewBox="0 0 220 124"
        className="w-full max-w-[230px] h-auto touch-none cursor-pointer overflow-visible"
        role="slider"
        aria-label="Sleep duration dial"
        aria-valuemin={MIN_H}
        aria-valuemax={MAX_H}
        aria-valuenow={clamped}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
            e.preventDefault();
            onChange(Math.min(MAX_H, Number((clamped + 0.5).toFixed(1))));
          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
            e.preventDefault();
            onChange(Math.max(MIN_H, Number((clamped - 0.5).toFixed(1))));
          }
        }}
        onPointerDown={(e) => {
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          setDragging(true);
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          updateFromPointer(e.clientX, e.clientY);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        {/* Background track */}
        <path
          d={arcTrack}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="12"
          strokeLinecap="round"
        />

        {/* Active glowing arc */}
        <path
          d={arcActive}
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="12"
          strokeLinecap="round"
          style={{ filter: 'drop-shadow(0 0 10px var(--theme-glow))' }}
        />

        {/* Handle knob */}
        <circle
          cx={thumbX}
          cy={thumbY}
          r={dragging ? 15 : 13}
          fill="var(--color-paper-2)"
          stroke="var(--color-accent)"
          strokeWidth="2.5"
        />
        <g transform={`translate(${thumbX - 6}, ${thumbY - 6})`} className="pointer-events-none">
          {clamped >= targetHours ? (
            <Sun width={12} height={12} color="var(--color-accent)" />
          ) : (
            <Moon width={12} height={12} color="#818CF8" />
          )}
        </g>

        {/* Center Readout */}
        <text
          x={cx}
          y={78}
          textAnchor="middle"
          fill="var(--color-ink)"
          fontSize="28"
          fontWeight="700"
          fontFamily="var(--font-mono)"
        >
          {clamped.toFixed(1)}h
        </text>
        <text
          x={cx}
          y={97}
          textAnchor="middle"
          fill="var(--color-accent)"
          fontSize="11"
          fontWeight="600"
          fontFamily="var(--font-mono)"
        >
          {qualityLabel}
        </text>

        {/* Edge Labels */}
        <text x={startX} y={120} textAnchor="middle" fill="var(--color-muted)" fontSize="10" fontFamily="var(--font-mono)">
          4h · Poor
        </text>
        <text x={endX} y={120} textAnchor="middle" fill="var(--color-muted)" fontSize="10" fontFamily="var(--font-mono)">
          10h · Great
        </text>
      </svg>
    </div>
  );
};
