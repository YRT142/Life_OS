import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bot,
  CalendarRange,
  Check,
  CheckCircle2,
  ChevronDown,
  Compass,
  Droplets,
  Layers,
  LayoutGrid,
  Loader2,
  Minus,
  Plus,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react';
import { useSync } from '../store/SyncContext';
import { useLifeOS } from '../store/LifeOSContext';
import { BUSINESS_CONFIG } from '../config/business';
import { trackPageView, trackViewContent } from '../lib/metaPixel';
import { startRazorpayCheckout } from '../lib/razorpay';
import { navigateTo, type LegalPath } from '../pages/LegalPages';

const BENTO_FEATURES = [
  {
    icon: Activity,
    color: 'text-blue-400',
    title: 'Today Command Center & Water Tracker',
    desc: 'Live Triple Activity Rings, 3D animated liquid glass with slosh & haptics, and NLP Brain Dump.',
  },
  {
    icon: Bot,
    color: 'text-cyan-400',
    title: 'AI Life Co-Pilot',
    desc: 'Speak or type your messy day → auto-sorts time blocks, tasks & catches schedule overload.',
  },
  {
    icon: LayoutGrid,
    color: 'text-emerald-400',
    title: '5-View Interactive Task Builder',
    desc: 'Switch instantly between List, Kanban, Eisenhower Matrix, Calendar, and Timeline.',
  },
  {
    icon: CalendarRange,
    color: 'text-indigo-400',
    title: 'Smart Weekly Time-Blocking',
    desc: 'Drag-and-drop scheduling, 0.5h block resizing, conflict detection & mobile Day View.',
  },
  {
    icon: Compass,
    color: 'text-amber-400',
    title: '2027 Life Wheel & Infinite Mind Map',
    desc: '7-axis radar chart, Goal Cascade & pinch-to-zoom canvas connecting vision to today.',
  },
  {
    icon: Smartphone,
    color: 'text-rose-400',
    title: 'Private Cloud Sync + Android App Install',
    desc: 'Installs to your Android home screen, works offline, and locks data with Row-Level Security.',
  },
];

const FAQS = [
  {
    q: 'How do I get access after paying?',
    a: 'Your license activates automatically in under 1 second after Razorpay verifies payment. Just click Sign In using the same email address (Email/Password, Magic Link, or Google) and your full Life OS unlocks immediately.',
  },
  {
    q: 'Does it work on Android & iPhone?',
    a: 'Yes! Life OS is an installable Android PWA (with haptic feedback, bottom sheets, Day View swipe, and pinch-to-zoom Mind Map) and works smoothly on iPhone, Mac, and Windows browsers.',
  },
  {
    q: 'Is this a one-time payment or subscription?',
    a: `One-time payment of ₹${BUSINESS_CONFIG.priceInr}. Zero monthly subscriptions or hidden renewals—all Life OS 2.x updates are included.`,
  },
  {
    q: 'Is my personal data private?',
    a: '100%. Every account is isolated in Supabase PostgreSQL using strict Row-Level Security (RLS). Nobody else—including other users—can view or modify your tasks, habits, or journal.',
  },
  {
    q: 'What if I need support or a refund?',
    a: `Email ${BUSINESS_CONFIG.supportEmail} anytime. We offer a 7-day refund window if the app does not work as described or if a duplicate payment occurs.`,
  },
];

const FOOTER_LINKS: Array<{ path: LegalPath; label: string }> = [
  { path: '/pricing', label: 'Pricing' },
  { path: '/about', label: 'About Us' },
  { path: '/contact', label: 'Contact Us' },
  { path: '/privacy', label: 'Privacy Policy' },
  { path: '/terms', label: 'Terms & Conditions' },
  { path: '/refund-policy', label: 'Refund Policy' },
  { path: '/shipping-policy', label: 'Digital Delivery' },
];

