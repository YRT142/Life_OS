import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BatteryCharging,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Droplets,
  GitFork,
  Grid2x2,
  Layers,
  Lock,
  Moon,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Sunrise,
  Target,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BUSINESS_CONFIG } from '../config/business';
import { useBillingRegion } from '../context/BillingRegionContext';
import { startRazorpayCheckout } from '../lib/razorpay';
import { startDodoCheckout } from '../lib/dodo';
import { trackPageView, trackViewContent } from '../lib/metaPixel';
import { useSync } from '../store/SyncContext';
import { useLifeOS } from '../store/LifeOSContext';
import { LegalPath, navigateTo } from '../pages/LegalPages';
import { SpotlightCard } from './SpotlightCard';
import { ReactiveDotBackground } from './ReactiveDotBackground';
import { RollingNumber } from './RollingNumber';
import { WaterVessel } from './WaterVessel';
import { TactileCheckbox } from './ui/TactileCheckbox';
import { BillingRegionSwitcher } from './ui/BillingRegionSwitcher';
import { ChaosVsClaritySlider } from './ChaosVsClaritySlider';
import { soundEffects } from '../utils/soundEffects';
import { cn } from '../lib/utils';

type PreviewTabId = 'today_water' | 'daily_rhythm' | 'tasks_drip' | 'vision_2027';

const AUTHORITY_FRAMEWORKS = [
  'Atomic Habits',
  'Getting Things Done',
  'The ONE Thing',
  'Deep Work',
  'Buy Back Your Time',
  'Eisenhower Matrix',
];

interface MetricCardItem {
  value: string;
  countStart: number;
  countEnd: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  title: string;
  detail: string;
}

const METRIC_CARDS: MetricCardItem[] = [
  {
    value: '6',
    countStart: 0,
    countEnd: 6,
    title: 'Unified Workspaces',
    detail: 'Today, Tasks, Week, 2027, Maps, and Analytics',
  },
  {
    value: '18+',
    countStart: 0,
    countEnd: 18,
    suffix: '+',
    title: 'Proven Frameworks',
    detail: 'Built directly into daily workflows',
  },
  {
    value: '₹0/mo',
    countStart: 999,
    countEnd: 0,
    prefix: '₹',
    suffix: '/mo',
    title: 'Extra App Fees',
    detail: 'Zero paid third-party add-ons required',
  },
  {
    value: '< 1s',
    countStart: 2.8,
    countEnd: 0.9,
    decimals: 1,
    suffix: 's',
    title: 'Instant Launch',
    detail: 'Installs directly on Android & Desktop',
  },
];

const AGITATION_CARDS = [
  {
    icon: Layers,
    title: 'Scattered across 6 apps',
    body: 'Tasks live in one list, habits in a second app, goals buried in a doc, and daily blocks never match either.',
  },
  {
    icon: Grid2x2,
    title: 'Bloated Notion templates',
    body: 'Pretty databases that look clean in screenshots but take longer to maintain every morning than the work itself.',
  },
  {
    icon: RotateCcw,
    title: 'No feedback loops',
    body: 'Dragging the same unfinished task forward all week without catching chronic rollovers or estimate optimism.',
  },
  {
    icon: BatteryCharging,
    title: 'Zero energy awareness',
    body: 'Packing draining low-leverage admin into your sharpest morning focus window instead of protecting deep output.',
  },
  {
    icon: Moon,
    title: 'Bedtime overthinking',
    body: 'Ending every night mentally replaying open loops because tomorrow has no locked Top 3 priorities yet.',
  },
  {
    icon: ShieldAlert,
    title: 'Endless monthly fees',
    body: 'Paying recurring monthly charges across separate trackers for features you only use half of.',
  },
];

const OUTCOME_CARDS: Array<{
  title: string;
  icon: React.FC<{ className?: string }>;
  items: Array<{ heading: string; detail: string }>;
}> = [
  {
    title: 'Own Your Daily Rhythm',
    icon: Sunrise,
    items: [
      {
        heading: 'Morning Startup Ritual',
        detail: 'Confirm Weekly Intention, rank your Top 3, and set one win move in 30 seconds.',
      },
      {
        heading: 'Distraction-Free Focus Room',
        detail: 'Single active task timer, subtasks, Brown Noise audio, and tomorrow thought capture.',
      },
      {
        heading: 'Evening Shutdown & Rollover Audit',
        detail: 'Clear open loops, score execution vs. emotional wave, and lock tomorrow.',
      },
    ],
  },
  {
    title: 'Execute on What Matters',
    icon: Target,
    items: [
      {
        heading: '6-View Task Builder',
        detail: 'Switch cleanly between List, Kanban, Eisenhower, DRIP Matrix, Timeline, and Queue.',
      },
      {
        heading: 'DRIP Energy & Leverage Matrix',
        detail: 'Tag tasks as Charging or Draining and sort into Produce, Invest, Replace, Delegate.',
      },
      {
        heading: 'Drag-Resize Weekly Time-Blocking',
        detail: 'Schedule tasks on an interactive grid with conflict alerts and mobile Day swipe.',
      },
    ],
  },
  {
    title: 'Build Habits & Hydration',
    icon: Droplets,
    items: [
      {
        heading: 'Signature 3D Animated Water Vessel',
        detail: 'Interactive glass with pouring carafe physics, wave slosh, ml logs, undo, and haptics.',
      },
      {
        heading: 'Habit Streaks & Activity Rings',
        detail: 'Concentric rings track tasks, habits, and wellness totals live across every tap.',
      },
      {
        heading: 'Sleep, Move & Reading Trackers',
        detail: 'Log weekly sleep curves, daily movement minutes, and book page progress fast.',
      },
    ],
  },
  {
    title: 'Architect Your Entire Year',
    icon: Compass,
    items: [
      {
        heading: '7-Axis 2027 Life Wheel',
        detail: 'Score Mind, Money, Family, Growth, Body, Work, and Love to spot your bottleneck.',
      },
      {
        heading: 'Goal to Quarter to Task Cascade',
        detail: 'Break annual North Star targets into Q1–Q4 milestones and concrete action steps.',
      },
      {
        heading: '365-Day Year in Pixels Heatmap',
        detail: 'Visualize mood and momentum consistency across the entire year at a glance.',
      },
    ],
  },
  {
    title: 'Think Visually',
    icon: GitFork,
    items: [
      {
        heading: 'Infinite Pan & Zoom Mind Map',
        detail: 'Pinch-to-zoom canvas with pointer dragging across complex goals and ideas.',
      },
      {
        heading: 'Radial & Hierarchical Branches',
        detail: 'Drill down into sub-nodes, mark progress, and reset layout geometry with one click.',
      },
      {
        heading: 'Direct Action Hierarchy',
        detail: 'Turn abstract 2027 themes directly into structured daily projects and checklists.',
      },
    ],
  },
  {
    title: 'Plan Faster with AI',
    icon: Sparkles,
    items: [
      {
        heading: 'Daily Voice & Text Co-Pilot',
        detail: 'Speak or type your messy schedule; structured output sorts blocks and tasks fast.',
      },
      {
        heading: 'Copy-Paste Master Year Prompt',
        detail: 'Run a 4-question life audit in ChatGPT, Gemini, or Claude and import in 1 click.',
      },
      {
        heading: 'Overload & Sleep-Math Detection',
        detail: 'Automatically warns when work + commute buffers cut below realistic rest hours.',
      },
    ],
  },
];

interface CascadingLoopItem {
  cadence: string;
  title: string;
  description: string;
  borderCls: string;
  activeBorderCls: string;
  dotCls: string;
  nodeGlowShadow: string;
  badgeCls: string;
}

