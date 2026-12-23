import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Bot,
  CalendarRange,
  Check,
  CheckCircle2,
  Compass,
  Droplets,
  GitFork,
  Layers,
  Loader2,
  Lock,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { useSync } from '../store/SyncContext';
import { useLifeOS } from '../store/LifeOSContext';
import { trackPageView } from '../lib/metaPixel';
import { startRazorpayCheckout } from '../lib/razorpay';

const FEATURES = [
  {
    icon: Activity,
    color: 'text-blue-400',
    title: 'Triple Activity Rings',
    desc: 'Live concentric rings tracking Tasks, Habits & Vitals every second.',
  },
  {
    icon: Droplets,
    color: 'text-cyan-400',
    title: '3D Hydration Engine',
    desc: 'Layered wave physics, bubbles, haptics, streaks & intake log.',
  },
  {
    icon: Bot,
    color: 'text-emerald-400',
    title: 'AI Life Co-Pilot',
    desc: 'Voice or text brain dump → auto-sorted schedule & sleep reality check.',
  },
  {
    icon: CalendarRange,
    color: 'text-indigo-400',
    title: 'Resizable Time Blocking',
    desc: 'Drag-and-drop Day & Week views with automatic conflict detection.',
  },
  {
    icon: Compass,
    color: 'text-amber-400',
    title: '2027 Life Wheel & Pixels',
    desc: '7-axis radar chart, Goal Cascade & 365-day Year in Pixels heatmap.',
  },
  {
    icon: GitFork,
    color: 'text-rose-400',
    title: 'Infinite Mind Map + PWA',
    desc: 'Pinch-to-zoom canvas + installable Android app with cloud sync.',
  },
];

export const SalesLanding: React.FC = () => {
  const { setAuthModalOpen } = useSync();
  const { showToast } = useLifeOS();

  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [paidEmail, setPaidEmail] = useState<string | null>(null);

  useEffect(() => {
    trackPageView();
  }, []);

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

  return (
    <div className="min-h-[100dvh] bg-[#090C12] text-[#F5F5F5] flex flex-col overflow-x-hidden">
      {/* Sticky Top Header */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[#090C12]/85 border-b border-white/[0.07]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Layers className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white leading-none">
                Not Another Planner
              </div>
              <div className="text-[10px] font-mono text-muted tracking-wider uppercase mt-0.5">
                Life OS · 2.0
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-xs sm:text-sm font-medium text-white transition-colors whitespace-nowrap"
          >
            Already Bought? Sign In
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-16 space-y-16">
        {/* Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-300 text-xs font-mono">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              <span>One-Time Payment · Lifetime Cloud Sync + Android App</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.1]">
              Your Entire Life,{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 via-cyan-300 to-emerald-300">
                Engineered in One Dark OS.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Stop juggling 6 disconnected apps. Plan your day with an AI Co-Pilot, block your
              week, track hydration in 3D, map your 2027 goals, and sync privately across your
              phone and laptop.
            </p>

            <div className="flex flex-wrap items-center gap-4 text-xs text-muted pt-1">
              <span className="inline-flex items-center gap-1.5 text-slate-200">
                <Smartphone className="w-4 h-4 text-cyan-400" />
                Installable Android PWA
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-200">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                Private Encrypted Cloud Sync
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-200">
                <Lock className="w-4 h-4 text-blue-400" />
                Zero Subscriptions
              </span>
            </div>
          </div>

          {/* Lifetime Pricing & Instant Checkout Card */}
          <div className="lg:col-span-5">
            <div className="bento-card p-6 sm:p-7 border-blue-500/35 glow-blue relative overflow-hidden">
              <div className="absolute -top-16 -right-16 w-44 h-44 bg-cyan-500/15 rounded-full blur-3xl pointer-events-none" />

              {paidEmail ? (
                <div className="space-y-4 text-center py-4">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  </div>
                  <h2 className="text-xl font-bold text-white">License Activated!</h2>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Lifetime access is now active for{' '}
                    <strong className="text-cyan-300">{paidEmail}</strong>. Sign in with that exact
                    email (or Google) to unlock your workspace.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>Sign In to Launch Life OS</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div className="space-y-5 relative z-10">
                  <div className="flex items-baseline justify-between">
                    <div>
                      <span className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                        Founder&apos;s Lifetime Pass
                      </span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-4xl font-extrabold font-mono text-white">₹499</span>
                        <span className="text-xs text-muted line-through font-mono">₹1,999</span>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-mono font-semibold">
                      75% OFF
                    </span>
                  </div>

                  <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
                    {[
                      'All 6 Workspaces (Today, 5-View Tasks, Week, 2027, Maps, Me)',
                      'AI Life Co-Pilot (Voice & Text Auto-Sorter + Coach)',
                      'Private Supabase Cloud Sync across 2 devices',
                      'Installable Android App + Offline Support',
                      'All future Life OS 2.x updates included',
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
                        Your Email (used to unlock your account)
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@gmail.com"
                        className="w-full bg-[#090C12] border border-white/[0.12] rounded-xl px-3.5 py-2.5 text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-600/30 transition-all"
                    >
                      {busy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <span>Get Instant Access — ₹499</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                    <p className="text-[11px] text-center text-muted">
                      Instant UPI / GPay / PhonePe / Card checkout via Razorpay
                    </p>
                  </form>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Feature Showcase Grid */}
        <section className="space-y-5">
          <div className="text-center space-y-1">
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              Built for High-Agency Execution
            </h2>
            <p className="text-xs sm:text-sm text-muted">
              Every module works together seamlessly — zero bloat, zero ads, 100% yours.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="bento-card p-5 space-y-2">
                  <Icon className={`w-5 h-5 ${f.color}`} />
                  <h3 className="text-sm font-bold text-white">{f.title}</h3>
                  <p className="text-xs text-muted leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
};
