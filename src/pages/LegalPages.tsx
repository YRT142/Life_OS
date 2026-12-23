import React, { useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Layers,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { BUSINESS_CONFIG } from '../config/business';
import { trackPageView, trackViewContent } from '../lib/metaPixel';

export type LegalPath =
  | '/pricing'
  | '/about'
  | '/contact'
  | '/privacy'
  | '/terms'
  | '/refund-policy'
  | '/shipping-policy';

export const PUBLIC_LEGAL_PATHS: readonly LegalPath[] = [
  '/pricing',
  '/about',
  '/contact',
  '/privacy',
  '/terms',
  '/refund-policy',
  '/shipping-policy',
];

export function isLegalPath(pathname: string): pathname is LegalPath {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return (PUBLIC_LEGAL_PATHS as readonly string[]).includes(clean);
}

export function navigateTo(path: string): void {
  if (typeof window === 'undefined') return;
  if (window.location.pathname !== path) {
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

interface LegalPagesProps {
  path: LegalPath;
  onBuyClick?: () => void;
}

export const LegalPages: React.FC<LegalPagesProps> = ({ path, onBuyClick }) => {
  useEffect(() => {
    trackPageView();
    if (path === '/pricing') {
      trackViewContent(BUSINESS_CONFIG.priceInr);
    }
  }, [path]);

  const navLinks: Array<{ path: LegalPath; label: string }> = [
    { path: '/pricing', label: 'Pricing' },
    { path: '/about', label: 'About' },
    { path: '/contact', label: 'Contact' },
    { path: '/privacy', label: 'Privacy' },
    { path: '/terms', label: 'Terms' },
    { path: '/refund-policy', label: 'Refunds' },
    { path: '/shipping-policy', label: 'Digital Delivery' },
  ];

  return (
    <div className="min-h-[100dvh] bg-[#090C12] text-[#F5F5F5] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-[#090C12]/85 border-b border-white/[0.07]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => navigateTo('/')}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-200 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-blue-400" />
            <span>Back to Home</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('/')}
            className="flex items-center gap-2"
          >
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center">
              <Layers className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-white hidden sm:inline">
              {BUSINESS_CONFIG.brandName}
            </span>
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        <div className="bento-card p-6 sm:p-8 space-y-6">
          {path === '/about' && (
            <>
              <div className="space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-blue-400">
                  About Us
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                  {BUSINESS_CONFIG.brandName}
                </h1>
              </div>
              <div className="space-y-4 text-sm text-slate-300 leading-relaxed">
                <p>
                  <strong>{BUSINESS_CONFIG.brandName}</strong> (operated by{' '}
                  <strong>{BUSINESS_CONFIG.legalName}</strong>) is a digital personal productivity
                  and life-management web application designed for students, builders, and
                  professionals who want a unified daily execution system without recurring
                  subscription fatigue.
                </p>
                <p>
                  It combines a Bento Today Command Center (Triple Activity Rings, 3D Hydration
                  Tracker, Sleep, Move, Habits, and Micro-Journal), a 5-View Task Builder, a
                  conflict-aware Weekly Time-Blocking Planner, a 2027 Life Wheel &amp; Goal Cascade,
                  an Infinite Mind Map, and an AI Life Co-Pilot—all backed by private encrypted
                  cloud sync and installable as an Android PWA.
                </p>
              </div>
            </>
          )}

          {path === '/pricing' && (
            <>
              <div className="space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-cyan-400">
                  Transparent Pricing
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                  Personal Lifetime License
                </h1>
                <p className="text-xs sm:text-sm text-muted">
                  One-time digital purchase in Indian Rupees (INR). Zero recurring monthly fees.
                </p>
              </div>

              <div className="p-5 sm:p-6 rounded-2xl bg-[#090C12] border border-blue-500/35 space-y-5">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-4xl font-extrabold font-mono text-white">
                      ₹{BUSINESS_CONFIG.priceInr}
                    </span>
                    <span className="text-sm font-mono text-muted line-through">
                      ₹{BUSINESS_CONFIG.originalPriceInr}
                    </span>
                    <span className="text-xs text-muted">one-time</span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-mono font-semibold">
                    Instant Digital Unlock
                  </span>
                </div>

                <ul className="space-y-2 text-xs sm:text-sm text-slate-200">
                  {[
                    'Full access to all 6 Life OS workspaces (Today, Tasks, Week, 2027, Maps, Me)',
                    'AI Life Co-Pilot (Voice & Text Auto-Sorter + Smart Coach)',
                    'Private Supabase Cloud Sync across up to 2 personal devices',
                    'Installable Android PWA + offline support',
                    'All Life OS 2.x updates included at no extra cost',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => {
                    if (onBuyClick) {
                      onBuyClick();
                    } else {
                      navigateTo('/#pricing');
                    }
                  }}
                  className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25"
                >
                  <span>Get Instant Access — ₹{BUSINESS_CONFIG.priceInr}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}

          {path === '/contact' && (
            <>
              <div className="space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-blue-400">
                  Contact &amp; Support
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">Contact Us</h1>
                <p className="text-xs sm:text-sm text-muted">
                  Need help with your license, billing, or account access? Reach out anytime.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl bg-[#090C12] border border-white/[0.08] space-y-1.5">
                  <div className="flex items-center gap-2 text-blue-400 text-xs font-semibold">
                    <Mail className="w-4 h-4" />
                    <span>Support Email</span>
                  </div>
                  <div className="text-white font-mono text-xs sm:text-sm break-all">
                    {BUSINESS_CONFIG.supportEmail}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#090C12] border border-white/[0.08] space-y-1.5">
                  <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                    <Phone className="w-4 h-4" />
                    <span>Support Phone</span>
                  </div>
                  <div className="text-white font-mono text-xs sm:text-sm">
                    {BUSINESS_CONFIG.supportPhone}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#090C12] border border-white/[0.08] space-y-1.5">
                  <div className="flex items-center gap-2 text-cyan-400 text-xs font-semibold">
                    <MapPin className="w-4 h-4" />
                    <span>Operational Address</span>
                  </div>
                  <div className="text-slate-200 text-xs sm:text-sm">
                    {BUSINESS_CONFIG.legalName}
                    <br />
                    {BUSINESS_CONFIG.operationalAddress}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#090C12] border border-white/[0.08] space-y-1.5">
                  <div className="flex items-center gap-2 text-amber-400 text-xs font-semibold">
                    <Clock className="w-4 h-4" />
                    <span>Response Time</span>
                  </div>
                  <div className="text-slate-200 text-xs sm:text-sm">
                    Within 24–48 business hours (Monday to Saturday).
                  </div>
                </div>
              </div>
            </>
          )}

          {path === '/privacy' && (
            <>
              <div className="space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-blue-400">
                  Legal
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">Privacy Policy</h1>
              </div>
              <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <p>
                  {BUSINESS_CONFIG.brandName} respects your privacy. This policy explains how{' '}
                  {BUSINESS_CONFIG.legalName} collects, stores, and protects your data.
                </p>
                <h2 className="text-sm font-bold text-white">1. Authentication &amp; User Data</h2>
                <p>
                  Accounts are authenticated via Supabase Auth (Email/Password, Magic Link, or
                  Google OAuth). Your personal planner data (tasks, habits, journal entries,
                  calendar blocks, and goals) is stored in Supabase PostgreSQL protected by strict
                  Row-Level Security (RLS) so only your authenticated account can access your data.
                </p>
                <h2 className="text-sm font-bold text-white">2. Payment Processing</h2>
                <p>
                  All payments are processed securely by Razorpay. We never collect, process, or
                  store your credit/debit card numbers, UPI PINs, or bank credentials on our servers.
                </p>
                <h2 className="text-sm font-bold text-white">3. Analytics &amp; Meta Pixel</h2>
                <p>
                  We may use Meta Pixel cookies on the public landing page to measure ad campaign
                  effectiveness (`PageView`, `ViewContent`, `InitiateCheckout`, `Purchase`). No
                  private planner entries are ever shared with advertising networks.
                </p>
                <h2 className="text-sm font-bold text-white">4. Data Deletion</h2>
                <p>
                  You can export a full JSON backup or permanently delete your cloud data anytime
                  from the <strong>Me</strong> tab, or by emailing {BUSINESS_CONFIG.supportEmail}.
                </p>
              </div>
            </>
          )}

          {path === '/terms' && (
            <>
              <div className="space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-blue-400">
                  Legal
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                  Terms &amp; Conditions
                </h1>
              </div>
              <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <p>
                  By purchasing or using {BUSINESS_CONFIG.brandName}, operated by{' '}
                  {BUSINESS_CONFIG.legalName}, you agree to these terms:
                </p>
                <h2 className="text-sm font-bold text-white">1. Personal Single-User License</h2>
                <p>
                  Each purchase grants one individual a non-transferable, personal lifetime license
                  to access {BUSINESS_CONFIG.brandName} across up to 2 concurrent personal devices
                  (e.g., your phone and laptop).
                </p>
                <h2 className="text-sm font-bold text-white">2. Prohibited Sharing &amp; Abuse</h2>
                <p>
                  Sharing account credentials publicly, reselling access, or attempting to bypass
                  authentication or rate limits may result in automatic session termination or
                  license revocation.
                </p>
                <h2 className="text-sm font-bold text-white">3. Service Availability</h2>
                <p>
                  While we aim for 99.9% uptime and provide offline-first local caching, occasional
                  maintenance or third-party provider outages may occur.
                </p>
              </div>
            </>
          )}

          {path === '/refund-policy' && (
            <>
              <div className="space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-blue-400">
                  Billing &amp; Refunds
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                  Refund &amp; Cancellation Policy
                </h1>
              </div>
              <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <p>
                  We want you to love using {BUSINESS_CONFIG.brandName}. Because this is an
                  instant-access digital software license, please review our fair refund terms:
                </p>
                <ul className="list-disc list-inside space-y-2">
                  <li>
                    <strong>7-Day Refund Window:</strong> You may request a full refund within{' '}
                    <strong>7 days of purchase</strong> if the application does not function as
                    described on your supported device or if you experienced a duplicate charge.
                  </li>
                  <li>
                    <strong>How to Request:</strong> Email{' '}
                    <span className="font-mono text-cyan-300">{BUSINESS_CONFIG.supportEmail}</span>{' '}
                    with your Razorpay Payment ID or purchase email.
                  </li>
                  <li>
                    <strong>Processing Time:</strong> Approved refunds are processed via Razorpay to
                    your original payment method within <strong>5–7 business days</strong>. Upon
                    refund, the associated license is automatically deactivated.
                  </li>
                  <li>
                    <strong>Cancellations:</strong> Since this is a one-time payment (not a
                    subscription), there are no recurring charges to cancel.
                  </li>
                </ul>
              </div>
            </>
          )}

          {path === '/shipping-policy' && (
            <>
              <div className="space-y-2">
                <span className="text-[11px] font-mono uppercase tracking-wider text-blue-400">
                  Fulfillment
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-white">
                  Digital Delivery &amp; Shipping Policy
                </h1>
              </div>
              <div className="space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
                <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/25 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
                  <p className="text-blue-100">
                    <strong>100% Digital Product:</strong> {BUSINESS_CONFIG.brandName} is a
                    cloud-based web &amp; PWA software product. No physical goods are shipped.
                  </p>
                </div>
                <p>
                  Immediately upon successful payment verification via Razorpay, your account
                  license is activated electronically in our database. You can sign in right away
                  using the exact email address entered at checkout to access the full application
                  and install it on your Android device or desktop.
                </p>
                <p>
                  If you do not see access unlocked within 2 minutes of payment, email{' '}
                  <span className="font-mono text-cyan-300">{BUSINESS_CONFIG.supportEmail}</span>{' '}
                  with your payment receipt.
                </p>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.07] py-6 px-4 text-center text-xs text-muted space-y-3">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          {navLinks.map((link) => (
            <button
              key={link.path}
              type="button"
              onClick={() => navigateTo(link.path)}
              className={`hover:text-white transition-colors ${
                path === link.path ? 'text-blue-400 font-semibold' : ''
              }`}
            >
              {link.label}
            </button>
          ))}
        </div>
        <div className="text-[11px] text-slate-500">
          © {new Date().getFullYear()} {BUSINESS_CONFIG.brandName} · {BUSINESS_CONFIG.supportEmail}{' '}
          · {BUSINESS_CONFIG.operationalAddress}
        </div>
      </footer>
    </div>
  );
};