const CASCADING_LOOPS: CascadingLoopItem[] = [
  {
    cadence: 'SETUP + ANYTIME',
    title: 'Year & Week Master Architect',
    description:
      'Use the built-in 4-question interview prompt or plain-text importer to populate your 2027 Life Wheel, Q1–Q4 milestones, Mon–Sun recurring schedule, habits, and targets at once.',
    borderCls: 'border-purple-500/25',
    activeBorderCls: 'border-purple-400/70',
    dotCls: 'bg-purple-400',
    nodeGlowShadow: '0 0 18px rgba(192, 132, 252, 0.75)',
    badgeCls: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  },
  {
    cadence: 'EVERY MORNING',
    title: 'Morning Startup + Daily Co-Pilot',
    description:
      'Confirm your Weekly Intention, rank your Top 3 priorities, and let the voice/text Co-Pilot arrange today around classes, work, workouts, and buffers.',
    borderCls: 'border-[#22C55E]/25',
    activeBorderCls: 'border-[#22C55E]/75',
    dotCls: 'bg-[#22C55E]',
    nodeGlowShadow: '0 0 18px rgba(34, 197, 94, 0.8)',
    badgeCls: 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30',
  },
  {
    cadence: 'EVERY NIGHT',
    title: 'Evening Shutdown & Rollover Audit',
    description:
      'Triage open loops in 60 seconds, record Execution vs. Emotional Energy scores, lock tomorrow’s Top 3, and automatically flag tasks pushed 2+ times.',
    borderCls: 'border-amber-500/25',
    activeBorderCls: 'border-amber-400/75',
    dotCls: 'bg-amber-400',
    nodeGlowShadow: '0 0 18px rgba(251, 191, 36, 0.75)',
    badgeCls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  {
    cadence: 'EVERY SUNDAY',
    title: 'Real-Data Weekly Performance Review',
    description:
      'Inspect honest habit %, focus time-estimate accuracy, charging vs. draining energy split, and copy your formatted 7-day metrics into a coaching audit prompt.',
    borderCls: 'border-blue-500/25',
    activeBorderCls: 'border-blue-400/75',
    dotCls: 'bg-blue-400',
    nodeGlowShadow: '0 0 18px rgba(96, 165, 250, 0.75)',
    badgeCls: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
  },
];

const FRAMEWORK_INDEX: Array<{
  heading: string;
  rows: Array<{ item: string; source: string }>;
}> = [
  {
    heading: 'CORE PRINCIPLES',
    rows: [
      { item: 'Systems Over Goals', source: 'Atomic Habits' },
      { item: 'Identity Anchors', source: 'James Clear' },
      { item: '3 Active Projects Max', source: 'WIP Guardrail' },
      { item: 'Real-Data Feedback', source: 'Zero Vanity Metrics' },
    ],
  },
  {
    heading: 'GOAL ARCHITECTURE',
    rows: [
      { item: '7-Axis Life Wheel', source: 'Whole-Life Audit' },
      { item: '2027 North Star', source: 'The ONE Thing' },
      { item: 'Q1–Q4 Cascade', source: 'Milestone Tree' },
      { item: 'Year in Pixels', source: '365-Day Heatmap' },
    ],
  },
  {
    heading: 'PRIORITIZATION',
    rows: [
      { item: 'DRIP Matrix', source: 'Buy Back Your Time' },
      { item: 'Charging vs. Draining', source: 'Energy Tagging' },
      { item: 'Eisenhower Quadrants', source: 'Urgent / Important' },
      { item: 'Rollover Alert (2x+)', source: 'Friction Detector' },
    ],
  },
  {
    heading: 'TIME & EXECUTION',
    rows: [
      { item: 'Morning Startup', source: '30-Sec Priming' },
      { item: 'Focus Room + Audio', source: 'Deep Work' },
      { item: 'Time Accuracy %', source: 'Est vs. Actual' },
      { item: 'Weekly Time-Blocking', source: 'Drag & Resize' },
    ],
  },
  {
    heading: 'HABITS & HEALTH',
    rows: [
      { item: 'Triple Activity Rings', source: 'Daily Pulse' },
      { item: '3D Hydration Vessel', source: 'Pour Physics + Log' },
      { item: 'Avoidance Streaks', source: 'Days-Since Meter' },
      { item: 'Sleep & Move Targets', source: 'Biometric Rhythm' },
    ],
  },
  {
    heading: 'CAPTURE & CLARITY',
    rows: [
      { item: 'NLP Brain Dump', source: 'Auto-Sort Inputs' },
      { item: 'Evening Shutdown', source: 'Open Loop Clear' },
      { item: 'Voice AI Co-Pilot', source: 'Gemini Structured' },
      { item: 'Mind Map Canvas', source: 'Spatial Thinking' },
    ],
  },
];

const INCLUSIONS = [
  'All workspaces: Today, Focus Room, Tasks, Week, 2027, Mind Maps & Analytics',
  '3-Stage Guided Daily Rhythm (Startup, Command Center, Evening Shutdown)',
  'Built-in AI Co-Pilot plus Whole-Year Master Prompt Importer',
  '6 Task views including DRIP Matrix, Energy/Leverage & WIP Guardrail',
  'Personal account saving across desktop & Android with offline access',
  'Full JSON export backup & instant PWA installation on mobile',
];

function getFaqItems(
  priceDisplay: string,
  supportEmail: string
): Array<{ question: string; answer: string }> {
  return [
    {
      question: 'How does my account activate after paying?',
      answer:
        'Immediately after checkout verifies your payment, your email is authorized in our paid licenses database. Click Sign In using that exact email via Google, password, or Magic Link to enter your personal workspace.',
    },
    {
      question: 'Does this work smoothly on Android and desktop?',
      answer:
        'Yes. Life OS runs natively in desktop browsers and installs directly from Chrome on Android as a standalone home-screen app with bottom navigation, touch drag-and-drop, offline persistence, and haptic hydration feedback.',
    },
    {
      question: 'Are there any monthly fees or hidden recurring charges?',
      answer: `No. Your ${priceDisplay} payment is a one-time personal lifetime license with zero monthly add-ons or recurring billing.`,
    },
    {
      question: 'Is my personal data isolated and private?',
      answer:
        'Yes. Every record saved to your personal account enforces PostgreSQL Row-Level Security locked strictly to your authenticated user ID, so nobody else can view or alter your schedules, tasks, or journal entries.',
    },
    {
      question: 'What if I enter the wrong email or need a refund?',
      answer: `Contact ${supportEmail} with your Payment ID. Email updates are resolved quickly, and eligible requests within 7 days are refunded to your original payment method in 5–7 business days.`,
    },
  ];
}

const MANIFESTO_TOKENS: Array<{ text: string; emerald?: boolean }> = [
  { text: 'Your' },
  { text: 'brain' },
  { text: 'is' },
  { text: 'for' },
  { text: 'having' },
  { text: 'ideas,' },
  { text: 'not' },
  { text: 'holding' },
  { text: '42', emerald: true },
  { text: 'open', emerald: true },
  { text: 'loops.', emerald: true },
  { text: 'Close', emerald: true },
  { text: 'every', emerald: true },
  { text: 'loop.', emerald: true },
  { text: 'Guard', emerald: true },
  { text: 'your', emerald: true },
  { text: 'energy.', emerald: true },
  { text: 'Execute' },
  { text: 'on' },
  { text: 'one', emerald: true },
  { text: 'calm', emerald: true },
  { text: 'system.', emerald: true },
];

const CARD_EASE: [number, number, number, number] = [0.2, 0.8, 0.2, 1];

const ManifestoWord: React.FC<{
  text: string;
  emerald?: boolean;
  progress: MotionValue<number>;
  start: number;
  end: number;
}> = ({ text, emerald, progress, start, end }) => {
  const prefersReducedMotion = useReducedMotion();
  const targetColor = emerald ? '#22C55E' : '#FAFAFA';
  const color = useTransform(progress, [start, end], ['#2E3330', targetColor]);

  if (prefersReducedMotion) {
    return (
      <>
        <span className="inline-block" style={{ color: targetColor }}>
          {text}
        </span>{' '}
      </>
    );
  }

  return (
    <>
      <motion.span className="inline-block" style={{ color }}>
        {text}
      </motion.span>{' '}
    </>
  );
};

const KineticManifesto: React.FC = () => {
  const containerRef = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start 85%', 'end 45%'],
  });

  const total = MANIFESTO_TOKENS.length;

  return (
    <section
      ref={containerRef}
      id="manifesto"
      className="relative py-20 sm:py-28 px-4 sm:px-8 border-t border-white/[0.06]"
    >
      <div className="max-w-4xl mx-auto text-center space-y-5">
        <div className="text-xs font-mono uppercase tracking-widest text-zinc-500">
          WHY ONE SYSTEM CHANGES EVERYTHING
        </div>
        <p className="obsidian-display text-2xl sm:text-4xl lg:text-[2.75rem] leading-[1.22] tracking-tight">
          {MANIFESTO_TOKENS.map((tok, i) => {
            const start = (i / total) * 0.78;
            const end = start + 0.18;
            return (
              <ManifestoWord
                key={`${tok.text}-${i}`}
                text={tok.text}
                emerald={tok.emerald}
                progress={scrollYProgress}
                start={start}
                end={Math.min(1, end)}
              />
            );
          })}
        </p>
      </div>
    </section>
  );
};

