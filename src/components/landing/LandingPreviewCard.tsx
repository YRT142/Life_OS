import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Droplets,
  Flame,
  Moon,
  Plus,
  RotateCcw,
  Sprout,
  Sun,
  Sunrise,
  Sunset,
} from 'lucide-react';
import { soundEffects } from '../../utils/soundEffects';
import { cn } from '../../lib/utils';

type SkyKey = 'sunrise' | 'daylight' | 'golden' | 'night';

interface PopItem {
  id: number;
  label: string;
  slot: 'water' | 'habits';
}

const SKY_OPTIONS: Array<{
  id: SkyKey;
  label: string;
  icon: React.FC<{ className?: string }>;
  gradient: string;
  caption: string;
}> = [
  {
    id: 'sunrise',
    label: 'Sunrise',
    icon: Sunrise,
    gradient: 'linear-gradient(120deg, #32182d 0%, #7d3650 52%, #e69573 100%)',
    caption: 'Calm morning priming · Protect your first 90 minutes',
  },
  {
    id: 'daylight',
    label: 'Daylight',
    icon: Sun,
    gradient: 'linear-gradient(120deg, #0d2b3b 0%, #1d5c6c 52%, #47a396 100%)',
    caption: 'Clear focus window · Deep work block in progress',
  },
  {
    id: 'golden',
    label: 'Golden Hour',
    icon: Sunset,
    gradient: 'linear-gradient(120deg, #2d1610 0%, #7c3b1d 52%, #d9953c 100%)',
    caption: 'Transition smoothly · Wind down open loops gently',
  },
  {
    id: 'night',
    label: 'Night',
    icon: Moon,
    gradient: 'linear-gradient(120deg, #0b0e19 0%, #1c1830 55%, #2a1d32 100%)',
    caption: 'Evening reflection · Lock tomorrow’s Top 3 and rest',
  },
];

const INITIAL_HABITS = [
  { id: 'lh1', label: 'Deep work 90 min', streak: 9, done: true },
  { id: 'lh2', label: 'Move or walk 30 min', streak: 5, done: false },
  { id: 'lh3', label: 'Read 15 pages', streak: 12, done: false },
];

const WHEEL_LABELS = ['Mind', 'Money', 'Family', 'Growth', 'Body', 'Work', 'Love'];
const WHEEL_BASE = [5, 4, 6, 5, 4, 5, 6];

