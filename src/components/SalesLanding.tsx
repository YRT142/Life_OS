import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { BUSINESS_CONFIG } from '../config/business';
import { startRazorpayCheckout } from '../lib/razorpay';
import { trackPageView, trackViewContent } from '../lib/metaPixel';
import { useSync } from '../store/SyncContext';
import { useLifeOS } from '../store/LifeOSContext';
import { HairlineCadence } from './HairlineCadence';
import { LegalPath, navigateTo } from '../pages/LegalPages';

const ARCHITECTURE_ROWS: Array<{
  index: string;
  title: string;
  module: string;
  description: string;
}> = [
    {
      index: '01',
      title: 'Today command',
      module: 'Daily execution',
      description:
        'Triple activity rings, interactive liquid water logger, Top 3 priorities, and quick brain dump on one screen.',
    },
    {
      index: '02',
      title: 'AI life co-pilot',
      module: 'Voice & text',
      description:
        'Talk or type through your rough plan. Structured Gemini output sorts time blocks, tasks, and catches sleep overloads.',
    },
    {
      index: '03',
      title: 'Five-view tasks',
      module: 'One store',
      description:
        'Switch cleanly between structured list, Kanban columns, Eisenhower matrix, calendar grid, and vertical timeline.',
    },
    {
      index: '04',
      title: 'Weekly planner',
      module: 'Time-blocking',
      description:
        'Resize blocks, catch overlapping schedules, and navigate day by day with touch swipe gestures on mobile.',
    },
    {
      index: '05',
      title: '2027 architecture',
      module: 'Macro planning',
      description:
        'Seven-domain life wheel, quarterly milestones, Year in Pixels mood history, and one-click external AI blueprint import.',
    },
    {
      index: '06',
      title: 'Mind map & saving',
      module: 'Personal account',
      description:
        'Pinch-zoom canvas linked to daily projects, offline Android installation, and row-level Supabase database isolation.',
    },
  ];

const COMPARISON_ROWS: Array<{
  dimension: string;
  ordinary: string;
  lifeOs: string;
}> = [
    {
      dimension: 'Pricing',
      ordinary: 'Monthly recurring subscription across separate apps',
      lifeOs: `Single ₹${BUSINESS_CONFIG.priceInr} one-time payment`,
    },
    {
      dimension: 'Daily sorting',
      ordinary: 'Manual drag-and-drop every morning',
      lifeOs: 'AI Co-Pilot sorts voice notes and warns on overbooking',
    },
    {
      dimension: 'Mobile experience',
      ordinary: 'Cramped desktop web wrapper',
      lifeOs: 'Installable Android PWA with offline cache and haptics',
    },
    {
      dimension: 'Privacy',
      ordinary: 'Ad profiling or open workspace spreadsheets',
      lifeOs: 'Private Supabase account locked by Row-Level Security',
    },
  ];

const INCLUSIONS = [
  'All six workspaces: Today, Tasks, Week, 2027, Mind Map, and Analytics',
  'Built-in AI Co-Pilot plus BYO-AI Full-Year Blueprint Importer',
  'Automatic account saving across devices with offline fallback',
  'Installable Android home-screen app with full JSON backup',
];

const FAQ_ITEMS: Array<{ question: string; answer: string }> = [
  {
    question: 'How does my account activate after payment?',
    answer:
      'Immediately upon Razorpay verification, your email is registered in the paid licenses table. Sign in using that exact email via Google or password to enter your private workspace.',
  },
  {
    question: 'Does this work smoothly on Android and iPhone?',
    answer:
      'Yes. You can install Life OS directly from Chrome on Android as a standalone home-screen app with offline support, bottom navigation, and haptic feedback. It also runs in Safari on iOS and every desktop browser.',
  },
  {
    question: 'Is there any recurring fee later?',
    answer: `No. Your ₹${BUSINESS_CONFIG.priceInr} checkout grants a lifetime personal license across desktop and mobile without monthly subscriptions.`,
  },
  {
    question: 'Can anyone else see my personal plans or tasks?',
    answer:
      'No. Every table in Supabase enforces strict Row-Level Security bound to your authenticated user ID. Only your signed-in sessions can read or write your state.',
  },
  {
    question: 'What if I pay with the wrong email or need a refund?',
    answer: `Write to ${BUSINESS_CONFIG.supportEmail} with your Razorpay payment ID. Email corrections are handled promptly, and eligible refunds within 7 days are returned to your original payment method.`,
  },
];

