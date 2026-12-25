import React from 'react';
import { ArrowLeft, Check } from 'lucide-react';
import { BUSINESS_CONFIG } from '../config/business';
import { ReactiveDotBackground } from '../components/ReactiveDotBackground';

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
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return (PUBLIC_LEGAL_PATHS as readonly string[]).includes(normalized);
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

const ROUTE_LINKS: Array<{ path: LegalPath; label: string }> = [
  { path: '/pricing', label: 'Pricing' },
  { path: '/about', label: 'About' },
  { path: '/contact', label: 'Contact' },
  { path: '/privacy', label: 'Privacy' },
  { path: '/terms', label: 'Terms' },
  { path: '/refund-policy', label: 'Refunds' },
  { path: '/shipping-policy', label: 'Digital Delivery' },
];

export const LegalPages: React.FC<LegalPagesProps> = ({ path, onBuyClick }) => {
  const handleBackHome = () => navigateTo('/');

  const renderContent = () => {
    switch (path) {
      case '/pricing':
        return (
          <div className="space-y-8">
            <header>
              <p className="text-sm mb-2" style={{ color: 'var(--color-muted)' }}>
                Transparent pricing
              </p>
              <h1
                className="hm-display min-w-0 break-words mb-4"
                style={{ fontSize: 'var(--text-section)', color: 'var(--color-ink)' }}
              >
                Personal lifetime license.
              </h1>
              <p className="text-base leading-relaxed max-w-[60ch]" style={{ color: 'var(--color-ink-2)' }}>
                Single one-time payment for {BUSINESS_CONFIG.brandName}. No recurring monthly fees and no hidden tiers.
              </p>
            </header>

            <div
              className="p-6 sm:p-8 border rounded-[4px] grid grid-cols-1 md:grid-cols-12 gap-8 items-start"
              style={{
                backgroundColor: 'var(--color-paper-2)',
                borderColor: 'var(--color-rule)',
              }}
            >
              <div className="md:col-span-5">
                <div className="flex items-baseline gap-3 mb-2">
                  <span className="hm-fig" style={{ fontSize: 'var(--text-section)', color: 'var(--color-ink)' }}>
                    ₹{BUSINESS_CONFIG.priceInr}
                  </span>
                  <span className="font-mono text-base line-through" style={{ color: 'var(--color-muted)' }}>
                    ₹{BUSINESS_CONFIG.originalPriceInr}
                  </span>
                </div>
                <p className="text-sm mb-6" style={{ color: 'var(--color-muted)' }}>
                  Inclusive of all features. Billed once in INR via Razorpay.
                </p>
                <button
                  type="button"
                  onClick={() => (onBuyClick ? onBuyClick() : navigateTo('/'))}
                  className="midnight-btn-primary w-full min-h-[46px] px-5 text-sm cursor-pointer"
                >
                  Buy lifetime access
                </button>
              </div>

              <div className="md:col-span-7 border-t md:border-t-0 md:border-l pt-6 md:pt-0 md:pl-8" style={{ borderColor: 'var(--color-rule)' }}>
                <h2 className="text-sm font-medium mb-4" style={{ color: 'var(--color-ink)' }}>
                  Included in every license
                </h2>
                <ul className="space-y-3 text-sm" style={{ color: 'var(--color-ink-2)' }}>
                  {[
                    'Six integrated workspaces: Today, Tasks, Week, 2027, Mind Map, and Analytics',
                    'AI Life Co-Pilot daily voice/text planner and full-year Blueprint Importer',
                    'Automatic personal account saving isolated by Row-Level Security policies',
                    'Installable standalone Android PWA with offline persistence and JSON backups',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-accent)' }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        );

      case '/about':
        return (
          <div className="space-y-6 max-w-[66ch]">
            <header>
              <p className="text-sm mb-2" style={{ color: 'var(--color-muted)' }}>
                About the software
              </p>
              <h1
                className="hm-display min-w-0 break-words"
                style={{ fontSize: 'var(--text-section)', color: 'var(--color-ink)' }}
              >
                {BUSINESS_CONFIG.brandName}
              </h1>
            </header>
            <p className="text-base leading-relaxed" style={{ color: 'var(--color-ink-2)' }}>
              {BUSINESS_CONFIG.brandName} is a digital personal productivity and life-planning application developed by {BUSINESS_CONFIG.legalName}. It unifies daily task management, hydration tracking, weekly time-blocking, annual goal cascades, visual mind mapping, and structured AI schedule planning inside one private workspace.
            </p>
            <p className="text-base leading-relaxed" style={{ color: 'var(--color-ink-2)' }}>
              The platform runs as a responsive web application and an installable Progressive Web App for Android and desktop browsers, saving encrypted user planner records to your personal account across devices.
            </p>
            <div
              className="p-5 border rounded-[4px] space-y-2 text-sm"
              style={{
                backgroundColor: 'var(--color-paper-2)',
                borderColor: 'var(--color-rule)',
                color: 'var(--color-ink-2)',
              }}
            >
              <div>
                <span style={{ color: 'var(--color-muted)' }}>Legal proprietor: </span>
                <span>{BUSINESS_CONFIG.legalName}</span>
              </div>
              <div>
                <span style={{ color: 'var(--color-muted)' }}>Location: </span>
                <span>{BUSINESS_CONFIG.operationalAddress}</span>
              </div>
              <div>
                <span style={{ color: 'var(--color-muted)' }}>Support contact: </span>
                <span>{BUSINESS_CONFIG.supportEmail}</span>
              </div>
            </div>
          </div>
        );

      case '/contact':
        return (
          <div className="space-y-6 max-w-[66ch]">
            <header>
              <p className="text-sm mb-2" style={{ color: 'var(--color-muted)' }}>
                Customer support
              </p>
              <h1
                className="hm-display min-w-0 break-words"
                style={{ fontSize: 'var(--text-section)', color: 'var(--color-ink)' }}
              >
                Contact us.
              </h1>
            </header>
            <p className="text-base leading-relaxed" style={{ color: 'var(--color-ink-2)' }}>
              Need help activating a license, correcting a checkout email, or troubleshooting account saving? Reach our support desk directly using the details below. Typical response time is within 24 to 48 business hours.
            </p>
            <dl
              className="border-t border-b divide-y text-sm"
              style={{ borderColor: 'var(--color-rule)' }}
            >
              <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-2" style={{ borderColor: 'var(--color-rule)' }}>
                <dt className="font-medium" style={{ color: 'var(--color-muted)' }}>
                  Support email
                </dt>
                <dd className="sm:col-span-2 font-mono" style={{ color: 'var(--color-ink)' }}>
                  {BUSINESS_CONFIG.supportEmail}
                </dd>
              </div>
              <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-2" style={{ borderColor: 'var(--color-rule)' }}>
                <dt className="font-medium" style={{ color: 'var(--color-muted)' }}>
                  Phone
                </dt>
                <dd className="sm:col-span-2 font-mono" style={{ color: 'var(--color-ink)' }}>
                  {BUSINESS_CONFIG.supportPhone}
                </dd>
              </div>
              <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-2" style={{ borderColor: 'var(--color-rule)' }}>
                <dt className="font-medium" style={{ color: 'var(--color-muted)' }}>
                  Legal entity
                </dt>
                <dd className="sm:col-span-2" style={{ color: 'var(--color-ink)' }}>
                  {BUSINESS_CONFIG.legalName}
                </dd>
              </div>
              <div className="py-4 grid grid-cols-1 sm:grid-cols-3 gap-2" style={{ borderColor: 'var(--color-rule)' }}>
                <dt className="font-medium" style={{ color: 'var(--color-muted)' }}>
                  Operational address
                </dt>
                <dd className="sm:col-span-2" style={{ color: 'var(--color-ink)' }}>
                  {BUSINESS_CONFIG.operationalAddress}
                </dd>
              </div>
            </dl>
          </div>
        );

      case '/privacy':
        return (
          <div className="space-y-6 max-w-[66ch]">
            <header>
              <p className="text-sm mb-2" style={{ color: 'var(--color-muted)' }}>
                Data protection
              </p>
              <h1
                className="hm-display min-w-0 break-words"
                style={{ fontSize: 'var(--text-section)', color: 'var(--color-ink)' }}
              >
                Privacy policy.
              </h1>
            </header>
            <div className="space-y-5 text-sm leading-relaxed" style={{ color: 'var(--color-ink-2)' }}>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  1. Information we collect
                </h2>
                <p>
                  When you register or purchase a license for {BUSINESS_CONFIG.brandName}, we collect your email address, optional display name, authentication metadata managed by Supabase Auth, and the productivity records you store inside your workspace (tasks, habits, schedules, hydration logs, and notes).
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  2. Row-level database isolation
                </h2>
                <p>
                  All user workspace tables enforce PostgreSQL Row-Level Security policies bound to your authenticated Supabase user ID. Other users cannot inspect, modify, or delete your personal data.
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  3. Payment processing &amp; analytics
                </h2>
                <p>
                  Checkouts are processed securely by Razorpay. We never receive or store credit card, debit card, or UPI PIN credentials. Standard conversion telemetry (such as Meta Pixel checkout events when enabled) may be used strictly to measure storefront performance.
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  4. Data deletion &amp; export
                </h2>
                <p>
                  You can export a complete JSON backup or wipe your saved account data at any time from the Me workspace, or contact {BUSINESS_CONFIG.supportEmail} for account deletion requests.
                </p>
              </section>
            </div>
          </div>
        );

      case '/terms':
        return (
          <div className="space-y-6 max-w-[66ch]">
            <header>
              <p className="text-sm mb-2" style={{ color: 'var(--color-muted)' }}>
                License agreement
              </p>
              <h1
                className="hm-display min-w-0 break-words"
                style={{ fontSize: 'var(--text-section)', color: 'var(--color-ink)' }}
              >
                Terms and conditions.
              </h1>
            </header>
            <div className="space-y-5 text-sm leading-relaxed" style={{ color: 'var(--color-ink-2)' }}>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  1. Personal single-user license
                </h2>
                <p>
                  Each paid license grants one individual non-transferable lifetime access to {BUSINESS_CONFIG.brandName}. Active session limits may enforce reasonable single-user usage across your personal phone and computer.
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  2. Restrictions
                </h2>
                <p>
                  Account credential sharing, bulk redistribution, automated scraping of backend endpoints, or reselling access is prohibited and may result in license revocation without refund.
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  3. AI Co-Pilot &amp; availability
                </h2>
                <p>
                  Built-in AI schedule planning features enforce reasonable daily fair-use limits to keep infrastructure sustainable. Local client-side JSON blueprint imports and offline workspace storage remain accessible without server limits.
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  4. Governing law
                </h2>
                <p>
                  These terms are operated under Indian law by {BUSINESS_CONFIG.legalName} ({BUSINESS_CONFIG.operationalAddress}).
                </p>
              </section>
            </div>
          </div>
        );

      case '/refund-policy':
        return (
          <div className="space-y-6 max-w-[66ch]">
            <header>
              <p className="text-sm mb-2" style={{ color: 'var(--color-muted)' }}>
                Cancellations and refunds
              </p>
              <h1
                className="hm-display min-w-0 break-words"
                style={{ fontSize: 'var(--text-section)', color: 'var(--color-ink)' }}
              >
                Refund policy.
              </h1>
            </header>
            <div className="space-y-5 text-sm leading-relaxed" style={{ color: 'var(--color-ink-2)' }}>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  7-day fair refund window
                </h2>
                <p>
                  Because {BUSINESS_CONFIG.brandName} is a one-time purchase digital software product, you may request a full refund within 7 calendar days of purchase if you experience unresolved technical issues preventing normal operation or if a duplicate payment occurred.
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  How to request a refund
                </h2>
                <p>
                  Send your registered checkout email and Razorpay Payment ID to{' '}
                  <span className="font-mono">{BUSINESS_CONFIG.supportEmail}</span>. Approved refunds are initiated back to your original payment method via Razorpay within 5 to 7 business days, at which point license access is deactivated.
                </p>
              </section>
            </div>
          </div>
        );

      case '/shipping-policy':
        return (
          <div className="space-y-6 max-w-[66ch]">
            <header>
              <p className="text-sm mb-2" style={{ color: 'var(--color-muted)' }}>
                Software fulfillment
              </p>
              <h1
                className="hm-display min-w-0 break-words"
                style={{ fontSize: 'var(--text-section)', color: 'var(--color-ink)' }}
              >
                Digital delivery policy.
              </h1>
            </header>
            <div className="space-y-5 text-sm leading-relaxed" style={{ color: 'var(--color-ink-2)' }}>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  100% electronic fulfillment
                </h2>
                <p>
                  {BUSINESS_CONFIG.brandName} is a purely digital personal productivity web application and installable Progressive Web App. Zero physical goods are shipped or couriered.
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  Instant delivery timeline
                </h2>
                <p>
                  Immediately after Razorpay verifies your payment (typically within 1 to 3 seconds), your checkout email is authorized in our license database. Sign in on the main landing page with that same email address to access your workspace right away.
                </p>
              </section>
              <section className="space-y-2">
                <h2 className="text-base font-medium" style={{ color: 'var(--color-ink)' }}>
                  Delivery support
                </h2>
                <p>
                  If activation takes longer than two minutes due to a browser interruption, contact{' '}
                  <span className="font-mono">{BUSINESS_CONFIG.supportEmail}</span> with your payment reference for immediate manual account activation.
                </p>
              </section>
            </div>
          </div>
        );
    }
  };

  return (
    <div
      className="min-h-[100dvh] flex flex-col relative overflow-x-clip"
      style={{
        backgroundColor: 'var(--bg-landing)',
        color: 'var(--color-ink)',
      }}
    >
      <ReactiveDotBackground variant="landing" />
      <header
        className="border-b relative z-10 backdrop-blur-md"
        style={{
          backgroundColor: 'var(--color-paper)',
          borderColor: 'var(--color-rule)',
        }}
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={handleBackHome}
            className="inline-flex items-center gap-2 text-sm font-medium hover:text-[var(--color-ink)] transition-colors cursor-pointer"
            style={{ color: 'var(--color-ink-2)' }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to {BUSINESS_CONFIG.brandName}</span>
          </button>

          <button
            type="button"
            onClick={() => (onBuyClick ? onBuyClick() : navigateTo('/'))}
            className="midnight-btn-primary h-9 px-4 text-sm cursor-pointer"
          >
            Get access, ₹{BUSINESS_CONFIG.priceInr}
          </button>
        </div>

        {/* Sub-navigation across all public legal/policy pages */}
        <div
          className="max-w-[1440px] mx-auto px-5 md:px-10 pb-3 flex items-center gap-2 overflow-x-auto no-scrollbar"
          aria-label="Policy navigation"
        >
          {ROUTE_LINKS.map((item) => {
            const active = item.path === path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigateTo(item.path)}
                className="px-3 py-1.5 text-xs font-medium rounded-[2px] border whitespace-nowrap transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--color-paper-3)' : 'transparent',
                  borderColor: active ? 'var(--color-rule-2)' : 'var(--color-rule)',
                  color: active ? 'var(--color-ink)' : 'var(--color-muted)',
                }}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 md:px-10 py-10 md:py-16">
        {renderContent()}
      </main>

      <footer
        className="border-t py-6 text-xs"
        style={{
          backgroundColor: 'var(--color-paper-2)',
          borderColor: 'var(--color-rule)',
          color: 'var(--color-muted)',
        }}
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <span>
            {BUSINESS_CONFIG.legalName}, {BUSINESS_CONFIG.operationalAddress}
          </span>
          <span>Support: {BUSINESS_CONFIG.supportEmail}</span>
        </div>
      </footer>
    </div>
  );
};