const CountUpMetric: React.FC<{ card: MetricCardItem }> = ({ card }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.2 });
  const prefersReducedMotion = useReducedMotion();
  const [display, setDisplay] = useState(card.value);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (prefersReducedMotion || !inView || hasAnimatedRef.current) return;
    hasAnimatedRef.current = true;
    const startTime = performance.now();
    const duration = 680;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      if (elapsed >= 1) {
        setDisplay(card.value);
        return;
      }
      const current = card.countStart + (card.countEnd - card.countStart) * eased;
      if (card.decimals) {
        setDisplay(`${card.prefix ?? ''}${current.toFixed(card.decimals)}${card.suffix ?? ''}`);
      } else {
        setDisplay(`${card.prefix ?? ''}${Math.round(current)}${card.suffix ?? ''}`);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, prefersReducedMotion, card]);

  return (
    <div ref={ref} className="text-3xl sm:text-4xl font-bold font-mono text-[#22C55E] tabular-nums">
      {display}
    </div>
  );
};

const CascadingLoopRow: React.FC<{ loop: CascadingLoopItem }> = ({ loop }) => {
  const rowRef = useRef<HTMLDivElement | null>(null);
  const inCenter = useInView(rowRef, { margin: '-32% 0px -32% 0px' });
  const prefersReducedMotion = useReducedMotion();
  const isActive = prefersReducedMotion || inCenter;

  return (
    <div ref={rowRef} className="relative">
      <motion.span
        aria-hidden="true"
        animate={prefersReducedMotion ? undefined : { scale: isActive ? 1.15 : 1 }}
        transition={{ duration: 0.22, ease: CARD_EASE }}
        style={{
          boxShadow: isActive ? loop.nodeGlowShadow : 'none',
        }}
        className={cn(
          'absolute -left-[28px] sm:-left-[36px] top-7 w-4 h-4 rounded-full border-2 border-[#070908] z-10 transition-opacity duration-200',
          loop.dotCls,
          isActive ? 'opacity-100' : 'opacity-65'
        )}
      />

      <motion.div
        animate={
          prefersReducedMotion
            ? undefined
            : {
                opacity: isActive ? 1 : 0.82,
                scale: isActive ? 1 : 0.988,
              }
        }
        transition={{ duration: 0.28, ease: CARD_EASE }}
        className={cn(
          'p-6 rounded-2xl bg-[#0E1110] border space-y-2.5 transition-colors duration-200',
          isActive ? loop.activeBorderCls : loop.borderCls
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className={cn('w-2.5 h-2.5 rounded-full', loop.dotCls)} />
            <h3 className="text-base font-bold text-white">{loop.title}</h3>
          </div>
          <span
            className={cn(
              'px-2.5 py-0.5 rounded-full border text-[10px] font-mono uppercase tracking-wider',
              loop.badgeCls
            )}
          >
            {loop.cadence}
          </span>
        </div>
        <p className="text-sm text-zinc-400 leading-relaxed">{loop.description}</p>
      </motion.div>
    </div>
  );
};

export const SalesLanding: React.FC = () => {
  const { setAuthModalOpen } = useSync();
  const { showToast } = useLifeOS();
  const {
    region,
    priceDisplay,
    comparePriceDisplay,
    numericPrice,
    currencyCode,
    paymentBadgeText,
  } = useBillingRegion();
  const prefersReducedMotion = useReducedMotion();
  const faqItems = getFaqItems(priceDisplay, BUSINESS_CONFIG.supportEmail);

  // Interactive Showcase Frame State (zero persistence needed)
  const [previewTab, setPreviewTab] = useState<PreviewTabId>('today_water');
  const [demoWaterGlasses, setDemoWaterGlasses] = useState(5);
  const [demoPourNonce, setDemoPourNonce] = useState(0);
  const [muted, setMuted] = useState(() => soundEffects.isMuted());
  const [demoHabits, setDemoHabits] = useState([
    { id: 'dh1', label: 'Deep Work 90m (Morning)', done: true },
    { id: 'dh2', label: 'Strength & Mobility 45m', done: true },
    { id: 'dh3', label: 'Read 20 Pages Before Bed', done: false },
  ]);
  const [demoRhythm, setDemoRhythm] = useState<'startup' | 'focus' | 'shutdown'>('focus');
  const [demoTimerSec, setDemoTimerSec] = useState(24 * 60 + 18);
  const [demoTimerRunning, setDemoTimerRunning] = useState(false);
  const [demoPushedCount, setDemoPushedCount] = useState(2);
  const [demoWheel, setDemoWheel] = useState({
    Mind: 8,
    Money: 7,
    Family: 8,
    Growth: 9,
    Body: 7,
    Work: 8,
    Love: 7,
  });

  // Checkout State
  const [checkoutEmail, setCheckoutEmail] = useState('');
  const [paying, setPaying] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [paidEmail, setPaidEmail] = useState<string | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [showKeyHint, setShowKeyHint] = useState(false);
  const [showStickyMobileCta, setShowStickyMobileCta] = useState(false);

  const pricingRef = useRef<HTMLElement | null>(null);
  const previewRef = useRef<HTMLElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const spineRef = useRef<HTMLDivElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const viewContentTrackedRef = useRef(false);

  // Scroll Progress Hairline
  const { scrollYProgress } = useScroll();
  const topProgressScaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  // Section 3 Scroll-Driven 3D Perspective Frame
  const { scrollYProgress: frameProgress } = useScroll({
    target: frameRef,
    offset: ['start end', 'center center'],
  });
  const smoothFrameProgress = useSpring(frameProgress, { stiffness: 140, damping: 24 });
  const frameRotateX = useTransform(smoothFrameProgress, [0, 1], [10, 0]);
  const frameScale = useTransform(smoothFrameProgress, [0, 1], [0.94, 1]);
  const frameOpacity = useTransform(smoothFrameProgress, [0, 1], [0.85, 1]);

  // Section 7 Scroll-Filling Vertical Spine
  const { scrollYProgress: spineProgress } = useScroll({
    target: spineRef,
    offset: ['start 70%', 'end 55%'],
  });
  const spineScaleY = useSpring(spineProgress, { stiffness: 160, damping: 28 });

  useEffect(() => {
    trackPageView();
    return soundEffects.subscribe(setMuted);
  }, []);

  useEffect(() => {
    const el = pricingRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !viewContentTrackedRef.current) {
          viewContentTrackedRef.current = true;
          trackViewContent(numericPrice, currencyCode);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [numericPrice, currencyCode]);

  useEffect(() => {
    const onScroll = () => setShowStickyMobileCta(window.scrollY > 440);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!demoTimerRunning) return;
    const id = window.setInterval(() => {
      setDemoTimerSec((s) => (s > 1 ? s - 1 : 25 * 60));
    }, 1000);
    return () => window.clearInterval(id);
  }, [demoTimerRunning]);

  const scrollToPricing = () => {
    soundEffects.playSoftClick();
    pricingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      emailInputRef.current?.focus({ preventScroll: true });
    }, 360);
  };

  const scrollToPreview = () => {
    soundEffects.playSoftClick();
    previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    const trimmed = checkoutEmail.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setCheckoutError('Please enter a valid email address so we can activate your license.');
      emailInputRef.current?.focus();
      return;
    }

    setPaying(true);
    if (region === 'GLOBAL') {
      const res = await startDodoCheckout(trimmed, numericPrice);
      if (!res.ok) {
        setPaying(false);
        if (res.error) setCheckoutError(res.error);
      }
      return;
    }

    const res = await startRazorpayCheckout(trimmed);
    setPaying(false);

    if (!res.ok) {
      if (res.error && res.error !== 'Payment cancelled.') {
        setCheckoutError(res.error);
      }
      return;
    }

    const activatedEmail = res.email ?? trimmed;
    setPaidEmail(activatedEmail);
    soundEffects.playSuccessChord();
    showToast(`License activated for ${activatedEmail}. Sign in to open Life OS.`, 'success');
  };

  // Water glass math
  const waterGoal = 8;
  const waterRatio = Math.min(1, demoWaterGlasses / waterGoal);
  const habitsDoneCount = demoHabits.filter((h) => h.done).length;
  const habitPct = Math.round((habitsDoneCount / demoHabits.length) * 100);
  const waterPct = Math.round(waterRatio * 100);
  const pulseScore = Math.round(habitPct * 0.55 + waterPct * 0.45);
  const ringCirc = (r: number) => 2 * Math.PI * r;

  // Life Wheel polygon math
  const wheelKeys = Object.keys(demoWheel) as Array<keyof typeof demoWheel>;
  const wheelPoints = wheelKeys
    .map((key, idx) => {
      const angle = (Math.PI * 2 * idx) / wheelKeys.length - Math.PI / 2;
      const dist = (demoWheel[key] / 10) * 62;
      return `${95 + Math.cos(angle) * dist},${95 + Math.sin(angle) * dist}`;
    })
    .join(' ');

  return (
    <div className="obsidian-landing-canvas min-h-[100dvh] flex flex-col overflow-x-clip">
      {/* Global Cursor-Reactive HiDPI Obsidian Dot-Matrix Canvas */}
      <ReactiveDotBackground variant="landing" />

      {/* Top 2px Scroll Progress Hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: prefersReducedMotion ? 1 : topProgressScaleX }}
        className="fixed top-0 left-0 right-0 h-[2px] origin-left bg-gradient-to-r from-[#22C55E]/40 via-[#22C55E] to-[#4ADE80] pointer-events-none z-50"
      />

      {/* SECTION 1 — Minimal Sticky Top Nav */}
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#070908]/90 backdrop-blur-md">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <a href="#top" className="flex items-center gap-2 shrink-0 min-w-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-[#22C55E] flex items-center justify-center shrink-0">
              <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#05120A]" />
            </div>
            <span className="text-[13px] sm:text-base font-bold tracking-tight text-white truncate">
              Not Another Planner
            </span>
          </a>

          <nav
            aria-label="Primary landing navigation"
            className="hidden md:flex items-center gap-7 text-sm text-zinc-400"
          >
            <a href="#system" className="hover:text-white transition-colors py-1">
              System
            </a>
            <a href="#workflow" className="hover:text-white transition-colors py-1">
              Workflow
            </a>
            <a href="#frameworks" className="hover:text-white transition-colors py-1">
              Frameworks
            </a>
            <a href="#pricing" className="hover:text-white transition-colors py-1">
              Pricing
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                soundEffects.playSoftClick();
                setAuthModalOpen(true);
              }}
              className="obsidian-btn-secondary h-8 sm:h-9 px-3 sm:px-4 text-xs sm:text-sm whitespace-nowrap cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={scrollToPricing}
              className="obsidian-btn-primary h-8 sm:h-9 px-3 sm:px-4 text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <span>Get Life OS</span>
              <ArrowRight className="w-3.5 h-3.5 hidden sm:inline" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1 relative z-10">
        {/* SECTION 2 — Dot-Matrix Obsidian Hero */}
        <section className="max-w-5xl mx-auto px-4 sm:px-8 pt-12 sm:pt-16 pb-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#22C55E]/10 border border-[#22C55E]/30 text-xs font-mono text-[#22C55E] mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
            <span>Standalone Life Operating System — Desktop &amp; Android</span>
          </div>

          <h1 className="obsidian-display text-4xl sm:text-6xl lg:text-7xl text-white max-w-4xl mx-auto mb-5">
            The Operating System{' '}
            <span className="block text-[#22C55E] emerald-text-glow mt-1">
              for Your Entire Life
            </span>
          </h1>

          <p className="text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto leading-relaxed mb-8">
            18+ proven productivity frameworks. Interactive daily tracking. Built-in AI Year Architect. Stop organizing templates. Start executing.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 mb-7">
            <button
              type="button"
              onClick={scrollToPricing}
              className="obsidian-btn-primary min-h-[48px] px-7 text-sm sm:text-base inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Get Life OS Now</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={scrollToPreview}
              className="obsidian-btn-secondary min-h-[48px] px-6 text-sm sm:text-base cursor-pointer"
            >
              Try Live Preview
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#22C55E]" />
              One-time payment
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#22C55E]" />
              Lifetime access &amp; updates
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5 text-[#22C55E]" />
              Zero extra monthly fees
            </span>
          </div>
        </section>

        {/* SECTION 3 — Interactive Annotated Product Frame with 3D Perspective Reveal */}
        <section ref={previewRef} id="preview-frame" className="relative pb-16 sm:pb-24 px-4 sm:px-6">
          <div className="relative max-w-[1340px] mx-auto lg:px-32">
            {/* Desktop Left Hand-Drawn Callouts (lg+) */}
            <div
              aria-hidden="true"
              className="hidden lg:flex flex-col justify-between absolute left-0 top-16 bottom-16 w-28 pointer-events-none select-none z-20"
            >
              <div className="space-y-1 text-right pr-2">
                <div className="text-[11px] font-mono text-white leading-tight">
                  Tap +250ml pour
                </div>
                <svg viewBox="0 0 96 42" className="w-24 h-10 ml-auto text-white/85" fill="none">
                  <motion.path
                    key={`arrow-tl-a-${previewTab}`}
                    d="M8 8 C34 4, 62 12, 90 34"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0.2 }}
                    whileInView={{ pathLength: 1, opacity: 1 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.7, ease: CARD_EASE }}
                  />
                  <motion.path
                    key={`arrow-tl-b-${previewTab}`}
                    d="M81 35 L91 35 L89 25"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0.2 }}
                    whileInView={{ pathLength: 1, opacity: 1 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.35, delay: 0.45, ease: CARD_EASE }}
                  />
                </svg>
              </div>

              <div className="space-y-1 text-right pr-2">
                <svg viewBox="0 0 96 42" className="w-24 h-10 ml-auto text-white/85" fill="none">
                  <motion.path
                    key={`arrow-bl-a-${previewTab}`}
                    d="M8 34 C36 34, 64 24, 90 8"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0.2 }}
                    whileInView={{ pathLength: 1, opacity: 1 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.7, ease: CARD_EASE }}
                  />
                  <motion.path
                    key={`arrow-bl-b-${previewTab}`}
                    d="M82 7 L91 8 L88 17"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0.2 }}
                    whileInView={{ pathLength: 1, opacity: 1 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.35, delay: 0.45, ease: CARD_EASE }}
                  />
                </svg>
                <div className="text-[11px] font-mono text-white leading-tight">
                  Startup to Shutdown loop
                </div>
              </div>
            </div>

            {/* Desktop Right Hand-Drawn Callouts (lg+) */}
            <div
              aria-hidden="true"
              className="hidden lg:flex flex-col justify-between absolute right-0 top-16 bottom-16 w-28 pointer-events-none select-none z-20"
            >
              <div className="space-y-1 text-left pl-2">
                <div className="text-[11px] font-mono text-white leading-tight">
                  Live Activity Rings
                </div>
                <svg viewBox="0 0 96 42" className="w-24 h-10 text-white/85" fill="none">
                  <motion.path
                    key={`arrow-tr-a-${previewTab}`}
                    d="M88 8 C62 6, 36 14, 6 34"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0.2 }}
                    whileInView={{ pathLength: 1, opacity: 1 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.7, ease: CARD_EASE }}
                  />
                  <motion.path
                    key={`arrow-tr-b-${previewTab}`}
                    d="M15 35 L5 35 L8 25"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0.2 }}
                    whileInView={{ pathLength: 1, opacity: 1 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.35, delay: 0.45, ease: CARD_EASE }}
                  />
                </svg>
              </div>

              <div className="space-y-1 text-left pl-2">
                <svg viewBox="0 0 96 42" className="w-24 h-10 text-white/85" fill="none">
                  <motion.path
                    key={`arrow-br-a-${previewTab}`}
                    d="M88 34 C60 32, 34 22, 6 8"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0.2 }}
                    whileInView={{ pathLength: 1, opacity: 1 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.7, ease: CARD_EASE }}
                  />
                  <motion.path
                    key={`arrow-br-b-${previewTab}`}
                    d="M15 7 L5 8 L9 17"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={prefersReducedMotion ? false : { pathLength: 0, opacity: 0.2 }}
                    whileInView={{ pathLength: 1, opacity: 1 }}
                    viewport={{ once: true, amount: 0.1 }}
                    transition={{ duration: 0.35, delay: 0.45, ease: CARD_EASE }}
                  />
                </svg>
                <div className="text-[11px] font-mono text-white leading-tight">
                  4 interactive tabs
                </div>
              </div>
            </div>

            {/* Scroll-Driven 3D Perspective Container */}
            <div ref={frameRef} className="relative [perspective:1400px]">
              <motion.div
                style={
                  prefersReducedMotion
                    ? undefined
                    : {
                        rotateX: frameRotateX,
                        scale: frameScale,
                        opacity: frameOpacity,
                        transformPerspective: 1400,
                      }
                }
                className="max-w-5xl mx-auto rounded-2xl bg-[#0E1110] border emerald-frame-glow overflow-hidden will-change-transform"
              >
                {/* Frame Bar + Sound Toggle + 4 Preview Tabs */}
                <div className="px-4 sm:px-6 py-3 border-b border-white/[0.08] bg-[#0A0C0B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center justify-between sm:justify-start gap-3">
                    <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
                      <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                      <span>Interactive Life OS Sandbox — Zero login needed</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const nextMuted = soundEffects.toggleMute();
                        if (!nextMuted) soundEffects.playSoftClick();
                      }}
                      aria-label={muted ? 'Unmute interactive sound effects' : 'Mute interactive sound effects'}
                      className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-[#22C55E]" />}
                    </button>
                  </div>

                  <div
                    role="tablist"
                    aria-label="Live Product Frame Tabs"
                    className="flex items-center gap-1 bg-[#090B0A] p-1 rounded-xl border border-white/[0.08] overflow-x-auto no-scrollbar"
                  >
                    {(
                      [
                        { id: 'today_water', label: 'Today & Water' },
                        { id: 'daily_rhythm', label: 'Daily Rhythm' },
                        { id: 'tasks_drip', label: 'Tasks & DRIP' },
                        { id: 'vision_2027', label: '2027 & Architect' },
                      ] as Array<{ id: PreviewTabId; label: string }>
                    ).map((tab) => {
                      const active = previewTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            soundEffects.playSoftClick();
                            setPreviewTab(tab.id);
                          }}
                          className={cn(
                            'px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer',
                            active
                              ? 'bg-[#22C55E] text-[#05120A] font-semibold'
                              : 'text-zinc-400 hover:text-white'
                          )}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Preview Viewport Content */}
                <div className="p-5 sm:p-8 min-h-[380px]">
                  {previewTab === 'today_water' && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                      {/* Activity Rings & Tactile Habit Checkboxes */}
                      <div className="md:col-span-7 space-y-5">
                        <div className="flex flex-col sm:flex-row items-center gap-6 p-5 rounded-xl bg-[#0A0C0B] border border-white/[0.08]">
                          <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
                            <svg viewBox="0 0 132 132" className="w-full h-full -rotate-90">
                              <circle cx="66" cy="66" r="54" fill="none" stroke="rgba(34,197,94,0.14)" strokeWidth="8.5" />
                              <circle
                                cx="66"
                                cy="66"
                                r="54"
                                fill="none"
                                stroke="#22C55E"
                                strokeWidth="8.5"
                                strokeLinecap="round"
                                strokeDasharray={ringCirc(54)}
                                strokeDashoffset={ringCirc(54) * (1 - habitPct / 100)}
                                style={{ transition: 'stroke-dashoffset 400ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
                              />
                              <circle cx="66" cy="66" r="41" fill="none" stroke="rgba(56,189,248,0.16)" strokeWidth="8.5" />
                              <circle
                                cx="66"
                                cy="66"
                                r="41"
                                fill="none"
                                stroke="#38BDF8"
                                strokeWidth="8.5"
                                strokeLinecap="round"
                                strokeDasharray={ringCirc(41)}
                                strokeDashoffset={ringCirc(41) * (1 - waterPct / 100)}
                                style={{ transition: 'stroke-dashoffset 400ms cubic-bezier(0.2, 0.8, 0.2, 1)' }}
                              />
                            </svg>
                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                              <span className="font-mono text-lg font-bold text-white inline-flex items-baseline">
                                <RollingNumber value={pulseScore} />
                                <span>%</span>
                              </span>
                              <span className="text-[10px] text-zinc-500">Pulse</span>
                            </div>
                          </div>

                          <div className="flex-1 w-full space-y-2">
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="font-semibold text-white">Today Habits</span>
                              <span className="font-mono text-[#22C55E]">
                                {habitsDoneCount}/{demoHabits.length}
                              </span>
                            </div>
                            {demoHabits.map((h) => (
                              <div
                                key={h.id}
                                className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-[#0E1110] border border-white/[0.06] hover:border-white/[0.15] text-left transition-colors"
                              >
                                <TactileCheckbox
                                  variant="habit"
                                  checked={h.done}
                                  ariaLabel={`Toggle demo habit ${h.label}`}
                                  onToggle={() =>
                                    setDemoHabits((prev) =>
                                      prev.map((x) => (x.id === h.id ? { ...x, done: !x.done } : x))
                                    )
                                  }
                                />
                                <span className={cn('text-xs', h.done ? 'text-white' : 'text-zinc-400')}>
                                  {h.label}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3 text-center">
                          <div className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.08]">
                            <div className="font-mono text-sm font-bold text-[#22C55E] flex justify-center">
                              <RollingNumber value={habitPct} />%
                            </div>
                            <div className="text-[11px] text-zinc-500">Habits</div>
                          </div>
                          <div className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.08]">
                            <div className="font-mono text-sm font-bold text-sky-400 flex justify-center gap-1">
                              <RollingNumber
                                value={demoWaterGlasses * 250}
                                format={(n) => n.toLocaleString()}
                              />
                              <span>ml</span>
                            </div>
                            <div className="text-[11px] text-zinc-500">Hydration</div>
                          </div>
                          <div className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.08]">
                            <div className="font-mono text-sm font-bold text-white">25:00</div>
                            <div className="text-[11px] text-zinc-500">Focus Room</div>
                          </div>
                        </div>
                      </div>

                      {/* Signature Pouring Water Carafe + 3D SVG Liquid Vessel */}
                      <div className="md:col-span-5 p-5 rounded-xl bg-[#0A0C0B] border border-white/[0.08] flex flex-col items-center justify-between gap-3">
                        <div className="w-full flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                            <Droplets className="w-4 h-4 text-sky-400" />
                            <span>Hydration Vessel</span>
                          </span>
                          <span className="font-mono text-xs font-bold text-sky-400 inline-flex items-center gap-1">
                            <RollingNumber value={demoWaterGlasses} />
                            <span>/ {waterGoal} glasses</span>
                          </span>
                        </div>

                        <WaterVessel
                          current={demoWaterGlasses}
                          goal={waterGoal}
                          mlPerGlass={250}
                          compact
                          pourTrigger={demoPourNonce}
                        />

                        <div className="flex items-center gap-2 w-full">
                          <button
                            type="button"
                            onClick={() => {
                              setDemoWaterGlasses((v) => Math.max(0, v - 1));
                            }}
                            className="app-btn-secondary min-h-[42px] px-3 text-xs font-mono cursor-pointer"
                            aria-label="Decrease demo water"
                          >
                            <Undo2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDemoWaterGlasses((v) => Math.min(12, v + 1));
                              setDemoPourNonce((n) => n + 1);
                            }}
                            className="min-h-[42px] flex-1 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 font-mono text-xs font-bold inline-flex items-center justify-center gap-1 transition-colors active:scale-[0.98] cursor-pointer"
                          >
                            <Plus className="w-4 h-4" />
                            <span>+250ml</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {previewTab === 'daily_rhythm' && (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="inline-flex bg-[#0A0C0B] p-1 rounded-xl border border-white/[0.08] gap-1">
                          {(
                            [
                              { id: 'startup', label: '1. Morning Startup' },
                              { id: 'focus', label: '2. Focus Room' },
                              { id: 'shutdown', label: '3. Evening Shutdown' },
                            ] as const
                          ).map((s) => (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                soundEffects.playSoftClick();
                                setDemoRhythm(s.id);
                              }}
                              className={cn(
                                'px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer',
                                demoRhythm === s.id
                                  ? 'bg-[#22C55E] text-[#05120A] font-semibold'
                                  : 'text-zinc-400 hover:text-white'
                              )}
                            >
                              {s.label}
                            </button>
                          ))}
                        </div>
                        <span className="text-xs font-mono text-zinc-400">
                          Adaptive daily execution loop
                        </span>
                      </div>

                      {demoRhythm === 'startup' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-4 rounded-xl bg-[#0A0C0B] border border-white/[0.08] space-y-2.5">
                            <div className="text-xs font-mono text-[#22C55E]">WEEKLY INTENTION</div>
                            <div className="text-sm font-medium text-white">
                              Ship core onboarding flow with zero rollover debt.
                            </div>
                            <div className="pt-2 border-t border-white/[0.06] text-xs text-zinc-400">
                              Morning Check-In: Focus strictly on Priority #1 before opening messages.
                            </div>
                          </div>
                          <div className="p-4 rounded-xl bg-[#0A0C0B] border border-white/[0.08] space-y-2">
                            <div className="text-xs font-mono text-zinc-400">LOCKED TOP 3</div>
                            <div className="text-xs text-white p-2 rounded-lg bg-[#0E1110] border border-white/[0.06]">
                              1. Finish backend webhook security audit
                            </div>
                            <div className="text-xs text-white p-2 rounded-lg bg-[#0E1110] border border-white/[0.06]">
                              2. 45m strength training session
                            </div>
                            <div className="text-xs text-zinc-300 p-2 rounded-lg bg-[#0E1110] border border-white/[0.06]">
                              3. Prepare Q2 roadmap milestones
                            </div>
                          </div>
                        </div>
                      )}

                      {demoRhythm === 'focus' && (
                        <div className="p-6 rounded-xl bg-[#0A0C0B] border border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-6">
                          <div className="space-y-2">
                            <div className="text-xs font-mono text-[#22C55E]">FOCUS ROOM — ACTIVE TASK</div>
                            <div className="text-lg font-bold text-white">
                              Finish backend webhook security audit
                            </div>
                            <div className="text-xs text-zinc-400">
                              Actual minutes logged directly to compute your real Time Accuracy %.
                            </div>
                          </div>
                          <div className="flex items-center gap-4">
                            <RollingNumber
                              value={`${String(Math.floor(demoTimerSec / 60)).padStart(2, '0')}:${String(
                                demoTimerSec % 60
                              ).padStart(2, '0')}`}
                              className="text-4xl font-bold text-white"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                soundEffects.playSoftClick();
                                setDemoTimerRunning((r) => !r);
                              }}
                              className="obsidian-btn-primary px-5 py-2.5 text-xs inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              {demoTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                              <span>{demoTimerRunning ? 'Pause' : 'Start Focus'}</span>
                            </button>
                          </div>
                        </div>
                      )}

                      {demoRhythm === 'shutdown' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-4 rounded-xl bg-[#0A0C0B] border border-white/[0.08] space-y-3">
                            <div className="text-xs font-mono text-amber-400">OPEN LOOP TRIAGE</div>
                            <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#0E1110] border border-white/[0.06]">
                              <span className="text-xs text-white truncate">Clean inbox receipts</span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[10px] font-mono">
                                  Pushed {demoPushedCount}x
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    soundEffects.playSoftClick();
                                    setDemoPushedCount((c) => c + 1);
                                  }}
                                  className="px-2 py-1 rounded bg-white/[0.06] text-[11px] text-zinc-200 cursor-pointer"
                                >
                                  Push Tomorrow
                                </button>
                              </div>
                            </div>
                          </div>
                          <div className="p-4 rounded-xl bg-[#0A0C0B] border border-white/[0.08] space-y-2">
                            <div className="text-xs font-mono text-[#22C55E]">EXECUTION &amp; ENERGY SCORES</div>
                            <div className="flex gap-4 font-mono text-sm">
                              <span className="text-[#22C55E]">Execution: 8/10</span>
                              <span className="text-purple-400">Energy Wave: 7/10</span>
                            </div>
                            <div className="text-xs text-zinc-400">
                              Tomorrow Top 3 locked before closing the laptop.
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {previewTab === 'tasks_drip' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                          {
                            title: 'Produce — Zone of Genius',
                            border: 'border-[#22C55E]/35',
                            tagCls: 'text-[#22C55E]',
                            task: 'Architect core product release & customer onboarding',
                            chip: 'Charging + High-Impact',
                          },
                          {
                            title: 'Invest — Systems & Leverage',
                            border: 'border-blue-500/35',
                            tagCls: 'text-blue-400',
                            task: 'Record reusable onboarding walkthrough documentation',
                            chip: 'High-Impact',
                          },
                          {
                            title: 'Replace — Automate Admin',
                            border: 'border-purple-500/35',
                            tagCls: 'text-purple-400',
                            task: 'Standardize weekly recurring schedule template',
                            chip: 'Draining',
                          },
                          {
                            title: 'Delegate — Low Leverage',
                            border: 'border-amber-500/35',
                            tagCls: 'text-amber-400',
                            task: 'Batch vendor invoice reconciliation on Friday',
                            chip: 'Admin',
                          },
                        ].map((q) => (
                          <div
                            key={q.title}
                            className={cn('p-4 rounded-xl bg-[#0A0C0B] border space-y-2', q.border)}
                          >
                            <div className={cn('text-xs font-semibold', q.tagCls)}>{q.title}</div>
                            <div className="text-xs text-white">{q.task}</div>
                            <span className="inline-block px-2 py-0.5 rounded bg-white/[0.05] text-[10px] font-mono text-zinc-300">
                              {q.chip}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {previewTab === 'vision_2027' && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                      <div className="md:col-span-5 flex justify-center">
                        <svg viewBox="0 0 190 190" className="w-48 h-48" aria-label="2027 Life Wheel Preview">
                          {[20, 40, 62].map((r) => (
                            <circle
                              key={r}
                              cx="95"
                              cy="95"
                              r={r}
                              fill="none"
                              stroke="rgba(255,255,255,0.08)"
                              strokeWidth="1"
                            />
                          ))}
                          <motion.polygon
                            animate={{ points: wheelPoints }}
                            transition={
                              prefersReducedMotion
                                ? { duration: 0.01 }
                                : { type: 'spring', stiffness: 220, damping: 24 }
                            }
                            fill="rgba(34,197,94,0.22)"
                            stroke="#22C55E"
                            strokeWidth="2"
                          />
                        </svg>
                      </div>
                      <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {wheelKeys.map((k) => (
                          <div key={k} className="p-2.5 rounded-lg bg-[#0A0C0B] border border-white/[0.06]">
                            <div className="flex justify-between text-xs mb-1">
                              <span className="text-zinc-300">{k}</span>
                              <span className="font-mono text-[#22C55E]">{demoWheel[k]}/10</span>
                            </div>
                            <input
                              type="range"
                              min={1}
                              max={10}
                              value={demoWheel[k]}
                              onChange={(e) => {
                                soundEffects.playMechanicalTick();
                                setDemoWheel((prev) => ({
                                  ...prev,
                                  [k]: Number(e.target.value),
                                }));
                              }}
                              aria-label={`${k} score slider`}
                              className="life-slider w-full"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            </div>

            {/* Mobile Callout Pills (< lg) */}
            <div className="lg:hidden grid grid-cols-2 gap-2 mt-4 max-w-md mx-auto">
              {[
                'Tap +250ml pour',
                'Real Activity Rings',
                'Startup to Shutdown loop',
                '4 interactive views',
              ].map((label) => (
                <div
                  key={label}
                  className="px-3 py-2 rounded-xl bg-[#0E1110] border border-white/[0.08] text-[11px] font-mono text-zinc-300 text-center"
                >
                  {label}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 3.5 — Apple-Style Scroll-Driven Kinetic Manifesto */}
        <KineticManifesto />

        {/* SECTION 4 — Author Framework Authority Strip & 4 Honest Metric Cards */}
        <section id="frameworks" className="border-t border-white/[0.08] py-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-10">
            <div className="text-center space-y-4">
              <div className="text-xs font-mono uppercase tracking-widest text-zinc-500">
                BUILT ON FRAMEWORKS FROM WORLD-CLASS THINKERS
              </div>
              <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-zinc-400">
                {AUTHORITY_FRAMEWORKS.map((fw) => (
                  <span key={fw} className="font-medium text-zinc-300">
                    {fw}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {METRIC_CARDS.map((card, idx) => (
                <motion.div
                  key={card.title}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.44, delay: idx * 0.07, ease: CARD_EASE }}
                >
                  <SpotlightCard tilt className="p-6 rounded-2xl bg-[#0E1110] border border-white/[0.08] h-full">
                    <div className="space-y-1.5">
                      <CountUpMetric card={card} />
                      <div className="text-sm font-semibold text-white">{card.title}</div>
                      <div className="text-xs text-zinc-400">{card.detail}</div>
                    </div>
                  </SpotlightCard>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5 — Agitation Grid + Interactive Chaos vs Clarity Drag-Reveal Slider */}
        <section className="border-t border-white/[0.08] py-16 sm:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-12">
            <div className="text-center space-y-3">
              <span className="inline-block px-3 py-1 rounded-full bg-[#0E1110] border border-white/[0.1] text-xs font-mono uppercase tracking-wider text-zinc-400">
                SOUND FAMILIAR?
              </span>
              <h2 className="obsidian-display text-3xl sm:text-5xl text-white">
                Your productivity setup is{' '}
                <span className="block text-[#22C55E]">holding you back</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {AGITATION_CARDS.map((card, idx) => {
                const Icon = card.icon;
                return (
                  <motion.div
                    key={card.title}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{ duration: 0.44, delay: idx * 0.07, ease: CARD_EASE }}
                  >
                    <SpotlightCard tilt className="p-6 rounded-2xl bg-[#0E1110] border border-white/[0.08] h-full">
                      <div className="space-y-3">
                        <div className="w-10 h-10 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 flex items-center justify-center">
                          <Icon className="w-5 h-5 text-[#22C55E]" />
                        </div>
                        <h3 className="text-base font-bold text-white">{card.title}</h3>
                        <p className="text-sm text-zinc-400 leading-relaxed">{card.body}</p>
                      </div>
                    </SpotlightCard>
                  </motion.div>
                );
              })}
            </div>

            {/* Interactive Chaos vs Life OS Comparison Drag-Reveal */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.44, ease: CARD_EASE }}
              className="max-w-4xl mx-auto p-6 sm:p-8 rounded-2xl bg-[#0E1110] border border-white/[0.12] space-y-6"
            >
              <ChaosVsClaritySlider />

              <div className="text-center space-y-4 pt-2 border-t border-white/[0.08]">
                <p className="text-base sm:text-lg font-medium text-white leading-snug max-w-2xl mx-auto">
                  The solution isn&apos;t another clunky template or five separate apps.{' '}
                  <span className="text-[#22C55E] font-semibold">
                    It&apos;s a fast, self-contained operating system built on real productivity science.
                  </span>
                </p>
                <button
                  type="button"
                  onClick={scrollToPricing}
                  className="obsidian-btn-primary min-h-[46px] px-7 text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Get Life OS Now</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </motion.div>
          </div>
        </section>

        {/* SECTION 6 — "Features organized by outcomes" (6 Tall Outcome Cards) */}
        <section id="system" className="border-t border-white/[0.08] py-16 sm:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-12">
            <div className="text-center space-y-3">
              <h2 className="obsidian-display text-3xl sm:text-5xl text-white">
                Features organized <span className="text-[#22C55E]">by outcomes</span>
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 max-w-xl mx-auto">
                Every workspace connects directly from annual clarity down to what you execute in the next 25 minutes.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {OUTCOME_CARDS.map((card, idx) => {
                const Icon = card.icon;
                return (
                  <motion.div
                    key={card.title}
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{ duration: 0.44, delay: idx * 0.07, ease: CARD_EASE }}
                  >
                    <SpotlightCard tilt className="p-7 rounded-2xl bg-[#0E1110] border border-white/[0.08] h-full">
                      <div className="flex flex-col space-y-5">
                        <div className="flex items-center gap-3 pb-4 border-b border-white/[0.08]">
                          <div className="w-9 h-9 rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/30 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4 text-[#22C55E]" />
                          </div>
                          <h3 className="text-base font-bold text-[#22C55E]">{card.title}</h3>
                        </div>

                        <div className="space-y-4">
                          {card.items.map((sub) => (
                            <div key={sub.heading} className="border-l-2 border-white/15 pl-4 space-y-1">
                              <div className="text-sm font-semibold text-white">{sub.heading}</div>
                              <div className="text-xs text-zinc-400 leading-relaxed">{sub.detail}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </SpotlightCard>
                  </motion.div>
                );
              })}
            </div>

            <div className="text-center">
              <button
                type="button"
                onClick={scrollToPricing}
                className="obsidian-btn-primary min-h-[46px] px-7 text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Start Using Every Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 7 — 4 Cascading Loops Vertical Stack with Scroll-Filling Spine */}
        <section id="workflow" className="relative border-t border-white/[0.08] py-16 sm:py-24">
          <div className="max-w-5xl mx-auto px-4 sm:px-8 space-y-10">
            <div className="text-center space-y-2">
              <h2 className="obsidian-display text-3xl sm:text-5xl text-white">
                <span className="text-[#22C55E]">4 Cascading Loops</span>{' '}
                <span className="block sm:inline">that keep your life aligned</span>
              </h2>
              <p className="text-sm sm:text-base text-zinc-400 max-w-xl mx-auto">
                Built to adapt automatically from morning planning to Sunday review.
              </p>
            </div>

            <div ref={spineRef} className="relative max-w-3xl mx-auto pl-8 sm:pl-10 space-y-4">
              {/* Background Track */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[11px] top-7 bottom-7 w-[2px] rounded-full bg-white/[0.08]"
              />
              {/* Scroll-Driven Glowing Spine Fill */}
              <motion.div
                aria-hidden="true"
                style={{ scaleY: prefersReducedMotion ? 1 : spineScaleY }}
                className="pointer-events-none absolute left-[11px] top-7 bottom-7 w-[2px] origin-top rounded-full bg-gradient-to-b from-purple-400 via-[#22C55E] via-55% to-blue-400 shadow-[0_0_12px_rgba(34,197,94,0.45)]"
              />

              {CASCADING_LOOPS.map((loop) => (
                <CascadingLoopRow key={loop.title} loop={loop} />
              ))}
            </div>

            <div className="max-w-3xl mx-auto p-6 rounded-2xl bg-[#0E1110] border border-white/[0.1] text-center space-y-5">
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-mono text-zinc-300">
                <span>DAILY</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>WEEKLY</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>QUARTERLY</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>YEARLY</span>
              </div>
              <button
                type="button"
                onClick={scrollToPricing}
                className="obsidian-btn-primary min-h-[46px] px-7 text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Get Instant Access</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <p className="text-xs font-medium text-[#22C55E]">
                Zero extra paid tools required — works in any browser and installs directly on Android.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION 8 — "Built on proven systems" (Dotted-Leader Index Matrix) */}
        <section className="border-t border-white/[0.08] py-16 sm:py-24">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-10">
            <div className="text-center space-y-2">
              <h2 className="obsidian-display text-3xl sm:text-5xl text-white">
                Built on proven systems
              </h2>
              <p className="text-sm sm:text-base text-zinc-400">
                Not guesswork — clean engineering grounded in execution research.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {FRAMEWORK_INDEX.map((group, idx) => (
                <motion.div
                  key={group.heading}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.44, delay: idx * 0.07, ease: CARD_EASE }}
                >
                  <SpotlightCard tilt className="p-6 rounded-2xl bg-[#0E1110] border border-white/[0.08] h-full">
                    <div className="space-y-4">
                      <div className="text-xs font-mono uppercase tracking-wider text-[#22C55E] font-semibold">
                        {group.heading}
                      </div>
                      <div className="space-y-2.5 text-xs">
                        {group.rows.map((r) => (
                          <div key={r.item} className="group/row flex items-baseline py-0.5">
                            <span className="text-zinc-200 shrink-0 transition-all duration-200 group-hover/row:translate-x-1 group-hover/row:text-white">
                              {r.item}
                            </span>
                            <span className="flex-1 mx-2.5 -translate-y-[3px] border-b border-dotted border-white/[0.16] transition-colors duration-200 group-hover/row:border-[#22C55E]/75" />
                            <span className="font-mono text-zinc-500 shrink-0 transition-colors duration-200 group-hover/row:text-white">
                              {r.source}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </SpotlightCard>
                </motion.div>
              ))}
            </div>

            <div className="text-center space-y-5 pt-2">
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-zinc-400">
                {[
                  'James Clear',
                  'Cal Newport',
                  'Dan Martell',
                  'Gary Keller',
                  'BJ Fogg',
                  'David Allen',
                ].map((author) => (
                  <span key={author} className="inline-flex items-center gap-1.5">
                    <Activity className="w-3 h-3 text-[#22C55E]" />
                    <span>{author}</span>
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={scrollToPricing}
                className="obsidian-btn-primary min-h-[46px] px-7 text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Lock In Lifetime Access</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 9 — Lifetime Offer Card (#pricing) with Orbiting Conic Beam & FAQ */}
        <section id="pricing" ref={pricingRef} className="border-t border-white/[0.08] py-16 sm:py-24">
          <div className="max-w-4xl mx-auto px-4 sm:px-8 space-y-14">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.12 }}
              transition={{ duration: 0.48, ease: CARD_EASE }}
              className="pricing-orbit-beam rounded-2xl"
            >
              <SpotlightCard
                spotlightColor="rgba(34, 197, 94, 0.09)"
                borderGlowColor="rgba(34, 197, 94, 0.65)"
                liftOnHover={false}
                className="p-7 sm:p-10 rounded-2xl bg-[#0E1110] border border-white/[0.1] hover:border-[#22C55E]/35 transition-colors"
              >
                {/* Pointer-Reactive Emerald Top Beam */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-[#22C55E]/55 z-10"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-[3px] z-10 transition-opacity duration-300"
                  style={{
                    opacity: 'var(--spot-opacity, 0)',
                    background:
                      'radial-gradient(240px circle at var(--mouse-x, 50%) 0px, rgba(74, 222, 128, 1), rgba(34, 197, 94, 0.45) 55%, transparent 80%)',
                  }}
                />

                <div className="space-y-7">
                  <div className="flex flex-col gap-4 border-b border-white/[0.08] pb-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="text-xs font-mono uppercase tracking-wider text-[#22C55E]">
                        LAUNCH OFFER — ONE-TIME PAYMENT
                      </div>
                      <BillingRegionSwitcher />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-baseline gap-3">
                          <span className="text-5xl sm:text-6xl font-bold font-mono text-white tabular-nums">
                            {priceDisplay}
                          </span>
                          <span className="text-xl font-mono line-through text-zinc-500">
                            {comparePriceDisplay}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm text-zinc-400">
                          Single personal lifetime license. No monthly fees and no recurring billing.
                        </p>
                      </div>

                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0A0C0B] border border-white/[0.08] text-xs font-mono text-zinc-300 self-start sm:self-end">
                        <Lock className="w-3.5 h-3.5 text-[#22C55E]" />
                        <span>{paymentBadgeText}</span>
                      </div>
                    </div>
                  </div>

                  {/* 2-Column Inclusion Checklist */}
                  <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs sm:text-sm text-zinc-200">
                    {INCLUSIONS.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>

                  {/* Email & Razorpay Checkout */}
                  <div className="pt-4 border-t border-white/[0.08]">
                    {paidEmail ? (
                      <div className="p-5 rounded-xl bg-[#0A0C0B] border border-[#22C55E]/35 space-y-4">
                        <div className="text-base font-bold text-white">
                          License active for {paidEmail}
                        </div>
                        <p className="text-xs sm:text-sm text-zinc-300">
                          Payment verified. Click below to sign in with {paidEmail} and enter your Life OS workspace immediately.
                        </p>
                        <div className="flex flex-wrap gap-3">
                          <button
                            type="button"
                            onClick={() => setAuthModalOpen(true)}
                            className="obsidian-btn-primary min-h-[46px] px-6 text-sm cursor-pointer"
                          >
                            Sign In with {paidEmail}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPaidEmail(null)}
                            className="obsidian-btn-secondary min-h-[46px] px-5 text-sm cursor-pointer"
                          >
                            Buy Another License
                          </button>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleCheckout} className="space-y-4" noValidate>
                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                          <div className="sm:col-span-7">
                            <label
                              htmlFor="checkout-email"
                              className="block text-xs font-medium text-zinc-300 mb-1.5"
                            >
                              Your email address (for instant activation)
                            </label>
                            <input
                              ref={emailInputRef}
                              id="checkout-email"
                              type="email"
                              required
                              autoComplete="email"
                              inputMode="email"
                              value={checkoutEmail}
                              onChange={(e) => setCheckoutEmail(e.target.value)}
                              placeholder="you@example.com"
                              className="w-full min-h-[48px] px-4 py-2.5 text-base bg-[#0A0C0B] border border-white/[0.12] rounded-xl text-white placeholder-zinc-500 focus:outline-none focus:border-[#22C55E]/60"
                            />
                          </div>
                          <div className="sm:col-span-5">
                            <button
                              type="submit"
                              disabled={paying}
                              className="obsidian-btn-primary w-full min-h-[48px] px-6 text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                            >
                              <span>
                                {paying
                                  ? region === 'GLOBAL'
                                    ? 'Redirecting to Checkout...'
                                    : 'Opening Checkout...'
                                  : `Get Instant Access — ${priceDisplay}`}
                              </span>
                              <ArrowRight className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {checkoutError && (
                          <div
                            role="alert"
                            className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200"
                          >
                            {checkoutError}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                          <span>
                            {region === 'GLOBAL'
                              ? 'Instant activation after Card or Apple Pay checkout'
                              : 'Instant activation after UPI / Card payment'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setShowKeyHint((p) => !p)}
                            className="underline hover:text-zinc-300 cursor-pointer"
                          >
                            Have a License Key? Sign in to redeem
                          </button>
                        </div>

                        {showKeyHint && (
                          <div className="p-3 rounded-xl bg-[#0A0C0B] border border-white/[0.08] text-xs text-zinc-300">
                            Sign in to open your account gate, then enter your{' '}
                            <code>LIFEOS-XXXX-XXXX</code> key.{' '}
                            <button
                              type="button"
                              onClick={() => setAuthModalOpen(true)}
                              className="text-[#22C55E] font-medium underline ml-1 cursor-pointer"
                            >
                              Open Sign In
                            </button>
                          </div>
                        )}
                      </form>
                    )}
                  </div>
                </div>
              </SpotlightCard>
            </motion.div>

            {/* FAQ Accordion */}
            <div id="faq" className="space-y-4">
              <h2 className="obsidian-display text-2xl sm:text-3xl text-white text-center">
                Frequently Asked Questions
              </h2>
              <div className="border-t border-white/[0.08]">
                {faqItems.map((item, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div key={item.question} className="border-b border-white/[0.08]">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => {
                          soundEffects.playSoftClick();
                          setOpenFaqIndex(isOpen ? null : idx);
                        }}
                        className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                      >
                        <span className="text-sm sm:text-base font-medium text-white">
                          {item.question}
                        </span>
                        <ChevronDown
                          className={cn(
                            'w-4 h-4 text-zinc-400 shrink-0 transition-transform',
                            isOpen && 'rotate-180'
                          )}
                        />
                      </button>
                      {isOpen && (
                        <p className="pb-5 text-xs sm:text-sm text-zinc-400 leading-relaxed max-w-2xl">
                          {item.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* SECTION 10 — Razorpay-Compliant Footer */}
      <footer className="relative z-10 border-t border-white/[0.08] bg-[#090B0A] py-12">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b border-white/[0.08]">
            <div className="md:col-span-5 space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#22C55E] flex items-center justify-center">
                  <Layers className="w-3.5 h-3.5 text-[#05120A]" />
                </div>
                <span className="text-sm font-bold text-white">{BUSINESS_CONFIG.brandName}</span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed max-w-sm">
                Standalone personal productivity operating system with daily rhythm planning, task views, time-blocking, and private personal account saving.
              </p>
            </div>

            <div className="md:col-span-4 space-y-3">
              <div className="text-xs font-mono uppercase tracking-wider text-zinc-400">
                Policies &amp; Pages
              </div>
              <ul className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs text-zinc-400">
                {(
                  [
                    { path: '/about', label: 'About Us' },
                    { path: '/pricing', label: 'Pricing' },
                    { path: '/contact', label: 'Contact Us' },
                    { path: '/privacy', label: 'Privacy Policy' },
                    { path: '/terms', label: 'Terms' },
                    { path: '/refund-policy', label: 'Refund Policy' },
                    { path: '/shipping-policy', label: 'Digital Delivery' },
                  ] as Array<{ path: LegalPath; label: string }>
                ).map((link) => (
                  <li key={link.path}>
                    <button
                      type="button"
                      onClick={() => navigateTo(link.path)}
                      className="hover:text-white transition-colors cursor-pointer"
                    >
                      {link.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="md:col-span-3 space-y-1.5 text-xs text-zinc-400">
              <div className="text-xs font-mono uppercase tracking-wider text-zinc-400 mb-2">
                Merchant Support
              </div>
              <div>{BUSINESS_CONFIG.supportEmail}</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-zinc-500">
            <span>Legal entity: {BUSINESS_CONFIG.legalName}</span>
            <span>All user data isolated by authenticated Row-Level Security</span>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Checkout CTA (< 768px) */}
      {showStickyMobileCta && (
        <div className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-white/[0.1] bg-[#090B0A]/95 backdrop-blur-md px-4 py-3 pb-safe flex items-center justify-between gap-3">
          <div>
            <div className="font-mono text-sm font-bold text-white">
              {priceDisplay} lifetime
            </div>
            <div className="text-[11px] text-zinc-400">One-time payment</div>
          </div>
          <button
            type="button"
            onClick={scrollToPricing}
            className="obsidian-btn-primary min-h-[42px] px-5 text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>Get Life OS</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