export const SalesLanding: React.FC = () => {
  const { setAuthModalOpen } = useSync();
  const { showToast } = useLifeOS();

  const [stageTab, setStageTab] = useState<'cadence' | 'vitals'>('cadence');
  const [demoWaterMl, setDemoWaterMl] = useState<number>(1750);
  const [demoTasksDone, setDemoTasksDone] = useState<number>(2);
  const [checkoutEmail, setCheckoutEmail] = useState<string>('');
  const [paying, setPaying] = useState<boolean>(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [paidEmail, setPaidEmail] = useState<string | null>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [showKeyHint, setShowKeyHint] = useState<boolean>(false);
  const [showStickyMobileCta, setShowStickyMobileCta] = useState<boolean>(false);

  const pricingRef = useRef<HTMLElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const viewContentTrackedRef = useRef<boolean>(false);

  useEffect(() => {
    trackPageView();
  }, []);

  useEffect(() => {
    const el = pricingRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting) && !viewContentTrackedRef.current) {
          viewContentTrackedRef.current = true;
          trackViewContent(BUSINESS_CONFIG.priceInr);
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setShowStickyMobileCta(window.scrollY > 440);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToPricing = () => {
    pricingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      emailInputRef.current?.focus({ preventScroll: true });
    }, 360);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError(null);
    const trimmed = checkoutEmail.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setCheckoutError('Enter a valid email address so we can activate your license.');
      emailInputRef.current?.focus();
      return;
    }

    setPaying(true);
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
    showToast(`License activated for ${activatedEmail}. Sign in to open Life OS.`, 'success');
  };

  const handleNavLegal = (path: LegalPath) => {
    navigateTo(path);
  };

  const waterPct = Math.min(100, Math.round((demoWaterMl / 3000) * 100));
  const movePct = 76;
  const taskPct = Math.min(100, Math.round((demoTasksDone / 3) * 100));

  const ringCirc = (r: number) => 2 * Math.PI * r;

  return (
    <div
      className="min-h-[100dvh] flex flex-col"
      style={{
        backgroundColor: 'var(--color-paper)',
        color: 'var(--color-ink)',
      }}
    >
      {/* Top Edge-Aligned Navigation */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in oklab, var(--color-paper) 88%, transparent)',
          borderColor: 'var(--color-rule)',
        }}
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="flex items-baseline gap-2.5 shrink-0 focus:outline-none"
          >
            <span
              className="text-base font-medium tracking-tight"
              style={{ color: 'var(--color-ink)' }}
            >
              Not Another Planner
            </span>
            <span
              className="text-xs hidden sm:inline"
              style={{ color: 'var(--color-muted)' }}
            >
              Life OS
            </span>
          </a>

          <nav
            aria-label="Primary landing navigation"
            className="hidden md:flex items-center gap-7 text-sm"
            style={{ color: 'var(--color-muted)' }}
          >
            <a
              href="#architecture"
              className="hover:text-[var(--color-ink)] transition-colors py-1"
            >
              Architecture
            </a>
            <a
              href="#pricing"
              className="hover:text-[var(--color-ink)] transition-colors py-1"
            >
              Pricing
            </a>
            <a
              href="#faq"
              className="hover:text-[var(--color-ink)] transition-colors py-1"
            >
              Questions
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="midnight-btn-secondary h-9 px-3.5 text-sm whitespace-nowrap cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={scrollToPricing}
              className="midnight-btn-primary h-9 px-4 text-sm whitespace-nowrap cursor-pointer"
            >
              Get access
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1">
        {/* Hero Stage — Designed to fit 1280x800 cleanly */}
        <section className="max-w-[1440px] mx-auto px-5 md:px-10 pt-8 pb-12 lg:pt-12 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Hero Copy (Columns 1-5) */}
            <div className="lg:col-span-5 min-w-0">
              <p
                className="text-sm mb-4"
                style={{ color: 'var(--color-muted)' }}
              >
                Personal operating system for desktop and Android
              </p>

              <h1
                className="hm-display min-w-0 break-words mb-5"
                style={{
                  fontSize: 'var(--text-display)',
                  lineHeight: 0.98,
                  color: 'var(--color-ink)',
                }}
              >
                One operating system for the whole day.
              </h1>

              <p
                className="max-w-[44ch] mb-7"
                style={{
                  fontSize: 'var(--text-lead)',
                  lineHeight: 1.5,
                  color: 'var(--color-ink-2)',
                }}
              >
                Tasks, hydration, schedules, 2027 goals, and voice planning saved privately.
              </p>

              <div className="flex flex-wrap items-center gap-3 mb-7">
                <button
                  type="button"
                  onClick={scrollToPricing}
                  className="midnight-btn-primary min-h-[46px] px-6 text-sm cursor-pointer"
                >
                  Buy lifetime access, ₹{BUSINESS_CONFIG.priceInr}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="midnight-btn-secondary min-h-[46px] px-5 text-sm cursor-pointer"
                >
                  Already bought? Sign in
                </button>
              </div>

              <dl
                className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-x-6 gap-y-2 pt-5 border-t text-xs"
                style={{
                  borderColor: 'var(--color-rule)',
                  color: 'var(--color-muted)',
                }}
              >
                <div>
                  <dt className="font-medium" style={{ color: 'var(--color-ink-2)' }}>
                    Single payment
                  </dt>
                  <dd>No monthly renewal</dd>
                </div>
                <div>
                  <dt className="font-medium" style={{ color: 'var(--color-ink-2)' }}>
                    Instant activation
                  </dt>
                  <dd>Verified on checkout</dd>
                </div>
                <div>
                  <dt className="font-medium" style={{ color: 'var(--color-ink-2)' }}>
                    Android installable
                  </dt>
                  <dd>Works offline anytime</dd>
                </div>
                <div>
                  <dt className="font-medium" style={{ color: 'var(--color-ink-2)' }}>
                    Personal account saving
                  </dt>
                  <dd>Isolated to your user ID</dd>
                </div>
              </dl>
            </div>

            {/* Interactive Hairline / Live Vitals Stage (Columns 6-12) */}
            <div className="lg:col-span-7 min-w-0">
              <div
                className="border rounded-[4px] overflow-hidden"
                style={{
                  backgroundColor: 'var(--color-paper-2)',
                  borderColor: 'var(--color-rule)',
                }}
              >
                {/* Stage Switcher Bar */}
                <div
                  className="px-4 py-3 border-b flex items-center justify-between gap-3 flex-wrap"
                  style={{ borderColor: 'var(--color-rule)' }}
                >
                  <div className="text-sm font-medium" style={{ color: 'var(--color-ink-2)' }}>
                    {stageTab === 'cadence'
                      ? 'Interactive figure: weekly cadence model'
                      : 'Interactive widget: today vitals'}
                  </div>

                  <div
                    role="tablist"
                    aria-label="Hero preview mode"
                    className="inline-flex border rounded-[2px] p-0.5"
                    style={{
                      backgroundColor: 'var(--color-paper)',
                      borderColor: 'var(--color-rule)',
                    }}
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={stageTab === 'cadence'}
                      onClick={() => setStageTab('cadence')}
                      className="px-3 py-1 text-xs font-medium rounded-[2px] transition-colors cursor-pointer"
                      style={{
                        backgroundColor:
                          stageTab === 'cadence' ? 'var(--color-paper-3)' : 'transparent',
                        color:
                          stageTab === 'cadence' ? 'var(--color-ink)' : 'var(--color-muted)',
                      }}
                    >
                      Cadence
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={stageTab === 'vitals'}
                      onClick={() => setStageTab('vitals')}
                      className="px-3 py-1 text-xs font-medium rounded-[2px] transition-colors cursor-pointer"
                      style={{
                        backgroundColor:
                          stageTab === 'vitals' ? 'var(--color-paper-3)' : 'transparent',
                        color:
                          stageTab === 'vitals' ? 'var(--color-ink)' : 'var(--color-muted)',
                      }}
                    >
                      Live vitals
                    </button>
                  </div>
                </div>

                {/* Stage Viewport */}
                {stageTab === 'cadence' ? (
                  <div className="h-[340px] sm:h-[400px] lg:h-[430px] w-full">
                    <HairlineCadence />
                  </div>
                ) : (
                  <div className="min-h-[340px] sm:min-h-[400px] lg:min-h-[430px] p-5 sm:p-8 flex flex-col justify-between gap-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 items-center my-auto">
                      {/* Triple Activity Rings Preview */}
                      <div className="flex flex-col items-center gap-4">
                        <svg viewBox="0 0 180 180" className="w-40 h-40" aria-label="Daily activity rings preview">
                          <g transform="rotate(-90 90 90)">
                            <circle cx="90" cy="90" r="72" fill="none" stroke="var(--color-rule)" strokeWidth="10" />
                            <circle
                              cx="90"
                              cy="90"
                              r="72"
                              fill="none"
                              stroke="var(--color-accent)"
                              strokeWidth="10"
                              strokeLinecap="round"
                              strokeDasharray={ringCirc(72)}
                              strokeDashoffset={ringCirc(72) * (1 - waterPct / 100)}
                            />
                            <circle cx="90" cy="90" r="54" fill="none" stroke="var(--color-rule)" strokeWidth="10" />
                            <circle
                              cx="90"
                              cy="90"
                              r="54"
                              fill="none"
                              stroke="var(--color-ink-2)"
                              strokeWidth="10"
                              strokeLinecap="round"
                              strokeDasharray={ringCirc(54)}
                              strokeDashoffset={ringCirc(54) * (1 - movePct / 100)}
                            />
                            <circle cx="90" cy="90" r="36" fill="none" stroke="var(--color-rule)" strokeWidth="10" />
                            <circle
                              cx="90"
                              cy="90"
                              r="36"
                              fill="none"
                              stroke="var(--color-success)"
                              strokeWidth="10"
                              strokeLinecap="round"
                              strokeDasharray={ringCirc(36)}
                              strokeDashoffset={ringCirc(36) * (1 - taskPct / 100)}
                            />
                          </g>
                          <text
                            x="90"
                            y="95"
                            textAnchor="middle"
                            className="font-mono text-sm font-medium"
                            fill="var(--color-ink)"
                          >
                            {waterPct}%
                          </text>
                        </svg>

                        <div className="flex items-center gap-4 text-xs" style={{ color: 'var(--color-muted)' }}>
                          <span>
                            Water <span className="font-mono">{waterPct}%</span>
                          </span>
                          <span>
                            Move <span className="font-mono">{movePct}%</span>
                          </span>
                          <span>
                            Top 3 <span className="font-mono">{demoTasksDone}/3</span>
                          </span>
                        </div>
                      </div>

                      {/* Animated Water Vessel Preview */}
                      <div className="flex flex-col items-center gap-4">
                        <div className="relative w-24 h-36">
                          <svg viewBox="0 0 100 140" className="w-full h-full" aria-label="Interactive hydration vessel preview">
                            <defs>
                              <clipPath id="landing-vessel-clip">
                                <path d="M18,16 L82,16 L75,124 C74,129 69,132 64,132 L36,132 C31,132 26,129 25,124 Z" />
                              </clipPath>
                            </defs>
                            <g clipPath="url(#landing-vessel-clip)">
                              <rect x="0" y="0" width="100" height="140" fill="var(--color-paper)" />
                              <g
                                style={{
                                  transform: `translateY(${Math.round(132 - (116 * waterPct) / 100)}px)`,
                                  transition: 'transform 380ms cubic-bezier(0.22, 1, 0.36, 1)',
                                }}
                              >
                                <rect x="10" y="0" width="80" height="140" fill="var(--color-accent)" opacity="0.72" />
                                <line x1="12" y1="0" x2="88" y2="0" stroke="var(--color-ink)" strokeWidth="2" />
                              </g>
                            </g>
                            <path
                              d="M18,16 L82,16 L75,124 C74,129 69,132 64,132 L36,132 C31,132 26,129 25,124 Z"
                              fill="none"
                              stroke="var(--color-ink-2)"
                              strokeWidth="1.5"
                            />
                          </svg>
                        </div>

                        <div className="text-center">
                          <div className="font-mono text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
                            {demoWaterMl} / 3000 ml
                          </div>
                          <div className="flex items-center justify-center gap-2 mt-2">
                            <button
                              type="button"
                              onClick={() => setDemoWaterMl((v) => Math.min(3500, v + 250))}
                              className="midnight-btn-primary px-3 py-1.5 text-xs cursor-pointer"
                            >
                              +250 ml
                            </button>
                            <button
                              type="button"
                              onClick={() => setDemoTasksDone((t) => (t >= 3 ? 0 : t + 1))}
                              className="midnight-btn-secondary px-3 py-1.5 text-xs cursor-pointer"
                            >
                              Toggle Top 3 ({demoTasksDone}/3)
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDemoWaterMl(1750);
                                setDemoTasksDone(2);
                              }}
                              className="px-2.5 py-1.5 text-xs cursor-pointer transition-colors"
                              style={{ color: 'var(--color-muted)' }}
                            >
                              Reset
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div
                      className="pt-4 border-t text-xs flex items-center justify-between gap-3"
                      style={{
                        borderColor: 'var(--color-rule)',
                        color: 'var(--color-muted)',
                      }}
                    >
                      <span>Interactive sandbox: live app persists every tap to your private database.</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Architecture Section: Clean Ruled System Breakdown */}
        <section
          id="architecture"
          className="border-t py-14 md:py-20"
          style={{ borderColor: 'var(--color-rule)' }}
        >
          <div className="max-w-[1440px] mx-auto px-5 md:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 mb-10">
              <div className="lg:col-span-5">
                <h2
                  className="hm-display min-w-0 break-words"
                  style={{
                    fontSize: 'var(--text-section)',
                    lineHeight: 1.05,
                    color: 'var(--color-ink)',
                  }}
                >
                  Six connected workspaces.
                </h2>
              </div>
              <div className="lg:col-span-7 flex items-end">
                <p
                  className="max-w-[54ch]"
                  style={{
                    fontSize: 'var(--text-lead)',
                    lineHeight: 1.5,
                    color: 'var(--color-muted)',
                  }}
                >
                  Every action inside Today, Tasks, Week, 2027, Mind Map, and Analytics writes to one unified store.
                </p>
              </div>
            </div>

            <div className="border-t" style={{ borderColor: 'var(--color-rule)' }}>
              {ARCHITECTURE_ROWS.map((row) => (
                <div
                  key={row.index}
                  className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-8 py-5 border-b items-baseline"
                  style={{ borderColor: 'var(--color-rule)' }}
                >
                  <div className="md:col-span-1 font-mono text-xs" style={{ color: 'var(--color-muted)' }}>
                    {row.index}
                  </div>
                  <div className="md:col-span-4 flex items-baseline justify-between md:block gap-3">
                    <h3
                      className="font-medium"
                      style={{ fontSize: 'var(--text-title)', color: 'var(--color-ink)' }}
                    >
                      {row.title}
                    </h3>
                    <span className="text-xs font-mono" style={{ color: 'var(--color-muted)' }}>
                      {row.module}
                    </span>
                  </div>
                  <p
                    className="md:col-span-7 leading-relaxed"
                    style={{ fontSize: 'var(--text-md)', color: 'var(--color-ink-2)' }}
                  >
                    {row.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Direct Comparison Table (Zero Outer Card) */}
        <section
          className="border-t py-14 md:py-20"
          style={{ borderColor: 'var(--color-rule)' }}
        >
          <div className="max-w-[1440px] mx-auto px-5 md:px-10">
            <h2
              className="hm-display mb-8 min-w-0 break-words"
              style={{
                fontSize: 'var(--text-section)',
                lineHeight: 1.05,
                color: 'var(--color-ink)',
              }}
            >
              Built to replace scattered trackers.
            </h2>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[540px]">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--color-rule)' }}>
                    <th className="py-3 pr-4 text-sm font-medium" style={{ color: 'var(--color-muted)' }}>
                      Area
                    </th>
                    <th className="py-3 px-4 text-sm font-medium" style={{ color: 'var(--color-muted)' }}>
                      Ordinary planners
                    </th>
                    <th className="py-3 pl-4 text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
                      Not Another Planner
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {COMPARISON_ROWS.map((row) => (
                    <tr
                      key={row.dimension}
                      className="border-b"
                      style={{ borderColor: 'var(--color-rule)' }}
                    >
                      <td className="py-4 pr-4 text-sm font-medium" style={{ color: 'var(--color-ink)' }}>
                        {row.dimension}
                      </td>
                      <td className="py-4 px-4 text-sm" style={{ color: 'var(--color-muted)' }}>
                        {row.ordinary}
                      </td>
                      <td className="py-4 pl-4 text-sm font-medium" style={{ color: 'var(--color-ink-2)' }}>
                        {row.lifeOs}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Signature Price & Instant Checkout Band */}
        <section
          id="pricing"
          ref={pricingRef}
          className="border-t border-b py-14 md:py-20"
          style={{
            backgroundColor: 'var(--color-paper-2)',
            borderColor: 'var(--color-rule)',
          }}
        >
          <div className="max-w-[1440px] mx-auto px-5 md:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              {/* Giant Numeral & Inclusions */}
              <div className="lg:col-span-6 min-w-0">
                <p className="text-sm mb-3" style={{ color: 'var(--color-muted)' }}>
                  Personal lifetime license
                </p>

                <div className="flex items-baseline gap-4 flex-wrap mb-4">
                  <span
                    className="hm-fig"
                    style={{
                      fontSize: 'var(--text-display)',
                      lineHeight: 0.92,
                      color: 'var(--color-ink)',
                    }}
                  >
                    ₹{BUSINESS_CONFIG.priceInr}
                  </span>
                  <span
                    className="font-mono text-lg line-through"
                    style={{ color: 'var(--color-muted)' }}
                  >
                    ₹{BUSINESS_CONFIG.originalPriceInr}
                  </span>
                </div>

                <p
                  className="max-w-[44ch] mb-7"
                  style={{ fontSize: 'var(--text-lead)', color: 'var(--color-ink-2)' }}
                >
                  One payment. Lifetime personal access across desktop and Android.
                </p>

                <ul className="border-t" style={{ borderColor: 'var(--color-rule)' }}>
                  {INCLUSIONS.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-3 py-3 border-b text-sm"
                      style={{
                        borderColor: 'var(--color-rule)',
                        color: 'var(--color-ink-2)',
                      }}
                    >
                      <Check
                        className="w-4 h-4 shrink-0 mt-0.5"
                        style={{ color: 'var(--color-accent)' }}
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Razorpay Checkout Well */}
              <div className="lg:col-span-6 min-w-0">
                <div
                  className="p-6 sm:p-8 border rounded-[4px]"
                  style={{
                    backgroundColor: 'var(--color-paper-3)',
                    borderColor: 'var(--color-rule)',
                  }}
                >
                  {paidEmail ? (
                    <div className="space-y-4">
                      <h3
                        className="text-xl font-medium"
                        style={{ color: 'var(--color-ink)' }}
                      >
                        License active for {paidEmail}
                      </h3>
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--color-ink-2)' }}>
                        Your payment verified cleanly. Sign in with this exact email address (Google or email link) to open your private dashboard.
                      </p>
                      <div className="flex flex-wrap gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setAuthModalOpen(true)}
                          className="midnight-btn-primary min-h-[46px] px-6 text-sm cursor-pointer"
                        >
                          Sign in with {paidEmail}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPaidEmail(null)}
                          className="midnight-btn-secondary min-h-[46px] px-5 text-sm cursor-pointer"
                        >
                          Buy another license
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleCheckout} className="space-y-4" noValidate>
                      <div>
                        <h3
                          className="text-lg font-medium mb-1"
                          style={{ color: 'var(--color-ink)' }}
                        >
                          Get instant access
                        </h3>
                        <p className="text-sm" style={{ color: 'var(--color-muted)' }}>
                          Pay with UPI, GPay, PhonePe, or Card via Razorpay. Your license binds automatically to the email below.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="checkout-email"
                          className="block text-sm font-medium mb-1.5"
                          style={{ color: 'var(--color-ink-2)' }}
                        >
                          Your email address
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
                          className="w-full min-h-[46px] px-3.5 py-2.5 text-base border rounded-[2px] focus:outline-none"
                          style={{
                            backgroundColor: 'var(--color-paper)',
                            borderColor: 'var(--color-rule-2)',
                            color: 'var(--color-ink)',
                          }}
                        />
                      </div>

                      {checkoutError && (
                        <div
                          role="alert"
                          className="p-3 border rounded-[2px] text-sm"
                          style={{
                            borderColor: 'var(--color-error)',
                            backgroundColor: 'color-mix(in oklab, var(--color-error) 12%, var(--color-paper))',
                            color: 'var(--color-ink)',
                          }}
                        >
                          {checkoutError}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={paying}
                        className="midnight-btn-primary w-full min-h-[48px] px-6 text-sm cursor-pointer disabled:opacity-60"
                      >
                        {paying
                          ? 'Opening Razorpay checkout...'
                          : `Pay ₹${BUSINESS_CONFIG.priceInr} via UPI or Card`}
                      </button>

                      <div
                        className="pt-3 border-t flex items-center justify-between gap-3 flex-wrap text-xs"
                        style={{
                          borderColor: 'var(--color-rule)',
                          color: 'var(--color-muted)',
                        }}
                      >
                        <span>Secured by Razorpay Checkout</span>
                        <button
                          type="button"
                          onClick={() => setShowKeyHint((prev) => !prev)}
                          className="underline hover:text-[var(--color-ink)] cursor-pointer"
                        >
                          Have a license key?
                        </button>
                      </div>

                      {showKeyHint && (
                        <div
                          className="p-3 border rounded-[2px] text-xs leading-relaxed"
                          style={{
                            borderColor: 'var(--color-rule)',
                            backgroundColor: 'var(--color-paper)',
                            color: 'var(--color-ink-2)',
                          }}
                        >
                          Sign in first to open your account gate, then enter your{' '}
                          <code>LIFEOS-XXXX-XXXX</code> key.{' '}
                          <button
                            type="button"
                            onClick={() => setAuthModalOpen(true)}
                            className="underline font-medium ml-1 cursor-pointer"
                            style={{ color: 'var(--color-accent)' }}
                          >
                            Sign in now
                          </button>
                        </div>
                      )}
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FAQ Disclosure List */}
        <section id="faq" className="py-14 md:py-20">
          <div className="max-w-[1440px] mx-auto px-5 md:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-4">
                <h2
                  className="hm-display min-w-0 break-words"
                  style={{
                    fontSize: 'var(--text-section)',
                    lineHeight: 1.05,
                    color: 'var(--color-ink)',
                  }}
                >
                  Common questions.
                </h2>
              </div>

              <div className="lg:col-span-8 border-t" style={{ borderColor: 'var(--color-rule)' }}>
                {FAQ_ITEMS.map((item, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div
                      key={item.question}
                      className="border-b"
                      style={{ borderColor: 'var(--color-rule)' }}
                    >
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                      >
                        <span
                          className="text-base font-medium"
                          style={{ color: 'var(--color-ink)' }}
                        >
                          {item.question}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''
                            }`}
                          style={{ color: 'var(--color-muted)' }}
                        />
                      </button>
                      {isOpen && (
                        <p
                          className="pb-5 text-sm leading-relaxed max-w-[66ch]"
                          style={{ color: 'var(--color-ink-2)' }}
                        >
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

      {/* Colophon Footer */}
      <footer
        className="border-t py-12"
        style={{
          backgroundColor: 'var(--color-paper-2)',
          borderColor: 'var(--color-rule)',
        }}
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-8 border-b" style={{ borderColor: 'var(--color-rule)' }}>
            <div className="md:col-span-5">
              <div className="text-base font-medium mb-2" style={{ color: 'var(--color-ink)' }}>
                {BUSINESS_CONFIG.brandName}
              </div>
              <p className="text-sm leading-relaxed max-w-[42ch]" style={{ color: 'var(--color-muted)' }}>
                Private personal operating system with daily metrics, task views, time-blocking, and voice planning.
              </p>
            </div>

            <div className="md:col-span-4">
              <div className="text-sm font-medium mb-3" style={{ color: 'var(--color-ink)' }}>
                Company &amp; policies
              </div>
              <ul className="grid grid-cols-2 gap-y-2 gap-x-4 text-sm" style={{ color: 'var(--color-muted)' }}>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavLegal('/pricing')}
                    className="hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                  >
                    Pricing
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavLegal('/about')}
                    className="hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                  >
                    About us
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavLegal('/contact')}
                    className="hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                  >
                    Contact
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavLegal('/privacy')}
                    className="hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                  >
                    Privacy policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavLegal('/terms')}
                    className="hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                  >
                    Terms
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavLegal('/refund-policy')}
                    className="hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                  >
                    Refund policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => handleNavLegal('/shipping-policy')}
                    className="hover:text-[var(--color-ink)] transition-colors cursor-pointer"
                  >
                    Digital delivery
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3 text-sm space-y-1.5" style={{ color: 'var(--color-muted)' }}>
              <div className="font-medium mb-2" style={{ color: 'var(--color-ink)' }}>
                Support
              </div>
              <div>{BUSINESS_CONFIG.supportEmail}</div>
              <div>{BUSINESS_CONFIG.supportPhone}</div>
            </div>
          </div>

          <div
            className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs"
            style={{ color: 'var(--color-muted)' }}
          >
            <span>Legal entity: {BUSINESS_CONFIG.legalName}</span>
            <span>All user data isolated by authenticated Supabase policy</span>
          </div>
        </div>
      </footer>

      {/* Mobile Sticky Checkout Bar */}
      {showStickyMobileCta && (
        <div
          className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t px-4 py-3 pb-safe flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'color-mix(in oklab, var(--color-paper-2) 95%, transparent)',
            borderColor: 'var(--color-rule)',
          }}
        >
          <div>
            <div className="font-mono text-base font-medium" style={{ color: 'var(--color-ink)' }}>
              ₹{BUSINESS_CONFIG.priceInr} lifetime
            </div>
            <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
              One-time personal license
            </div>
          </div>
          <button
            type="button"
            onClick={scrollToPricing}
            className="midnight-btn-primary min-h-[44px] px-5 text-sm shrink-0 cursor-pointer"
          >
            Get access
          </button>
        </div>
      )}
    </div>
  );
};
