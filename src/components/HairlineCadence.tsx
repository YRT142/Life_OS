import React, { useEffect, useRef, useState } from 'react';

interface Vec2 {
  x: number;
  y: number;
}

interface RingSample {
  u: number;
  v: number;
  nu: number;
  nv: number;
}

interface SpringVal {
  x: number;
  v: number;
  t: number;
}

interface ColumnState {
  i: number;
  j: number;
  h0: number;
  ring: RingSample[];
  inner: RingSample[];
  sp: SpringVal;
  drawn: number;
  silD: string;
  crD: string;
}

const NX = 7;
const NY = 3;
const CELLX = 18;
const CELLY = 26;
const FOOTX = 14;
const FOOTY = 20;
const HMAX = 56;
const PB = 5;
const EXTX = NX * CELLX;
const EXTY = NY * CELLY;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const r2 = (n: number) => Math.round(n * 100) / 100;
const rad = (d: number) => (d * Math.PI) / 180;

const falloff = (u: number) =>
  u <= 0
    ? 1
    : u <= 0.42
      ? 1 - (u / 0.42) * 0.68
      : u <= 1
        ? 0.32 - ((u - 0.42) / 0.58) * 0.22
        : 0.1;

function makeCam(azDeg: number, k: number, S: number) {
  const th = rad(azDeg);
  return {
    c: Math.cos(th),
    s: Math.sin(th),
    k,
    S,
    ox: 0,
    oy: 0,
  };
}

type Cam = ReturnType<typeof makeCam>;

function projPt(C: Cam, x: number, y: number, z: number): [number, number] {
  const rx = x * C.c - y * C.s;
  const ry = x * C.s + y * C.c;
  return [C.ox + rx * C.S, C.oy + (ry * C.k - z) * C.S];
}

function unprojGround(C: Cam, sx: number, sy: number): [number, number] {
  const rx = (sx - C.ox) / C.S;
  const ry = (sy - C.oy) / (C.S * C.k);
  return [rx * C.c + ry * C.s, -rx * C.s + ry * C.c];
}

function fitCam(C: Cam, pts: Array<[number, number, number]>, cx: number, cy: number) {
  let x0 = Infinity;
  let x1 = -Infinity;
  let y0 = Infinity;
  let y1 = -Infinity;
  for (const [x, y, z] of pts) {
    const [sx, sy] = projPt(C, x, y, z);
    if (sx < x0) x0 = sx;
    if (sx > x1) x1 = sx;
    if (sy < y0) y0 = sy;
    if (sy > y1) y1 = sy;
  }
  C.ox += cx - (x0 + x1) / 2;
  C.oy += cy - (y0 + y1) / 2;
}

function rrect(u0: number, v0: number, u1: number, v1: number, rInput: number, n = 4): RingSample[] {
  const r = Math.min(rInput, (u1 - u0) / 2, (v1 - v0) / 2);
  const corners: Array<[number, number, number]> = [
    [u1 - r, v1 - r, 0],
    [u0 + r, v1 - r, Math.PI / 2],
    [u0 + r, v0 + r, Math.PI],
    [u1 - r, v0 + r, (Math.PI * 3) / 2],
  ];
  const pts: RingSample[] = [];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((Math.PI / 2) * i) / n;
      const nu = Math.cos(a);
      const nv = Math.sin(a);
      pts.push({ u: cx + r * nu, v: cy + r * nv, nu, nv });
    }
  }
  return pts;
}

function rings(x0: number, y0: number, x1: number, y1: number, r: number, b: number): [RingSample[], RingSample[]] {
  return [rrect(x0, y0, x1, y1, r), rrect(x0 + b, y0 + b, x1 - b, y1 - b, Math.max(0.2, r - b))];
}