export const SalesLanding: React.FC = () => {
  const { setAuthModalOpen } = useSync();
  const { showToast } = useLifeOS();

  const pricingRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLElement>(null);

  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [paidEmail, setPaidEmail] = useState<string | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showStickyCta, setShowStickyCta] = useState(false);

  // Non-persisted interactive teaser state for the Hero Live Demo Card
  const [demoWater, setDemoWater] = useState(5);
  const [demoTasksDone, setDemoTasksDone] = useState(3);
  const demoWaterRatio = Math.min(1, demoWater / 8);
  const demoPulse = Math.round(
    (demoTasksDone / 4) * 45 + 0.75 * 25 + demoWaterRatio * 30
  );

  useEffect(() => {
    trackPageView();
  }, []);

  // Track ViewContent once when #pricing enters viewport
  useEffect(() => {
    const el = pricingRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    let fired = false;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !fired) {
          fired = true;
          trackViewContent(BUSINESS_CONFIG.priceInr);
          obs.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // Show sticky mobile bottom CTA bar after scrolling past Hero
  useEffect(() => {
    const onScroll = () => {
      const heroBottom = heroRef.current?.getBoundingClientRect().bottom ?? 500;
      setShowStickyCta(heroBottom < 60);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const result = await startRazorpayCheckout(email);
    setBusy(false);

    if (result.ok && result.email) {
      setPaidEmail(result.email);
      showToast('Payment verified! Sign in with your email to launch Life OS.', 'success');
    } else if (result.error && result.error !== 'Checkout cancelled.') {
      showToast(result.error, 'error');
    }
  };

  const r1 = 44;
  const r2 = 34;
  const r3 = 24;
  const c1 = 2 * Math.PI * r1;
  const c2 = 2 * Math.PI * r2;
  const c3 = 2 * Math.PI * r3;

  return (
    <div className="min-h-[100dvh] bg-[#090C12] text-[#F5F5F5] flex flex-col overflow-x-hidden">
      {/* 1. Sticky Minimal Header */}
      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#090C12]/85 border-b border-white/[0.07]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Layers className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-xs sm:text-sm font-bold tracking-tight text-white leading-none">
                Not Another Planner
              </div>
              <div className="text-[10px] font-mono text-muted tracking-wider uppercase mt-0.5">
                Life OS · 2.0
              </div>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-muted">
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-white transition-colors"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pricing')}
              className="hover:text-white transition-colors"
            >
              Pricing
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('faq')}
              className="hover:text-white transition-colors"
            >
              FAQ
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-white transition-colors"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pricing')}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white shadow-md shadow-blue-600/25 transition-colors"
            >
              Get Access
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-14 space-y-16 sm:space-y-20 pb-24 md:pb-16">
        {/* 2. Hero Section + Interactive Mini Live Demo */}
        <section ref={heroRef} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300 text-[11px] font-mono">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              <span>Personal Operating System • Android &amp; Desktop</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
              Stop Juggling 5 Apps.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-cyan-300 to-violet-300">
                Run Your Entire Life on One OS.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Daily tasks, habits, hydration, time-blocking, 2027 goals, mind maps, and an AI
              Co-Pilot that sorts your day when you talk—privately synced to your own account.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => scrollToSection('pricing')}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-xl shadow-blue-600/30 transition-all"
              >
                <span>Unlock Lifetime Access — ₹{BUSINESS_CONFIG.priceInr}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="min-h-[44px] px-4 py-2 text-xs sm:text-sm font-medium text-slate-300 hover:text-white underline underline-offset-4"
              >
                Already Bought? Sign In
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] font-mono text-muted pt-1">
              <span>• One-Time Payment</span>
              <span>• Instant Account Unlock</span>
              <span>• Works Like a Native App on Android</span>
              <span>• 100% Private Sync</span>
            </div>
          </div>

          {/* Interactive Mini Live Demo Card */}
          <div className="lg:col-span-5">
            <div className="bento-card p-5 border-blue-500/30 glow-blue relative overflow-hidden space-y-4">
              <div className="absolute -top-14 -right-14 w-40 h-40 bg-blue-500/15 rounded-full blur-3xl pointer-events-none" />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-300">
                  Interactive Live Preview
                </span>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  Tap to try
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Animated Activity Rings */}
                <div className="p-3.5 rounded-xl bg-[#090C12]/80 border border-white/[0.07] flex flex-col items-center justify-between">
                  <div className="relative w-24 h-24 flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 104 104">
                      <circle cx="52" cy="52" r={r1} fill="none" stroke="rgba(59,130,246,0.15)" strokeWidth="7" />
                      <circle
                        cx="52"
                        cy="52"
                        r={r1}
                        fill="none"
                        stroke="#3B82F6"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={c1}
                        strokeDashoffset={c1 * (1 - demoTasksDone / 4)}
                        className="transition-all duration-500"
                      />
                      <circle cx="52" cy="52" r={r2} fill="none" stroke="rgba(16,185,129,0.15)" strokeWidth="7" />
                      <circle
                        cx="52"
                        cy="52"
                        r={r2}
                        fill="none"
                        stroke="#10B981"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={c2}
                        strokeDashoffset={c2 * 0.25}
                      />
                      <circle cx="52" cy="52" r={r3} fill="none" stroke="rgba(34,211,238,0.15)" strokeWidth="7" />
                      <circle
                        cx="52"
                        cy="52"
                        r={r3}
                        fill="none"
                        stroke="#22D3EE"
                        strokeWidth="7"
                        strokeLinecap="round"
                        strokeDasharray={c3}
                        strokeDashoffset={c3 * (1 - demoWaterRatio)}
                        className="transition-all duration-500"
                      />
                    </svg>
                    <span className="absolute text-sm font-bold font-mono text-white">
                      {demoPulse}%
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDemoTasksDone((n) => (n >= 4 ? 1 : n + 1))}
                    className="mt-2 w-full py-1.5 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/30 text-[11px] font-mono text-blue-300"
                  >
                    Task {demoTasksDone}/4 ✓
                  </button>
                </div>

                {/* Clickable Mini 3D Water Glass */}
                <div className="p-3.5 rounded-xl bg-[#090C12]/80 border border-white/[0.07] flex flex-col items-center justify-between">
                  <div className="flex items-center gap-1 text-[11px] font-mono text-cyan-300">
                    <Droplets className="w-3.5 h-3.5" />
                    <span>{demoWater}/8</span>
                  </div>
                  <svg width="64" height="78" viewBox="0 0 104 128" className="my-1">
                    <defs>
                      <clipPath id="demo-glass-clip">
                        <path d="M18 14 L86 14 L76 112 Q75 117 68 117 L36 117 Q29 117 28 112 Z" />
                      </clipPath>
                    </defs>
                    <path
                      d="M18 14 L86 14 L76 112 Q75 117 68 117 L36 117 Q29 117 28 112 Z"
                      fill="rgba(255,255,255,0.03)"
                      stroke="rgba(255,255,255,0.22)"
                      strokeWidth="2"
                    />
                    <g clipPath="url(#demo-glass-clip)">
                      <g
                        style={{
                          transform: `translateY(${117 - Math.round(demoWaterRatio * 96)}px)`,
                          transition: 'transform 0.45s cubic-bezier(0.34, 1.4, 0.64, 1)',
                        }}
                      >
                        <path
                          className="wave-layer-1"
                          d="M -120 0 Q -90 6 -60 0 T 0 0 T 60 0 T 120 0 T 180 0 V 130 H -120 Z"
                          fill="#0EA5E9"
                          opacity="0.9"
                        />
                      </g>
                    </g>
                  </svg>
                  <div className="flex items-center gap-1.5 w-full">
                    <button
                      type="button"
                      onClick={() => setDemoWater((w) => Math.max(0, w - 1))}
                      aria-label="Demo minus water"
                      className="p-1.5 rounded-lg bg-white/[0.06] text-white"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDemoWater((w) => Math.min(8, w + 1))}
                      aria-label="Demo plus water"
                      className="flex-1 py-1 rounded-lg bg-cyan-500/20 border border-cyan-500/40 text-cyan-200 text-[11px] font-mono font-bold flex items-center justify-center gap-0.5"
                    >
                      <Plus className="w-3 h-3" />
                      <span>250ml</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Compact Comparison Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bento-card p-6 border-white/[0.07] space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-rose-400">
              Generic To-Do Apps &amp; Cluttered Templates
            </div>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-400">
              {[
                'Separate apps for tasks, habits, calendar, and focus',
                'Monthly subscriptions that drain ₹500–₹1,500 every month',
                'Slow spreadsheets & bloated Notion pages on mobile',
                'No AI schedule reality check or sleep protection',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <X className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bento-card p-6 border-blue-500/35 bg-gradient-to-br from-blue-500/[0.07] to-cyan-500/[0.03] space-y-3">
            <div className="text-xs font-mono uppercase tracking-wider text-cyan-300">
              {BUSINESS_CONFIG.brandName}
            </div>
            <ul className="space-y-2.5 text-xs sm:text-sm text-slate-100">
              {[
                '1-tap micro-interactions + real-data analytics in one OS',
                `One-time ₹${BUSINESS_CONFIG.priceInr} lifetime unlock — zero recurring fees`,
                'Installable Android PWA with offline speed & haptic feedback',
                'AI Voice Co-Pilot auto-sorts messy dumps & guards your sleep',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 4. 6-Card Bento Feature Showcase */}
        <section id="features" className="space-y-6">
          <div className="text-center space-y-1.5">
            <span className="text-xs font-mono uppercase tracking-wider text-blue-400">
              Everything Inside
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              6 Workspaces Engineered to Work Together
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {BENTO_FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="bento-card p-5 space-y-2.5">
                  <Icon className={`w-5 h-5 ${f.color}`} />
                  <h3 className="text-sm font-bold text-white">{f.title}</h3>
                  <p className="text-xs text-muted leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. Transparent Pricing Card */}
        <section id="pricing" ref={pricingRef} className="max-w-lg mx-auto">
          <div className="bento-card p-6 sm:p-8 border-blue-500/40 glow-blue relative overflow-hidden">
            <div className="absolute -top-16 -right-16 w-44 h-44 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

            {paidEmail ? (
              <div className="space-y-4 text-center py-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                </div>
                <h2 className="text-xl font-bold text-white">License Activated!</h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Lifetime access is now unlocked for{' '}
                  <strong className="text-cyan-300">{paidEmail}</strong>. Sign in with that email
                  (or Google) to launch Life OS immediately.
                </p>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold flex items-center justify-center gap-2"
                >
                  <span>Sign In to Launch Life OS</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-5 relative z-10">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                      Personal Lifetime License
                    </span>
                    <div className="flex items-baseline gap-2.5 mt-1">
                      <span className="text-4xl sm:text-5xl font-extrabold font-mono text-white">
                        ₹{BUSINESS_CONFIG.priceInr}
                      </span>
                      <span className="text-sm font-mono text-muted line-through">
                        ₹{BUSINESS_CONFIG.originalPriceInr}
                      </span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-mono font-semibold">
                    Launch Offer
                  </span>
                </div>

                <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
                  {[
                    'All 6 Workspaces + 3D Water Tracker + Zen Focus Engine',
                    'AI Life Co-Pilot (Voice & Text Auto-Sorter + Coach)',
                    'Private Supabase Cloud Sync (up to 2 devices)',
                    'Installable Android PWA + Offline Mode',
                    'Lifetime access — no recurring fees',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <form onSubmit={handleCheckout} className="space-y-3 pt-1">
                  <div>
                    <label className="block text-xs text-muted mb-1">
                      Enter your email to activate your license
                    </label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@gmail.com"
                      className="w-full bg-[#090C12] border border-white/[0.12] rounded-xl px-3.5 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30"
                  >
                    {busy ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <span>Pay with UPI / GPay / PhonePe / Card</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </form>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="text-xs text-muted hover:text-cyan-300 transition-colors"
                  >
                    Have a License Key? Sign in to redeem it.
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 6. FAQ Accordion */}
        <section id="faq" className="max-w-2xl mx-auto space-y-4">
          <h2 className="text-xl sm:text-2xl font-bold text-white text-center">
            Frequently Asked Questions
          </h2>
          <div className="space-y-2.5">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={faq.q} className="bento-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left"
                  >
                    <span className="text-xs sm:text-sm font-semibold text-white">{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-muted shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-blue-400' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-slate-300 leading-relaxed border-t border-white/[0.06] pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* 7. Sticky Mobile Bottom CTA Bar (< 768px) */}
      {showStickyCta && !paidEmail && (
        <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 backdrop-blur-xl bg-[#090C12]/95 border-t border-white/[0.1] px-4 pt-2.5 pb-safe toast-enter">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-white">Lifetime Access</div>
              <div className="text-[11px] font-mono text-cyan-300">
                ₹{BUSINESS_CONFIG.priceInr}{' '}
                <span className="text-muted line-through">₹{BUSINESS_CONFIG.originalPriceInr}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => scrollToSection('pricing')}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-blue-600/25"
            >
              <span>Get Instant Access</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* 8. Razorpay-Compliant Footer */}
      <footer className="border-t border-white/[0.07] bg-[#070A0F] py-8 px-4 text-center text-xs text-muted space-y-4">
        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 max-w-4xl mx-auto">
          {FOOTER_LINKS.map((link) => (
            <button
              key={link.path}
              type="button"
              onClick={() => navigateTo(link.path)}
              className="hover:text-white transition-colors"
            >
              {link.label}
            </button>
          ))}
        </div>
        <div className="text-[11px] text-slate-500 space-y-1">
          <div>
            {BUSINESS_CONFIG.brandName} · Support: {BUSINESS_CONFIG.supportEmail}
          </div>
          <div>{BUSINESS_CONFIG.operationalAddress}</div>
        </div>
      </footer>
    </div>
  );
};
