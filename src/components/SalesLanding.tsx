import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring } from 'framer-motion';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Layers,
  Lock,
  Minus,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BUSINESS_CONFIG } from '../config/business';
import { useBillingRegion } from '../context/BillingRegionContext';
import { startRazorpayCheckout } from '../lib/razorpay';
import { startDodoCheckout } from '../lib/dodo';
import {
  trackInitiateCheckout,
  trackPageView,
  trackViewContent,
} from '../lib/metaPixel';
import { useSync } from '../store/SyncContext';
import { useLifeOS } from '../store/LifeOSContext';
import { LegalPath, navigateTo } from '../pages/LegalPages';
import { LandingPreviewCard } from './landing/LandingPreviewCard';
import { soundEffects } from '../utils/soundEffects';
import { cn } from '../lib/utils';
import '../styles/landing.css';

export type LandingThemeId =
  | 'midnight-plum'
  | 'obsidian-emerald'
  | 'twilight-glass'
  | 'luminous-dawn';

/** Single-line switch to change the default storefront theme ('midnight-plum' | 'obsidian-emerald' | 'twilight-glass' | 'luminous-dawn') */
export const DEFAULT_LANDING_THEME: LandingThemeId = 'midnight-plum';

const LANDING_THEME_STORAGE_KEY = 'lifeos_theme';
const APP_THEME_STORAGE_KEY = 'nap_lifeos_theme';

const APP_THEME_BRIDGE: Record<LandingThemeId, string> = {
  'midnight-plum': 'plum',
  'obsidian-emerald': 'obsidian',
  'twilight-glass': 'twilight',
  'luminous-dawn': 'dawn',
};

const THEME_SWATCHES: Array<{
  id: LandingThemeId;
  label: string;
  dot: string;
  ring: string;
}> = [
  { id: 'midnight-plum', label: 'Midnight Plum', dot: '#E8A5B8', ring: '#F4C97A' },
  { id: 'obsidian-emerald', label: 'Obsidian Emerald', dot: '#22C55E', ring: '#060908' },
  { id: 'twilight-glass', label: 'Twilight Glass', dot: '#818CF8', ring: '#60A5FA' },
  { id: 'luminous-dawn', label: 'Luminous Dawn', dot: '#FAF6F2', ring: '#3D6B5B' },
];

function readInitialTheme(): LandingThemeId {
  if (typeof window === 'undefined') return DEFAULT_LANDING_THEME;
  try {
    const saved = window.localStorage.getItem(LANDING_THEME_STORAGE_KEY);
    if (
      saved === 'midnight-plum' ||
      saved === 'obsidian-emerald' ||
      saved === 'twilight-glass' ||
      saved === 'luminous-dawn'
    ) {
      return saved;
    }
  } catch {
    // ignore storage restriction
  }
  return DEFAULT_LANDING_THEME;
}

const SETUP_STEPS = [
  {
    num: '01',
    title: 'Copy 1 Prompt',
    body: 'Paste our guided prompt into ChatGPT or Gemini — free tiers work seamlessly.',
  },
  {
    num: '02',
    title: 'Answer Your Goals',
    body: 'AI interviews you in plain English and generates your complete 2027 blueprint.',
  },
  {
    num: '03',
    title: 'Paste & Execute',
    body: 'Drop it into Life OS and your year, tasks, weekly blocks, and habits are ready.',
  },
];