function hull(points: Array<[number, number]>): Array<[number, number]> {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Array<[number, number]> = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function polyPath(pts: Array<[number, number]>): string {
  if (pts.length === 0) return '';
  return `M ${pts.map((p) => `${r2(p[0])} ${r2(p[1])}`).join(' L ')} Z`;
}

function openPath(pts: Array<[number, number]>): string {
  if (pts.length === 0) return '';
  return `M ${pts.map((p) => `${r2(p[0])} ${r2(p[1])}`).join(' L ')}`;
}

function runCyclic(ring: RingSample[], keep: (q: RingSample) => boolean): RingSample[] {
  const m = ring.length;
  const f = ring.map(keep);
  const start = f.findIndex((v, i) => v && !f[(i - 1 + m) % m]);
  if (start < 0) return f[0] ? ring : [];
  const out: RingSample[] = [];
  for (let i = 0; i < m; i++) {
    const q = ring[(start + i) % m];
    if (!keep(q)) break;
    out.push(q);
  }
  return out;
}

function buildPrism(
  C: Cam,
  front: (q: RingSample) => boolean,
  ring: RingSample[],
  inner: RingSample[],
  z0: number,
  z1: number
): { sil: string; crease: string } {
  const bot = ring.map((q) => projPt(C, q.u, q.v, z0));
  const top = ring.map((q) => projPt(C, q.u, q.v, z1));
  const sil = polyPath(hull(bot.concat(top)));
  const crPts = runCyclic(inner, front).map((q) => projPt(C, q.u, q.v, z1));
  return { sil, crease: openPath(crPts) };
}

function stepSpring(sp: SpringVal, dt: number): boolean {
  const f = -100 * (sp.x - sp.t) - 18 * sp.v;
  sp.v += f * dt;
  sp.x += sp.v * dt;
  if (Math.abs(sp.x - sp.t) < 0.04 && Math.abs(sp.v) < 0.04) {
    sp.x = sp.t;
    sp.v = 0;
    return false;
  }
  return true;
}

export const HairlineCadence: React.FC = () => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const [radiusFactor, setRadiusFactor] = useState(2.2);
  const [readout, setReadout] = useState('rest');
  const [, setFrameTick] = useState(0);

  const radiusRef = useRef(radiusFactor * 20);
  radiusRef.current = radiusFactor * 20;

  // Initialize deterministic isometric geometry once
  const modelRef = useRef<{
    C: Cam;
    front: (q: RingSample) => boolean;
    plinth: { sil: string; crease: string };
    cols: ColumnState[];
    peak: ColumnState;
    byCell: Map<string, ColumnState>;
    over: Vec2 | null;
    want: ColumnState;
  } | null>(null);

  if (!modelRef.current) {
    const C = makeCam(45, 0.5, 1.56);
    fitCam(
      C,
      [
        [-7, -7, -PB],
        [EXTX + 7, EXTY + 7, -PB],
        [EXTX + 7, -7, -PB],
        [-7, EXTY + 7, -PB],
        [0, 0, HMAX],
      ],
      200,
      166
    );
    const front = (q: RingSample) => {
      const vx = C.s;
      const vy = C.c;
      return q.nu * vx + q.nv * vy > 0;
    };

    const [pr, pi] = rings(-7, -7, EXTX + 7, EXTY + 7, 8, 2.2);
    const plinth = buildPrism(C, front, pr, pi, -PB, 0);

    const cols: ColumnState[] = [];
    for (let s = 0; s <= NX + NY - 2; s++) {
      for (let i = 0; i < NX; i++) {
        const j = s - i;
        if (j < 0 || j >= NY) continue;
        const u = i / (NX - 1);
        const v = j / (NY - 1);
        const h0 =
          6 +
          24 * Math.exp(-((u - 0.32) ** 2 + (v - 0.5) ** 2) / 0.08) +
          14 * Math.exp(-((u - 0.78) ** 2 + (v - 0.25) ** 2) / 0.05);
        const x0 = i * CELLX + (CELLX - FOOTX) / 2;
        const y0 = j * CELLY + (CELLY - FOOTY) / 2;
        const [ring, inner] = rings(x0, y0, x0 + FOOTX, y0 + FOOTY, 2.6, 0.85);
        const initPaths = buildPrism(C, front, ring, inner, 0, h0);
        cols.push({
          i,
          j,
          h0,
          ring,
          inner,
          sp: { x: h0, v: 0, t: h0 },
          drawn: h0,
          silD: initPaths.sil,
          crD: initPaths.crease,
        });
      }
    }

    const peak = cols.reduce((a, b) => (b.h0 > a.h0 ? b : a));
    const byCell = new Map<string, ColumnState>();
    cols.forEach((c) => byCell.set(`${c.i},${c.j}`, c));

    modelRef.current = {
      C,
      front,
      plinth,
      cols,
      peak,
      byCell,
      over: null,
      want: peak,
    };
  }

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);
  const visibleRef = useRef(true);

  const wake = () => {
    if (rafRef.current !== null || !visibleRef.current) return;
    lastTimeRef.current = performance.now();

    const loop = (now: number) => {
      const m = modelRef.current;
      if (!m || !visibleRef.current) {
        rafRef.current = null;
        return;
      }

      const reduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      let moving = false;
      for (const c of m.cols) {
        if (reduced) {
          if (c.sp.x !== c.sp.t) {
            c.sp.x = c.sp.t;
            c.sp.v = 0;
          }
        } else if (stepSpring(c.sp, dt)) {
          moving = true;
        }
        const h = Math.max(0.8, c.sp.x);
        if (h !== c.drawn) {
          c.drawn = h;
          const p = buildPrism(m.C, m.front, c.ring, c.inner, 0, h);
          c.silD = p.sil;
          c.crD = p.crease;
        }
      }

      setFrameTick((t) => (t + 1) % 100000);

      if (moving) {
        rafRef.current = requestAnimationFrame(loop);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(loop);
  };

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        visibleRef.current = Boolean(entries[0]?.isIntersecting);
        if (visibleRef.current) wake();
      },
      { threshold: 0.05 }
    );
    obs.observe(el);
    return () => {
      obs.disconnect();
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const retarget = () => {
    const m = modelRef.current;
    if (!m) return;
    if (m.over) {
      const i = clamp(Math.floor(m.over.x / CELLX), 0, NX - 1);
      const j = clamp(Math.floor(m.over.y / CELLY), 0, NY - 1);
      m.want = m.byCell.get(`${i},${j}`) ?? m.peak;
      setReadout(`day ${i + 1} · ${j + 1}`);
    } else {
      m.want = m.peak;
      setReadout('rest');
    }

    for (const c of m.cols) {
      if (!m.over) {
        c.sp.t = c.h0;
      } else {
        const dx = (c.i + 0.5) * CELLX - m.over.x;
        const dy = (c.j + 0.5) * CELLY - m.over.y;
        c.sp.t = HMAX * falloff(Math.hypot(dx, dy) / radiusRef.current);
      }
    }
    wake();
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    const m = modelRef.current;
    if (!svg || !m) return;
    const rect = svg.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 400;
    const sy = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 320;
    const [wx, wy] = unprojGround(m.C, sx, sy);
    m.over = { x: wx, y: wy };
    retarget();
  };

  const handlePointerLeave = () => {
    const m = modelRef.current;
    if (!m) return;
    m.over = null;
    retarget();
  };

  const m = modelRef.current;
  const activeCol = m.over ? m.want : m.peak;
  const markCx = (activeCol.i + 0.5) * CELLX;
  const markCy = (activeCol.j + 0.5) * CELLY;
  const markH = Math.max(0.8, activeCol.sp.x);

  return (
    <div ref={containerRef} className="flex flex-col gap-3">
      <div className="relative bg-[var(--color-paper)] border border-[var(--color-rule)] p-3 sm:p-4">
        <svg
          ref={svgRef}
          viewBox="0 0 400 320"
          role="img"
          aria-label="Interactive isometric seven-day planner plinth"
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="hl-svg w-full h-auto max-h-[340px] cursor-crosshair select-none touch-none"
        >
          {/* Ground Plinth */}
          <g>
            <path d={m.plinth.sil} className="sil" />
            {m.plinth.crease && <path d={m.plinth.crease} className="nf" />}
          </g>

          {/* 21 Rounded Time-Block Pillars in Painter's Order */}
          {m.cols.map((c) => {
            const isHot = c === activeCol;
            return (
              <g key={`${c.i}-${c.j}`}>
                <path d={c.silD} className={isHot ? 'sil hi' : 'sil'} />
                {c.crD && <path d={c.crD} className="nf" />}
                {c === activeCol && (
                  <g>
                    {[0, 1, 2, 3].map((k) => {
                      const [mx, my] = projPt(
                        m.C,
                        markCx + ((k % 2) - 0.5) * 3.2,
                        markCy + (Math.floor(k / 2) - 0.5) * 3.2,
                        markH
                      );
                      return (
                        <circle
                          key={k}
                          cx={mx}
                          cy={my}
                          r={1.4}
                          className={k === 0 ? 'dot' : 'dot m'}
                        />
                      );
                    })}
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* Hairline Readout + Reach Control */}
        <div className="flex items-center justify-between gap-4 pt-3 mt-2 border-t border-[var(--color-rule)] text-xs text-[var(--color-muted)]">
          <span className="font-mono tabular-nums text-[var(--color-ink-2)]">{readout}</span>
          <label className="flex items-center gap-2.5">
            <span>Reach</span>
            <input
              type="range"
              min={1.3}
              max={3.6}
              step={0.1}
              value={radiusFactor}
              onChange={(e) => {
                const next = Number(e.target.value);
                setRadiusFactor(next);
                radiusRef.current = next * 20;
                if (m.over) retarget();
              }}
              aria-label="Cadence pointer reach"
              className="life-slider w-24"
            />
          </label>
        </div>
      </div>
    </div>
  );
};