export const LandingPreviewCard: React.FC = () => {
  const [sky, setSky] = useState<SkyKey>('night');
  const [glasses, setGlasses] = useState(4);
  const [habits, setHabits] = useState(INITIAL_HABITS);
  const [bloomId, setBloomId] = useState<string | null>(null);
  const [thirdTab, setThirdTab] = useState<'horizon' | 'sleep'>('horizon');
  const [day, setDay] = useState(142);
  const [sleepHrs, setSleepHrs] = useState(7.5);
  const [pops, setPops] = useState<PopItem[]>([]);
  const popCounterRef = useRef(0);
  const sleepSvgRef = useRef<SVGSVGElement | null>(null);
  const [draggingSleep, setDraggingSleep] = useState(false);

  const activeSky = SKY_OPTIONS.find((s) => s.id === sky) ?? SKY_OPTIONS[3];

  const spawnPop = (slot: PopItem['slot'], label: string) => {
    const id = ++popCounterRef.current;
    setPops((prev) => [...prev.slice(-4), { id, label, slot }]);
    window.setTimeout(() => {
      setPops((prev) => prev.filter((p) => p.id !== id));
    }, 980);
  };

  const handlePourWater = () => {
    soundEffects.playWaterPour();
    if (glasses >= 8) {
      setGlasses(1);
      spawnPop('water', '+5 XP');
      return;
    }
    const next = glasses + 1;
    setGlasses(next);
    spawnPop('water', next === 8 ? '+25 XP Goal!' : '+5 XP');
  };

  const handleToggleHabit = (id: string) => {
    setHabits((prev) =>
      prev.map((h) => {
        if (h.id !== id) return h;
        const nextDone = !h.done;
        if (nextDone) {
          soundEffects.playHabitStreak();
          setBloomId(id);
          spawnPop('habits', '+15 XP');
          window.setTimeout(() => setBloomId((cur) => (cur === id ? null : cur)), 460);
        } else {
          soundEffects.playSoftClick();
        }
        return {
          ...h,
          done: nextDone,
          streak: nextDone ? h.streak + 1 : Math.max(0, h.streak - 1),
        };
      })
    );
  };

  const waterPct = Math.round((glasses / 8) * 100);
  const habitsDone = habits.filter((h) => h.done).length;
  const habitsPct = Math.round((habitsDone / habits.length) * 100);

  // Horizon (Day 1 -> Day 365) polygon & tree stage
  const ratio = (day - 1) / 364;
  const treeStage: 'seed' | 'sapling' | 'canopy' | 'luminous' =
    day >= 260 ? 'luminous' : day >= 145 ? 'canopy' : day >= 45 ? 'sapling' : 'seed';
  const stageLabel =
    treeStage === 'luminous'
      ? 'Full Canopy'
      : treeStage === 'canopy'
        ? 'Thriving'
        : treeStage === 'sapling'
          ? 'Growing'
          : 'Seed';

  const wheelPoly = useMemo(() => {
    const cx = 48;
    const cy = 48;
    const maxR = 34;
    return WHEEL_BASE.map((base, idx) => {
      const target = Math.min(10, base + 4);
      const val = base + (target - base) * ratio;
      const angle = (Math.PI * 2 * idx) / WHEEL_LABELS.length - Math.PI / 2;
      const dist = (val / 10) * maxR;
      return `${(cx + Math.cos(angle) * dist).toFixed(1)},${(cy + Math.sin(angle) * dist).toFixed(1)}`;
    }).join(' ');
  }, [ratio]);

  // Sleep arc math (4h -> 10h)
  const sleepRatio = (sleepHrs - 4) / 6;
  const sleepAngle = Math.PI * (1 - sleepRatio);
  const arcCx = 90;
  const arcCy = 84;
  const arcR = 60;
  const handleX = arcCx + arcR * Math.cos(sleepAngle);
  const handleY = arcCy - arcR * Math.sin(sleepAngle);
  const sleepLabel =
    sleepHrs >= 8 ? 'Rested' : sleepHrs >= 7 ? 'Balanced' : sleepHrs >= 6 ? 'Light' : 'Short';

  const updateSleepFromPointer = (clientX: number, clientY: number) => {
    const svg = sleepSvgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const px = ((clientX - rect.left) / rect.width) * 180;
    const py = ((clientY - rect.top) / rect.height) * 100;
    const rad = Math.atan2(Math.max(0, arcCy - py), px - arcCx);
    const nextRatio = Math.max(0, Math.min(1, 1 - rad / Math.PI));
    const snapped = Math.round((4 + nextRatio * 6) * 2) / 2;
    if (snapped !== sleepHrs) {
      soundEffects.playMechanicalTick();
      setSleepHrs(snapped);
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto">
      <div className="flex items-center justify-center gap-2 mb-3 text-xs lp-mono" style={{ color: 'var(--lp-muted)' }}>
        <span
          className="w-1.5 h-1.5 rounded-full"
          style={{ backgroundColor: 'var(--lp-accent)' }}
        />
        <span>Interactive preview — click to try</span>
      </div>

      <div className="lp-glass rounded-3xl overflow-hidden">
        {/* Atmospheric Sky Preview Banner */}
        <div
          className="relative px-4 sm:px-6 pt-4 pb-5 transition-[background] duration-500 overflow-hidden"
          style={{ background: activeSky.gradient }}
        >
          {/* Stars & Ambient Particles (pointer-events-none) */}
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            {sky === 'night' &&
              [
                { l: '10%', t: '24%', s: 2, d: '0s' },
                { l: '26%', t: '58%', s: 1.5, d: '0.9s' },
                { l: '44%', t: '20%', s: 2.2, d: '0.4s' },
                { l: '63%', t: '38%', s: 1.8, d: '1.5s' },
                { l: '79%', t: '22%', s: 2, d: '1.1s' },
                { l: '91%', t: '62%', s: 1.6, d: '0.6s' },
              ].map((st, idx) => (
                <span
                  key={idx}
                  className="lp-twinkle absolute rounded-full bg-white"
                  style={{
                    left: st.l,
                    top: st.t,
                    width: st.s,
                    height: st.s,
                    animationDelay: st.d,
                  }}
                />
              ))}
            <span
              className="lp-float-particle absolute right-[12%] top-[18%] w-24 h-24 rounded-full blur-2xl opacity-35"
              style={{
                background:
                  sky === 'sunrise'
                    ? '#fde68a'
                    : sky === 'daylight'
                      ? '#bae6fd'
                      : sky === 'golden'
                        ? '#fed7aa'
                        : '#e8a5b8',
              }}
            />
          </div>

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-[11px] lp-mono text-white/75">
                <span className="w-2 h-2 rounded-full bg-emerald-300" />
                <span>Life OS • Today Workspace</span>
              </div>
              <p className="text-sm sm:text-base font-medium text-white mt-0.5">
                {activeSky.caption}
              </p>
            </div>

            {/* 4 Atmosphere Sky Toggle Buttons */}
            <div
              role="group"
              aria-label="Preview atmosphere lighting"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-black/30 backdrop-blur-md border border-white/15 self-start sm:self-auto"
            >
              {SKY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = opt.id === sky;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      soundEffects.playSoftClick();
                      setSky(opt.id);
                    }}
                    className={cn(
                      'px-2.5 py-1.5 rounded-lg text-[11px] lp-mono inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap',
                      active
                        ? 'bg-white text-zinc-950 font-semibold shadow-sm'
                        : 'text-white/75 hover:text-white hover:bg-white/10'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 3 Working Miniature Glass Cards */}
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* MINI CARD 1: Water Glass */}
          <div className="lp-glass-well rounded-2xl p-4 flex flex-col justify-between gap-3 relative overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--lp-text)' }}>
                <Droplets className="w-4 h-4" style={{ color: 'var(--lp-water-deep)' }} />
                Hydration
              </span>
              <span className="text-[11px] lp-mono" style={{ color: 'var(--lp-muted)' }}>
                {glasses} / 8 glasses
              </span>
            </div>

            <div className="flex flex-col items-center justify-center py-1 relative">
              {pops
                .filter((p) => p.slot === 'water')
                .map((p) => (
                  <span
                    key={p.id}
                    className="lp-xp-pop pointer-events-none absolute top-2 left-1/2 z-20 px-2 py-0.5 rounded-full text-[11px] lp-mono font-bold shadow-lg whitespace-nowrap"
                    style={{ background: 'var(--lp-cta-bg)', color: 'var(--lp-cta-ink)' }}
                  >
                    {p.label}
                  </span>
                ))}

              <svg viewBox="0 0 110 120" className="w-24 h-28" aria-label={`Water glass ${waterPct}% full`}>
                <defs>
                  <clipPath id="lp-glass-clip">
                    <path d="M22 14 L88 14 L80 104 Q79 112 71 112 L39 112 Q31 112 30 104 Z" />
                  </clipPath>
                  <linearGradient id="lp-water-grad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--lp-water)" stopOpacity="0.95" />
                    <stop offset="100%" stopColor="var(--lp-water-deep)" stopOpacity="0.92" />
                  </linearGradient>
                </defs>

                {/* Glass Back */}
                <path
                  d="M22 14 L88 14 L80 104 Q79 112 71 112 L39 112 Q31 112 30 104 Z"
                  fill="rgba(255,255,255,0.05)"
                  stroke="rgba(148,163,184,0.45)"
                  strokeWidth="2"
                />

                {/* Animated Liquid Level */}
                <g clipPath="url(#lp-glass-clip)">
                  <g
                    style={{
                      transform: `translateY(${100 - waterPct * 0.88}px)`,
                      transition: 'transform 520ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    <g className="lp-wave-track">
                      <path
                        d="M0 10 Q18 3 36 10 T72 10 T108 10 T144 10 T180 10 T216 10 V140 H0 Z"
                        fill="url(#lp-water-grad)"
                      />
                    </g>
                    <circle cx="44" cy="34" r="2.2" fill="rgba(255,255,255,0.5)" />
                    <circle cx="64" cy="52" r="1.6" fill="rgba(255,255,255,0.45)" />
                  </g>
                </g>

                {/* Glass Highlight */}
                <path d="M31 24 L37 98" stroke="rgba(255,255,255,0.28)" strokeWidth="2.4" strokeLinecap="round" />
                <text
                  x="55"
                  y="70"
                  textAnchor="middle"
                  fontSize="15"
                  fontWeight="700"
                  fill={waterPct >= 45 ? '#062030' : 'currentColor'}
                  className="lp-mono"
                >
                  {waterPct}%
                </text>
              </svg>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePourWater}
                className="lp-btn-primary flex-1 min-h-[40px] rounded-xl text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{glasses >= 8 ? 'Refill glass' : 'Pour a glass'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEffects.playSoftClick();
                  setGlasses(4);
                }}
                aria-label="Reset water demo"
                className="lp-btn-secondary w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* MINI CARD 2: Habits & Bloom */}
          <div className="lp-glass-well rounded-2xl p-4 flex flex-col justify-between gap-3 relative overflow-hidden">
            {pops
              .filter((p) => p.slot === 'habits')
              .map((p) => (
                <span
                  key={p.id}
                  className="lp-xp-pop pointer-events-none absolute top-10 left-1/2 z-20 px-2 py-0.5 rounded-full text-[11px] lp-mono font-bold shadow-lg whitespace-nowrap"
                  style={{ background: 'var(--lp-cta-bg)', color: 'var(--lp-cta-ink)' }}
                >
                  {p.label}
                </span>
              ))}

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--lp-text)' }}>
                <Flame className="w-4 h-4" style={{ color: 'var(--lp-accent-2)' }} />
                Habits &amp; Bloom
              </span>
              <span className="text-[11px] lp-mono font-semibold" style={{ color: 'var(--lp-accent)' }}>
                {habitsPct}% Today
              </span>
            </div>

            <div className="space-y-2 flex-1 flex flex-col justify-center">
              {habits.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => handleToggleHabit(h.id)}
                  className={cn(
                    'w-full flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition-colors cursor-pointer',
                    bloomId === h.id && 'lp-habit-bloom'
                  )}
                  style={{
                    backgroundColor: h.done ? 'var(--lp-accent-soft)' : 'transparent',
                    borderColor: h.done ? 'var(--lp-border-strong)' : 'var(--lp-border)',
                  }}
                >
                  <span
                    className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors"
                    style={{
                      background: h.done ? 'var(--lp-cta-bg)' : 'transparent',
                      border: h.done ? 'none' : '1px solid var(--lp-border-strong)',
                      color: h.done ? 'var(--lp-cta-ink)' : 'transparent',
                    }}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <span
                    className="text-xs font-medium flex-1 truncate"
                    style={{
                      color: h.done ? 'var(--lp-text)' : 'var(--lp-text-2)',
                    }}
                  >
                    {h.label}
                  </span>
                  <span className="text-[10px] lp-mono shrink-0" style={{ color: 'var(--lp-muted)' }}>
                    {h.streak}d
                  </span>
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--lp-border)' }}>
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${habitsPct}%`,
                    background: 'var(--lp-cta-bg)',
                  }}
                />
              </div>
              <div className="text-[10px] lp-mono" style={{ color: 'var(--lp-muted)' }}>
                Tap habits to trigger bloom &amp; XP
              </div>
            </div>
          </div>

          {/* MINI CARD 3: 2027 Horizon + Sleep Arc */}
          <div className="lp-glass-well rounded-2xl p-4 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--lp-text)' }}>
                {thirdTab === 'horizon' ? (
                  <Sprout className="w-4 h-4" style={{ color: 'var(--lp-accent)' }} />
                ) : (
                  <Moon className="w-4 h-4" style={{ color: 'var(--lp-accent-2)' }} />
                )}
                {thirdTab === 'horizon' ? '2027 Growth' : 'Sleep Arc'}
              </span>
              <div
                className="inline-flex p-0.5 rounded-lg border"
                style={{ borderColor: 'var(--lp-border)' }}
              >
                {(['horizon', 'sleep'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      soundEffects.playSoftClick();
                      setThirdTab(t);
                    }}
                    className="px-2 py-0.5 rounded-md text-[10px] lp-mono cursor-pointer transition-colors"
                    style={{
                      backgroundColor: thirdTab === t ? 'var(--lp-accent-soft)' : 'transparent',
                      color: thirdTab === t ? 'var(--lp-accent)' : 'var(--lp-muted)',
                    }}
                  >
                    {t === 'horizon' ? '2027' : 'Sleep'}
                  </button>
                ))}
              </div>
            </div>

            {thirdTab === 'horizon' ? (
              <>
                <div className="flex items-center justify-around py-1">
                  {/* Mini Growing Tree */}
                  <svg viewBox="0 0 80 86" className="w-16 h-16" aria-label={`Growth tree: ${stageLabel}`}>
                    <ellipse cx="40" cy="78" rx="22" ry="4" fill="var(--lp-border)" />
                    <path
                      d="M36 78 Q39 58 40 42 Q41 58 44 78 Z"
                      fill="#7c5d4c"
                      opacity={treeStage === 'seed' ? 0.55 : 0.9}
                    />
                    {treeStage === 'seed' && (
                      <>
                        <path d="M40 60 C32 56 30 48 36 47 C40 47 41 54 40 60 Z" fill="var(--lp-accent)" />
                        <path d="M40 57 C48 53 50 46 44 45 C40 45 39 52 40 57 Z" fill="var(--lp-accent-2)" />
                      </>
                    )}
                    {treeStage === 'sapling' && (
                      <>
                        <circle cx="40" cy="40" r="14" fill="var(--lp-accent)" fillOpacity="0.45" />
                        <circle cx="30" cy="44" r="9" fill="var(--lp-accent)" fillOpacity="0.7" />
                        <circle cx="50" cy="43" r="9" fill="var(--lp-accent-2)" fillOpacity="0.7" />
                      </>
                    )}
                    {(treeStage === 'canopy' || treeStage === 'luminous') && (
                      <>
                        <circle cx="40" cy="34" r={treeStage === 'luminous' ? 25 : 20} fill="var(--lp-accent)" fillOpacity="0.22" />
                        <circle cx="24" cy="40" r="13" fill="var(--lp-accent)" fillOpacity="0.6" />
                        <circle cx="56" cy="39" r="13" fill="var(--lp-accent)" fillOpacity="0.6" />
                        <circle cx="40" cy="27" r={treeStage === 'luminous' ? 18 : 15} fill="var(--lp-accent)" fillOpacity="0.88" />
                        {treeStage === 'luminous' && (
                          <>
                            <circle cx="26" cy="22" r="2.2" fill="var(--lp-accent-2)" className="lp-twinkle" />
                            <circle cx="56" cy="18" r="2" fill="var(--lp-accent-2)" className="lp-twinkle" />
                          </>
                        )}
                      </>
                    )}
                  </svg>

                  {/* Mini Life Wheel Polygon */}
                  <svg viewBox="0 0 96 96" className="w-20 h-20" aria-label="2027 life wheel preview">
                    {[0.5, 1].map((s) => (
                      <polygon
                        key={s}
                        points={WHEEL_LABELS.map((_, idx) => {
                          const a = (Math.PI * 2 * idx) / WHEEL_LABELS.length - Math.PI / 2;
                          return `${(48 + Math.cos(a) * 34 * s).toFixed(1)},${(48 + Math.sin(a) * 34 * s).toFixed(1)}`;
                        }).join(' ')}
                        fill="none"
                        stroke="var(--lp-border)"
                        strokeWidth="1"
                      />
                    ))}
                    <polygon
                      points={wheelPoly}
                      fill="var(--lp-accent-soft)"
                      stroke="var(--lp-accent)"
                      strokeWidth="1.8"
                    />
                  </svg>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] lp-mono">
                    <span style={{ color: 'var(--lp-text)' }}>Day {day}</span>
                    <span style={{ color: 'var(--lp-accent)' }}>{stageLabel}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={365}
                    value={day}
                    aria-label="Preview Day 1 to Day 365 progress"
                    onChange={(e) => {
                      soundEffects.playMechanicalTick();
                      setDay(Number(e.target.value));
                    }}
                    className="lp-slider w-full"
                  />
                  <div className="flex justify-between text-[10px] lp-mono" style={{ color: 'var(--lp-muted)' }}>
                    <span>Day 1</span>
                    <span>Day 365</span>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-center py-1">
                  <svg
                    ref={sleepSvgRef}
                    viewBox="0 0 180 100"
                    className="w-44 h-auto touch-none cursor-pointer overflow-visible"
                    role="slider"
                    aria-label="Sleep hours slider"
                    aria-valuemin={4}
                    aria-valuemax={10}
                    aria-valuenow={sleepHrs}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                        e.preventDefault();
                        setSleepHrs((v) => Math.min(10, v + 0.5));
                      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                        e.preventDefault();
                        setSleepHrs((v) => Math.max(4, v - 0.5));
                      }
                    }}
                    onPointerDown={(e) => {
                      (e.currentTarget as Element).setPointerCapture(e.pointerId);
                      setDraggingSleep(true);
                      updateSleepFromPointer(e.clientX, e.clientY);
                    }}
                    onPointerMove={(e) => {
                      if (!draggingSleep) return;
                      updateSleepFromPointer(e.clientX, e.clientY);
                    }}
                    onPointerUp={() => setDraggingSleep(false)}
                    onPointerCancel={() => setDraggingSleep(false)}
                  >
                    <path
                      d={`M ${arcCx - arcR} ${arcCy} A ${arcR} ${arcR} 0 0 1 ${arcCx + arcR} ${arcCy}`}
                      fill="none"
                      stroke="var(--lp-border)"
                      strokeWidth="10"
                      strokeLinecap="round"
                    />
                    <path
                      d={`M ${arcCx - arcR} ${arcCy} A ${arcR} ${arcR} 0 0 1 ${handleX.toFixed(1)} ${handleY.toFixed(1)}`}
                      fill="none"
                      stroke="var(--lp-accent)"
                      strokeWidth="10"
                      strokeLinecap="round"
                    />
                    <circle
                      cx={handleX}
                      cy={handleY}
                      r={10}
                      fill="var(--lp-card-solid)"
                      stroke="var(--lp-accent)"
                      strokeWidth="2.5"
                    />
                    <text
                      x={arcCx}
                      y={66}
                      textAnchor="middle"
                      fontSize="22"
                      fontWeight="700"
                      fill="var(--lp-text)"
                      className="lp-mono"
                    >
                      {sleepHrs.toFixed(1)}h
                    </text>
                    <text
                      x={arcCx}
                      y={83}
                      textAnchor="middle"
                      fontSize="10"
                      fill="var(--lp-accent)"
                      className="lp-mono"
                    >
                      {sleepLabel}
                    </text>
                  </svg>
                </div>
                <div className="text-[10px] lp-mono text-center" style={{ color: 'var(--lp-muted)' }}>
                  Drag arc · 4h to 10h
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