const BENTO_FEATURES: Array<{
  id: string;
  title: string;
  subtitle: string;
  span?: string;
  visual: React.ReactNode;
}> = [
  {
    id: 'wheel',
    title: '2027 Life Wheel & Execution Blueprint',
    subtitle: 'Score 7 life pillars, map Q1–Q4 milestones, and preview Day 1 to Day 365 compounding.',
    visual: (
      <svg viewBox="0 0 180 78" className="w-full h-20" aria-hidden="true">
        <circle cx="46" cy="39" r="28" fill="none" stroke="var(--lp-border)" strokeWidth="1" />
        <circle cx="46" cy="39" r="16" fill="none" stroke="var(--lp-border)" strokeWidth="1" />
        <polygon
          points="46,12 69,24 66,52 46,64 24,52 22,25"
          fill="var(--lp-accent-soft)"
          stroke="var(--lp-accent)"
          strokeWidth="1.8"
        />
        <line x1="94" y1="22" x2="156" y2="22" stroke="var(--lp-border)" strokeWidth="5" strokeLinecap="round" />
        <line x1="94" y1="22" x2="140" y2="22" stroke="var(--lp-accent)" strokeWidth="5" strokeLinecap="round" />
        <line x1="94" y1="40" x2="156" y2="40" stroke="var(--lp-border)" strokeWidth="5" strokeLinecap="round" />
        <line x1="94" y1="40" x2="128" y2="40" stroke="var(--lp-accent-2)" strokeWidth="5" strokeLinecap="round" />
        <line x1="94" y1="58" x2="156" y2="58" stroke="var(--lp-border)" strokeWidth="5" strokeLinecap="round" />
        <line x1="94" y1="58" x2="148" y2="58" stroke="var(--lp-accent)" strokeWidth="5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'copilot',
    title: 'AI Co-Pilot & Auto-Router',
    subtitle: 'Speak or type a messy brain dump and review structured tasks, time blocks, and warnings.',
    visual: (
      <svg viewBox="0 0 180 78" className="w-full h-20" aria-hidden="true">
        <rect x="10" y="14" width="66" height="48" rx="10" fill="var(--lp-well)" stroke="var(--lp-border)" />
        <line x1="20" y1="30" x2="62" y2="30" stroke="var(--lp-muted)" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="20" y1="40" x2="54" y2="40" stroke="var(--lp-muted)" strokeWidth="2.5" strokeLinecap="round" opacity="0.65" />
        <line x1="20" y1="50" x2="46" y2="50" stroke="var(--lp-muted)" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
        <path d="M82 38 L100 38" stroke="var(--lp-accent)" strokeWidth="2" strokeDasharray="3 3" />
        <circle cx="100" cy="38" r="3" fill="var(--lp-accent)" />
        <rect x="108" y="14" width="62" height="19" rx="6" fill="var(--lp-accent-soft)" stroke="var(--lp-accent)" strokeWidth="1" />
        <rect x="108" y="42" width="62" height="19" rx="6" fill="var(--lp-well)" stroke="var(--lp-border-strong)" strokeWidth="1" />
        <line x1="118" y1="23.5" x2="154" y2="23.5" stroke="var(--lp-accent)" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="118" y1="51.5" x2="148" y2="51.5" stroke="var(--lp-accent-2)" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'drip',
    title: '18+ Proven Frameworks & DRIP Matrix',
    subtitle: 'Atomic Habits, Eisenhower, Deep Work, and charging vs. draining energy tags built in.',
    visual: (
      <svg viewBox="0 0 180 78" className="w-full h-20" aria-hidden="true">
        <rect x="18" y="10" width="66" height="26" rx="7" fill="var(--lp-accent-soft)" stroke="var(--lp-accent)" />
        <rect x="94" y="10" width="66" height="26" rx="7" fill="var(--lp-well)" stroke="var(--lp-border-strong)" />
        <rect x="18" y="42" width="66" height="26" rx="7" fill="var(--lp-well)" stroke="var(--lp-border)" />
        <rect x="94" y="42" width="66" height="26" rx="7" fill="var(--lp-well)" stroke="var(--lp-border)" />
        <circle cx="32" cy="23" r="4" fill="var(--lp-accent)" />
        <circle cx="108" cy="23" r="4" fill="var(--lp-accent-2)" />
        <circle cx="32" cy="55" r="4" fill="var(--lp-muted)" opacity="0.5" />
        <circle cx="108" cy="55" r="4" fill="var(--lp-muted)" opacity="0.35" />
        <line x1="42" y1="23" x2="72" y2="23" stroke="var(--lp-text)" strokeWidth="2.5" strokeLinecap="round" opacity="0.7" />
        <line x1="118" y1="23" x2="148" y2="23" stroke="var(--lp-text)" strokeWidth="2.5" strokeLinecap="round" opacity="0.55" />
      </svg>
    ),
  },
  {
    id: 'focus',
    title: 'Focus Room & Weekly Time Blocking',
    subtitle: 'Drag-resize calendar blocks with conflict alerts, plus a distraction-free focus timer & brown noise.',
    visual: (
      <svg viewBox="0 0 180 78" className="w-full h-20" aria-hidden="true">
        {[16, 46, 76, 106, 136].map((x) => (
          <line key={x} x1={x} y1="10" x2={x} y2="68" stroke="var(--lp-border)" strokeWidth="1" />
        ))}
        <rect x="20" y="16" width="52" height="18" rx="6" fill="var(--lp-accent-soft)" stroke="var(--lp-accent)" />
        <rect x="50" y="40" width="64" height="20" rx="6" fill="var(--lp-well)" stroke="var(--lp-accent-2)" />
        <rect x="112" y="18" width="46" height="30" rx="6" fill="var(--lp-accent-soft)" stroke="var(--lp-border-strong)" />
      </svg>
    ),
  },
  {
    id: 'health',
    title: 'Habits, Water, Sleep & Growth Tree',
    subtitle: 'Pouring water vessel, draggable sleep arc, streaks, medals, and a living canopy fueled by XP.',
    visual: (
      <svg viewBox="0 0 180 78" className="w-full h-20" aria-hidden="true">
        <circle cx="48" cy="39" r="26" fill="none" stroke="var(--lp-border)" strokeWidth="5" />
        <circle cx="48" cy="39" r="26" fill="none" stroke="var(--lp-accent)" strokeWidth="5" strokeDasharray="118 48" strokeLinecap="round" />
        <circle cx="48" cy="39" r="17" fill="none" stroke="var(--lp-accent-2)" strokeWidth="4" strokeDasharray="78 30" strokeLinecap="round" />
        <path d="M108 66 Q116 40 124 22 Q132 40 140 66 Z" fill="var(--lp-border)" />
        <circle cx="124" cy="28" r="16" fill="var(--lp-accent)" fillOpacity="0.65" />
        <circle cx="110" cy="38" r="10" fill="var(--lp-accent)" fillOpacity="0.48" />
        <circle cx="138" cy="37" r="10" fill="var(--lp-accent-2)" fillOpacity="0.58" />
      </svg>
    ),
  },
  {
    id: 'standalone',
    title: 'Standalone App — Desktop & Android',
    subtitle: 'Installs directly to your home screen, works offline, and saves automatically to your personal account.',
    visual: (
      <svg viewBox="0 0 180 78" className="w-full h-20" aria-hidden="true">
        <rect x="20" y="14" width="96" height="54" rx="8" fill="var(--lp-well)" stroke="var(--lp-border-strong)" />
        <rect x="28" y="22" width="38" height="10" rx="3" fill="var(--lp-accent-soft)" />
        <rect x="28" y="38" width="80" height="22" rx="4" fill="var(--lp-border)" opacity="0.5" />
        <rect x="128" y="18" width="32" height="50" rx="7" fill="var(--lp-card-solid)" stroke="var(--lp-accent)" strokeWidth="1.5" />
        <rect x="134" y="26" width="20" height="26" rx="3" fill="var(--lp-accent-soft)" />
        <circle cx="144" cy="60" r="2.2" fill="var(--lp-accent)" />
      </svg>
    ),
  },
];

const PRICING_CHECKLIST = [
  'Lifetime access — zero monthly fees or recurring charges',
  'All future 2027 updates included automatically',
  'AI Year Architect + 18+ proven execution frameworks',
  'All 4 atmospheric themes (Plum, Emerald, Twilight, Dawn)',
  'Standalone Desktop & Android install with offline mode',
];

function getFaqs(priceDisplay: string, supportEmail: string) {
  return [
    {
      q: 'Is this really a one-time payment with zero monthly fees?',
      a: `Yes. You pay ${priceDisplay} once for your personal lifetime license. There are zero recurring charges, hidden add-ons, or locked tiers.`,
    },
    {
      q: 'Does it work on both Android and Desktop?',
      a: 'Yes. Open it in any desktop browser or install it straight from Chrome on Android as a standalone home-screen app with bottom navigation, touch controls, and offline support.',
    },
    {
      q: 'Do I need Notion or paid ChatGPT to use it?',
      a: 'No. Not Another Planner is a standalone web app — no Notion required. The 60-second setup prompt works cleanly with the free tiers of ChatGPT, Gemini, or Claude, and you can also plan directly inside the app.',
    },
    {
      q: 'How do I get access after paying?',
      a: `Your email unlocks immediately once payment verifies. Tap Login in the header and sign in using that exact email (Google or email/password). If you ever need help or a refund within 7 days, write to ${supportEmail}.`,
    },
  ];
}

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

  const [theme, setTheme] = useState<LandingThemeId>(readInitialTheme);
  const [muted, setMuted] = useState(() => soundEffects.isMuted());
  const [checkoutEmail, setCheckoutEmail] = useState('');
  const [paying, setPaying] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [paidEmail, setPaidEmail] = useState<string | null>(null);
  const [showKeyHint, setShowKeyHint] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [showStickyMobileBar, setShowStickyMobileBar] = useState(false);

  const heroCtaRef = useRef<HTMLDivElement | null>(null);
  const pricingRef = useRef<HTMLElement | null>(null);
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const viewContentSentRef = useRef(false);

  const { scrollYProgress } = useScroll();
  const progressScaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  // Persist landing theme and bridge to app theme key + <html> data-theme
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', theme);
      if (theme === 'luminous-dawn') {
        document.documentElement.classList.remove('dark');
      } else {
        document.documentElement.classList.add('dark');
      }
    }
    try {
      window.localStorage.setItem(LANDING_THEME_STORAGE_KEY, theme);
      window.localStorage.setItem(APP_THEME_STORAGE_KEY, APP_THEME_BRIDGE[theme]);
    } catch {
      // ignore storage restriction
    }
  }, [theme]);

  // Meta Pixel PageView & Sound subscription
  useEffect(() => {
    trackPageView();
    return soundEffects.subscribe(setMuted);
  }, []);

  // Meta Pixel ViewContent when pricing enters viewport
  useEffect(() => {
    const el = pricingRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting) && !viewContentSentRef.current) {
          viewContentSentRef.current = true;
          trackViewContent(numericPrice, currencyCode);
        }
      },
      { threshold: 0.2 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [numericPrice, currencyCode]);

  // Slide up sticky mobile bottom buy bar once hero CTA scrolls out of view
  useEffect(() => {
    const el = heroCtaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        setShowStickyMobileBar(!entry.isIntersecting && window.scrollY > 120);
      },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const handleSelectTheme = (next: LandingThemeId) => {
    soundEffects.playSoftClick();
    setTheme(next);
  };

  const handleBuyCtaClick = () => {
    soundEffects.playSoftClick();
    trackInitiateCheckout(numericPrice, currencyCode);
    pricingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      emailInputRef.current?.focus({ preventScroll: true });
    }, 380);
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

  const faqs = getFaqs(priceDisplay, BUSINESS_CONFIG.supportEmail);
  const competitorAnchor =
    region === 'IN'
      ? '₹500–₹1,000+ or recurring monthly fees'
      : '$10–$25/mo in recurring monthly fees';

  return (
    <div
      data-landing-theme={theme}
      className="lp-root min-h-[100dvh] flex flex-col relative overflow-x-clip"
    >
      {/* Top scroll progress hairline */}
      <motion.div
        aria-hidden="true"
        style={{
          scaleX: progressScaleX,
          transformOrigin: '0% 50%',
          background: 'var(--lp-cta-bg)',
        }}
        className="fixed top-0 inset-x-0 h-[2px] z-50 pointer-events-none"
      />

      {/* Ambient Bokeh Glow & Subtle Dot Grid (pointer-events-none) */}
      <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden" aria-hidden="true">
        <div className="absolute inset-0 lp-dot-grid" />
        <div
          className="absolute -top-32 left-1/2 -translate-x-1/2 w-[780px] h-[520px] rounded-full blur-[120px]"
          style={{ background: 'var(--lp-glow-a)' }}
        />
        <div
          className="absolute top-[18%] -right-40 w-[520px] h-[440px] rounded-full blur-[130px]"
          style={{ background: 'var(--lp-glow-b)' }}
        />
        <div
          className="absolute bottom-[10%] -left-44 w-[500px] h-[440px] rounded-full blur-[130px]"
          style={{ background: 'var(--lp-glow-c)' }}
        />
      </div>

      {/* 1. STICKY GLASS NAVBAR */}
      <header className="lp-nav sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-2">
          {/* Left: Brand Mark */}
          <a
            href="#top"
            className="flex items-center gap-2 min-w-0 shrink"
            aria-label="Not Another Planner home"
          >
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: 'var(--lp-cta-bg)', color: 'var(--lp-cta-ink)' }}
            >
              <Layers className="w-4 h-4" />
            </span>
            <span className="font-semibold text-sm tracking-tight sm:hidden whitespace-nowrap" style={{ color: 'var(--lp-text)' }}>
              Life OS
            </span>
            <span className="hidden sm:inline font-semibold text-sm tracking-tight whitespace-nowrap" style={{ color: 'var(--lp-text)' }}>
              Not Another Planner
            </span>
          </a>

          {/* Right: 4-Theme Swatch Switcher + Login + Get Access */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <div
              role="group"
              aria-label="Choose landing theme"
              className="flex items-center gap-1 px-1.5 py-1 rounded-full border"
              style={{
                backgroundColor: 'var(--lp-well)',
                borderColor: 'var(--lp-border)',
              }}
            >
              {THEME_SWATCHES.map((sw) => {
                const active = sw.id === theme;
                return (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => handleSelectTheme(sw.id)}
                    title={sw.label}
                    aria-label={`Switch theme to ${sw.label}`}
                    aria-pressed={active}
                    className={cn(
                      'w-4 h-4 sm:w-5 sm:h-5 rounded-full transition-transform cursor-pointer',
                      active ? 'scale-110' : 'opacity-70 hover:opacity-100'
                    )}
                    style={{
                      backgroundColor: sw.dot,
                      boxShadow: active
                        ? `0 0 0 2px var(--lp-card-solid), 0 0 0 3.5px ${sw.ring}`
                        : `inset 0 0 0 1px rgba(0,0,0,0.22)`,
                    }}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                soundEffects.toggleMute();
              }}
              aria-label={muted ? 'Unmute interactive sounds' : 'Mute interactive sounds'}
              className="hidden sm:flex w-8 h-8 rounded-full items-center justify-center lp-btn-secondary cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                soundEffects.playSoftClick();
                setAuthModalOpen(true);
              }}
              className="hidden sm:inline-flex px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-opacity hover:opacity-100 opacity-85"
              style={{ color: 'var(--lp-text-2)' }}
            >
              Login
            </button>

            <button
              type="button"
              onClick={handleBuyCtaClick}
              className="lp-btn-primary px-3.5 sm:px-4 h-9 rounded-full text-xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Get Access</span>
              <ArrowRight className="w-3.5 h-3.5 hidden sm:inline" />
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="relative z-10 flex-1">
        {/* 2. ABOVE-THE-FOLD HERO + INTERACTIVE LIVE PREVIEW */}
        <section className="px-4 sm:px-6 pt-12 sm:pt-16 pb-16 sm:pb-24">
          <div className="max-w-5xl mx-auto text-center space-y-6">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-[11px] lp-mono tracking-wider"
              style={{
                backgroundColor: 'var(--lp-accent-soft)',
                borderColor: 'var(--lp-border-strong)',
                color: 'var(--lp-accent)',
              }}
            >
              <Sparkles className="w-3 h-3" />
              <span>2027 LIFE OS • DESKTOP &amp; ANDROID</span>
            </motion.div>

            <motion.h1
              initial={prefersReducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.52, delay: 0.05, ease: [0.2, 0.8, 0.2, 1] }}
              className="lp-serif text-5xl sm:text-6xl lg:text-7xl leading-[1.03] tracking-tight max-w-4xl mx-auto"
              style={{ color: 'var(--lp-text)' }}
            >
              Your entire 2027 in one{' '}
              <em className="italic" style={{ color: 'var(--lp-accent)' }}>
                living
              </em>{' '}
              workspace.
            </motion.h1>

            <motion.p
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1, ease: [0.2, 0.8, 0.2, 1] }}
              className="text-base sm:text-lg leading-relaxed max-w-2xl mx-auto"
              style={{ color: 'var(--lp-text-2)' }}
            >
              Stop fixing Notion templates you quit by Jan 10. Paste one AI prompt, generate your
              full 2027 roadmap, and run your habits, focus, and daily rhythm in 60 seconds.
            </motion.p>

            {/* Primary CTA + Trust micro-line */}
            <motion.div
              ref={heroCtaRef}
              initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.16, ease: [0.2, 0.8, 0.2, 1] }}
              className="flex flex-col items-center gap-3 pt-1"
            >
              <button
                type="button"
                onClick={handleBuyCtaClick}
                className="lp-btn-primary w-full sm:w-auto min-h-[54px] px-8 rounded-full text-sm sm:text-base inline-flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <span>Unlock Lifetime Access — {priceDisplay} Once</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs" style={{ color: 'var(--lp-muted)' }}>
                <span>One-time payment</span>
                <span>•</span>
                <span>Zero monthly fees</span>
                <span>•</span>
                <span>Instant access</span>
              </div>

              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="sm:hidden text-xs underline underline-offset-4 cursor-pointer"
                style={{ color: 'var(--lp-text-2)' }}
              >
                Already purchased? Login here
              </button>
            </motion.div>

            {/* Live Interactive Preview Frame */}
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.62, delay: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
              className="pt-8 sm:pt-12"
            >
              <LandingPreviewCard />
            </motion.div>
          </div>
        </section>

        {/* 3. THE 60-SECOND AI SETUP ("How It Works") */}
        <section className="px-4 sm:px-6 py-16 sm:py-24 border-t" style={{ borderColor: 'var(--lp-border)' }}>
          <div className="max-w-5xl mx-auto space-y-10">
            <div className="text-center space-y-2.5">
              <div className="text-xs lp-mono uppercase tracking-widest" style={{ color: 'var(--lp-accent)' }}>
                60-Second AI Setup
              </div>
              <h2 className="lp-serif text-4xl sm:text-5xl" style={{ color: 'var(--lp-text)' }}>
                From blank page to full year in three steps.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
              {SETUP_STEPS.map((step, idx) => (
                <motion.div
                  key={step.num}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.45, delay: idx * 0.08, ease: [0.2, 0.8, 0.2, 1] }}
                  className="lp-glass lp-glass-hover rounded-3xl p-6 space-y-3"
                >
                  <span
                    className="inline-flex items-center justify-center px-2.5 py-1 rounded-full text-xs lp-mono font-bold"
                    style={{
                      backgroundColor: 'var(--lp-accent-soft)',
                      color: 'var(--lp-accent)',
                    }}
                  >
                    {step.num}
                  </span>
                  <h3 className="text-lg font-semibold" style={{ color: 'var(--lp-text)' }}>
                    {step.title}
                  </h3>
                  <p className="text-sm leading-relaxed" style={{ color: 'var(--lp-text-2)' }}>
                    {step.body}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* 4. BENTO FEATURE SHOWCASE */}
        <section className="px-4 sm:px-6 py-16 sm:py-24 border-t" style={{ borderColor: 'var(--lp-border)' }}>
          <div className="max-w-5xl mx-auto space-y-10">
            <div className="text-center space-y-2.5">
              <div className="text-xs lp-mono uppercase tracking-widest" style={{ color: 'var(--lp-accent)' }}>
                Everything Included
              </div>
              <h2 className="lp-serif text-4xl sm:text-5xl" style={{ color: 'var(--lp-text)' }}>
                Everything inside one calm workspace.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {BENTO_FEATURES.map((feat, idx) => (
                <motion.div
                  key={feat.id}
                  initial={prefersReducedMotion ? false : { opacity: 0, y: 22 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.12 }}
                  transition={{ duration: 0.44, delay: idx * 0.06, ease: [0.2, 0.8, 0.2, 1] }}
                  className={cn(
                    'lp-glass lp-glass-hover rounded-3xl p-5 flex flex-col justify-between gap-4',
                    feat.span
                  )}
                >
                  <div className="lp-glass-well rounded-2xl p-3">{feat.visual}</div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold leading-snug" style={{ color: 'var(--lp-text)' }}>
                      {feat.title}
                    </h3>
                    <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--lp-muted)' }}>
                      {feat.subtitle}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. PRICE-ANCHOR COMPARISON */}
        <section className="px-4 sm:px-6 py-16 sm:py-24 border-t" style={{ borderColor: 'var(--lp-border)' }}>
          <div className="max-w-4xl mx-auto space-y-10">
            <div className="text-center space-y-2.5">
              <div className="text-xs lp-mono uppercase tracking-widest" style={{ color: 'var(--lp-accent)' }}>
                Honest Value
              </div>
              <h2 className="lp-serif text-4xl sm:text-5xl" style={{ color: 'var(--lp-text)' }}>
                Why pay monthly for basic planners?
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
              {/* Left: Muted */}
              <div className="lp-glass rounded-3xl p-6 sm:p-7 space-y-4 opacity-80">
                <div className="text-xs lp-mono uppercase tracking-wider" style={{ color: 'var(--lp-muted)' }}>
                  Other Planners &amp; Monthly Apps
                </div>
                <ul className="space-y-3 text-sm" style={{ color: 'var(--lp-text-2)' }}>
                  {[
                    competitorAnchor,
                    'Hours wasted organizing blank templates',
                    'Split across 4 separate apps',
                    'Abandoned by Week 2',
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <Minus className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--lp-muted)' }} />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Right: Glowing Accent Border */}
              <div
                className="lp-glass rounded-3xl p-6 sm:p-7 space-y-4 relative overflow-hidden"
                style={{
                  borderColor: 'var(--lp-border-strong)',
                  boxShadow: '0 0 0 1px var(--lp-border-strong), 0 24px 56px -22px var(--lp-glow-a)',
                }}
              >
                <div
                  className="text-xs lp-mono uppercase tracking-wider font-semibold"
                  style={{ color: 'var(--lp-accent)' }}
                >
                  Not Another Planner — Life OS
                </div>
                <ul className="space-y-3 text-sm font-medium" style={{ color: 'var(--lp-text)' }}>
                  {[
                    `One-time ${priceDisplay} • Lifetime access`,
                    'AI builds your full 2027 in 60 seconds',
                    '18+ frameworks + daily health & focus',
                    '4 atmospheric themes included',
                  ].map((line) => (
                    <li key={line} className="flex items-start gap-2.5">
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5"
                        style={{ backgroundColor: 'var(--lp-accent-soft)', color: 'var(--lp-accent)' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* 6. SINGLE FOCUSED PRICING CARD */}
        <section
          id="pricing"
          ref={pricingRef}
          className="px-4 sm:px-6 py-16 sm:py-24 border-t"
          style={{ borderColor: 'var(--lp-border)' }}
        >
          <div className="max-w-xl mx-auto">
            <motion.div
              initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.48, ease: [0.2, 0.8, 0.2, 1] }}
              className="lp-glass rounded-3xl p-6 sm:p-9 space-y-6"
              style={{
                borderColor: 'var(--lp-border-strong)',
                boxShadow: '0 0 0 1px var(--lp-border-strong), 0 32px 72px -28px var(--lp-glow-a)',
              }}
            >
              <div className="text-center space-y-2 pb-5 border-b" style={{ borderColor: 'var(--lp-border)' }}>
                <span
                  className="inline-flex items-center px-3 py-1 rounded-full text-[11px] lp-mono uppercase tracking-wider font-semibold"
                  style={{
                    backgroundColor: 'var(--lp-accent-soft)',
                    color: 'var(--lp-accent)',
                  }}
                >
                  Launch Offer • One-Time Payment
                </span>

                <div className="flex items-baseline justify-center gap-3 pt-2">
                  <span className="text-xl lp-mono line-through" style={{ color: 'var(--lp-muted)' }}>
                    {comparePriceDisplay}
                  </span>
                  <span className="text-5xl sm:text-6xl font-bold lp-mono" style={{ color: 'var(--lp-text)' }}>
                    {priceDisplay}
                  </span>
                </div>
                <div className="text-xs lp-mono uppercase tracking-wider" style={{ color: 'var(--lp-accent)' }}>
                  One-Time • Personal Lifetime License
                </div>
              </div>

              <ul className="space-y-3 text-sm" style={{ color: 'var(--lp-text-2)' }}>
                {PRICING_CHECKLIST.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--lp-accent)' }} />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {paidEmail ? (
                <div
                  className="p-5 rounded-2xl border space-y-3 text-center"
                  style={{
                    backgroundColor: 'var(--lp-accent-soft)',
                    borderColor: 'var(--lp-border-strong)',
                  }}
                >
                  <div className="text-base font-semibold" style={{ color: 'var(--lp-text)' }}>
                    License activated for {paidEmail}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--lp-text-2)' }}>
                    Payment verified. Sign in with this email to open your private Life OS workspace immediately.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="lp-btn-primary w-full min-h-[48px] rounded-full text-sm cursor-pointer"
                  >
                    Sign In with {paidEmail}
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCheckout} className="space-y-3.5" noValidate>
                  <div>
                    <label
                      htmlFor="lp-checkout-email"
                      className="block text-xs font-medium mb-1.5"
                      style={{ color: 'var(--lp-text-2)' }}
                    >
                      Your email (for instant account unlock)
                    </label>
                    <input
                      ref={emailInputRef}
                      id="lp-checkout-email"
                      type="email"
                      required
                      autoComplete="email"
                      inputMode="email"
                      value={checkoutEmail}
                      onChange={(e) => setCheckoutEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="lp-input w-full min-h-[48px] rounded-xl px-4 text-base"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={paying}
                    className="lp-btn-primary w-full min-h-[52px] rounded-full text-sm sm:text-base inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    <span>
                      {paying
                        ? region === 'GLOBAL'
                          ? 'Redirecting to Checkout...'
                          : 'Opening Checkout...'
                        : `Unlock Lifetime Access — ${priceDisplay}`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {checkoutError && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-medium"
                      style={{ color: theme === 'luminous-dawn' ? '#9F1239' : '#FECDD3' }}
                    >
                      {checkoutError}
                    </div>
                  )}

                  <div
                    className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-1 text-[11px] lp-mono"
                    style={{ color: 'var(--lp-muted)' }}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" style={{ color: 'var(--lp-accent)' }} />
                      {paymentBadgeText}
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" style={{ color: 'var(--lp-accent)' }} />
                      Instant Unlock
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1">
                      <Smartphone className="w-3 h-3" style={{ color: 'var(--lp-accent)' }} />
                      Zero Recurring Charges
                    </span>
                  </div>

                  <div className="text-center pt-1">
                    <button
                      type="button"
                      onClick={() => setShowKeyHint((p) => !p)}
                      className="text-xs underline underline-offset-4 cursor-pointer"
                      style={{ color: 'var(--lp-muted)' }}
                    >
                      Have a License Key?
                    </button>
                    {showKeyHint && (
                      <div className="mt-2 p-3 rounded-xl lp-glass-well text-xs" style={{ color: 'var(--lp-text-2)' }}>
                        Sign in to enter your <code className="lp-mono">LIFEOS-XXXX-XXXX</code> key.{' '}
                        <button
                          type="button"
                          onClick={() => setAuthModalOpen(true)}
                          className="font-semibold underline ml-1 cursor-pointer"
                          style={{ color: 'var(--lp-accent)' }}
                        >
                          Open Login
                        </button>
                      </div>
                    )}
                  </div>
                </form>
              )}
            </motion.div>
          </div>
        </section>

        {/* 7. COMPACT FAQ ACCORDION */}
        <section id="faq" className="px-4 sm:px-6 py-16 sm:py-24 border-t" style={{ borderColor: 'var(--lp-border)' }}>
          <div className="max-w-2xl mx-auto space-y-8">
            <h2 className="lp-serif text-3xl sm:text-4xl text-center" style={{ color: 'var(--lp-text)' }}>
              Questions, answered.
            </h2>

            <div className="space-y-3">
              {faqs.map((item, idx) => {
                const open = openFaq === idx;
                return (
                  <div key={item.q} className="lp-glass rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => {
                        soundEffects.playSoftClick();
                        setOpenFaq(open ? null : idx);
                      }}
                      className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="text-sm sm:text-base font-medium" style={{ color: 'var(--lp-text)' }}>
                        {item.q}
                      </span>
                      <ChevronDown
                        className={cn(
                          'w-4 h-4 shrink-0 transition-transform duration-200',
                          open && 'rotate-180'
                        )}
                        style={{ color: 'var(--lp-accent)' }}
                      />
                    </button>
                    {open && (
                      <div
                        className="px-5 pb-4 text-xs sm:text-sm leading-relaxed"
                        style={{ color: 'var(--lp-text-2)' }}
                      >
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Compliant Public Footer */}
      <footer
        className="relative z-10 border-t py-10 pb-28 md:pb-12"
        style={{ borderColor: 'var(--lp-border)', backgroundColor: 'var(--lp-well)' }}
      >
        <div className="max-w-5xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
            <div className="space-y-1.5 max-w-xs">
              <div className="flex items-center gap-2">
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center"
                  style={{ background: 'var(--lp-cta-bg)', color: 'var(--lp-cta-ink)' }}
                >
                  <Layers className="w-3.5 h-3.5" />
                </span>
                <span className="text-sm font-semibold" style={{ color: 'var(--lp-text)' }}>
                  {BUSINESS_CONFIG.brandName}
                </span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--lp-muted)' }}>
                Support: {BUSINESS_CONFIG.supportEmail}
              </p>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs" style={{ color: 'var(--lp-text-2)' }}>
              {(
                [
                  { path: '/about', label: 'About' },
                  { path: '/pricing', label: 'Pricing' },
                  { path: '/contact', label: 'Contact' },
                  { path: '/privacy', label: 'Privacy' },
                  { path: '/terms', label: 'Terms' },
                  { path: '/refund-policy', label: 'Refunds' },
                  { path: '/shipping-policy', label: 'Digital Delivery' },
                ] as Array<{ path: LegalPath; label: string }>
              ).map((link) => (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => navigateTo(link.path)}
                  className="hover:underline underline-offset-4 cursor-pointer"
                >
                  {link.label}
                </button>
              ))}
            </div>
          </div>

          <div
            className="pt-4 border-t flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11px]"
            style={{ borderColor: 'var(--lp-border)', color: 'var(--lp-muted)' }}
          >
            <span>Legal entity: {BUSINESS_CONFIG.legalName}</span>
            <span>Private personal account saving • Desktop &amp; Android</span>
          </div>
        </div>
      </footer>

      {/* 8. STICKY MOBILE BOTTOM BUY BAR (md:hidden) */}
      <div
        className={cn(
          'md:hidden fixed bottom-0 inset-x-0 z-40 px-4 py-3 pb-safe transition-transform duration-300 border-t',
          showStickyMobileBar ? 'translate-y-0' : 'translate-y-full pointer-events-none'
        )}
        style={{
          backgroundColor: 'var(--lp-nav-bg)',
          borderColor: 'var(--lp-border-strong)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
        }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold lp-mono" style={{ color: 'var(--lp-text)' }}>
              {priceDisplay} One-Time
            </div>
            <div className="text-[11px]" style={{ color: 'var(--lp-muted)' }}>
              Lifetime access
            </div>
          </div>
          <button
            type="button"
            onClick={handleBuyCtaClick}
            className="lp-btn-primary min-h-[42px] px-5 rounded-full text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>Unlock Now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
