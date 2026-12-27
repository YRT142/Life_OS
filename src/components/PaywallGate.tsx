import React, { useState } from 'react';
import { KeyRound, Lock, LogOut, RefreshCw } from 'lucide-react';
import { BUSINESS_CONFIG } from '../config/business';
import { useBillingRegion } from '../context/BillingRegionContext';
import { startRazorpayCheckout } from '../lib/razorpay';
import { startDodoCheckout } from '../lib/dodo';
import { useSync } from '../store/SyncContext';
import { useLifeOS } from '../store/LifeOSContext';
import { ReactiveDotBackground } from './ReactiveDotBackground';
import { BillingRegionSwitcher } from './ui/BillingRegionSwitcher';

export const PaywallGate: React.FC = () => {
  const { user, session, signOut, refreshLicense } = useSync();
  const { showToast } = useLifeOS();
  const { region, priceDisplay, numericPrice, paymentBadgeText } = useBillingRegion();

  const [paying, setPaying] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [licenseKey, setLicenseKey] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const userEmail = user?.email ?? '';

  const handleBuy = async () => {
    setErrorMsg(null);
    if (!userEmail) {
      setErrorMsg('Your account has no email address associated with it.');
      return;
    }

    setPaying(true);
    if (region === 'GLOBAL') {
      const res = await startDodoCheckout(userEmail, numericPrice);
      if (!res.ok) {
        setPaying(false);
        if (res.error) setErrorMsg(res.error);
      }
      return;
    }

    const res = await startRazorpayCheckout(userEmail);
    setPaying(false);

    if (!res.ok) {
      if (res.error && res.error !== 'Payment cancelled.') {
        setErrorMsg(res.error);
      }
      return;
    }

    showToast('Payment verified. Activating your workspace...', 'success');
    await refreshLicense();
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = licenseKey.trim().toUpperCase();
    if (!trimmed) {
      setErrorMsg('Enter your LIFEOS-XXXX-XXXX license key.');
      return;
    }
    if (!session?.access_token) {
      setErrorMsg('Session expired. Please sign out and sign in again.');
      return;
    }

    setRedeeming(true);
    try {
      const res = await fetch('/api/redeem-license', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ licenseKey: trimmed }),
      });
      const data = (await res.json()) as { redeemed?: boolean; error?: string };
      if (!res.ok || !data.redeemed) {
        setErrorMsg(data.error ?? 'Could not redeem this license key.');
        return;
      }
      showToast('License key redeemed. Opening Life OS...', 'success');
      await refreshLicense();
    } catch {
      setErrorMsg('Network error while checking your license key.');
    } finally {
      setRedeeming(false);
    }
  };

  const handleRefresh = async () => {
    setErrorMsg(null);
    setRefreshing(true);
    await refreshLicense();
    setRefreshing(false);
    showToast('License status refreshed', 'info');
  };

  return (
    <div
      className="min-h-[100dvh] flex items-center justify-center p-5 md:p-10 relative overflow-x-clip"
      style={{
        backgroundColor: 'var(--bg-landing)',
        color: 'var(--color-ink)',
      }}
    >
      <ReactiveDotBackground variant="landing" />
      <div
        className="w-full max-w-[540px] border rounded-2xl p-6 sm:p-8 space-y-6 relative z-10"
        style={{
          backgroundColor: 'var(--color-paper-2)',
          borderColor: 'var(--color-rule)',
        }}
      >
        <div className="flex items-start justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--color-rule)' }}>
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs" style={{ color: 'var(--color-muted)' }}>
              <Lock className="w-3.5 h-3.5" style={{ color: 'var(--color-accent)' }} />
              <span>License verification</span>
            </div>
            <h1
              className="hm-display min-w-0 break-words"
              style={{ fontSize: 'var(--text-section)', color: 'var(--color-ink)' }}
            >
              Account not activated.
            </h1>
          </div>
          <button
            type="button"
            onClick={() => signOut()}
            className="midnight-btn-secondary h-9 px-3 text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch account</span>
          </button>
        </div>

        <div
          className="p-4 border rounded-[2px] flex items-center justify-between gap-3 flex-wrap"
          style={{
            backgroundColor: 'var(--color-paper)',
            borderColor: 'var(--color-rule)',
          }}
        >
          <div>
            <div className="text-xs mb-0.5" style={{ color: 'var(--color-muted)' }}>
              Signed in as
            </div>
            <div className="font-mono text-sm font-medium break-all" style={{ color: 'var(--color-ink)' }}>
              {userEmail || 'Unknown user'}
            </div>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="midnight-btn-secondary h-9 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'motion-safe:animate-spin' : ''}`} />
            <span>Check again</span>
          </button>
        </div>

        <p className="text-sm leading-relaxed" style={{ color: 'var(--color-ink-2)' }}>
          {BUSINESS_CONFIG.brandName} requires an active personal license. Purchase instant access for{' '}
          <span className="font-medium" style={{ color: 'var(--color-ink)' }}>
            {userEmail}
          </span>{' '}
          or bind an existing license key below.
        </p>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 border rounded-[2px] text-sm"
            style={{
              borderColor: 'var(--color-error)',
              backgroundColor: 'color-mix(in oklab, var(--color-error) 12%, var(--color-paper))',
              color: 'var(--color-ink)',
            }}
          >
            {errorMsg}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <BillingRegionSwitcher />
          <span className="text-[11px] font-mono text-zinc-400">{paymentBadgeText}</span>
        </div>

        <button
          type="button"
          onClick={handleBuy}
          disabled={paying || !userEmail}
          className="midnight-btn-primary w-full min-h-[48px] px-6 text-sm cursor-pointer disabled:opacity-60"
        >
          {paying
            ? region === 'GLOBAL'
              ? 'Redirecting to checkout...'
              : 'Opening Razorpay checkout...'
            : `Buy lifetime access for this email, ${priceDisplay}`}
        </button>

        <form
          onSubmit={handleRedeem}
          className="pt-5 border-t space-y-3"
          style={{ borderColor: 'var(--color-rule)' }}
        >
          <label
            htmlFor="paywall-license-key"
            className="flex items-center gap-1.5 text-sm font-medium"
            style={{ color: 'var(--color-ink-2)' }}
          >
            <KeyRound className="w-4 h-4" style={{ color: 'var(--color-muted)' }} />
            <span>Redeem a license key</span>
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="paywall-license-key"
              type="text"
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              placeholder="LIFEOS-XXXX-XXXX"
              className="flex-1 min-h-[46px] px-3.5 py-2 text-base font-mono uppercase border rounded-[2px] focus:outline-none"
              style={{
                backgroundColor: 'var(--color-paper)',
                borderColor: 'var(--color-rule-2)',
                color: 'var(--color-ink)',
              }}
            />
            <button
              type="submit"
              disabled={redeeming}
              className="midnight-btn-secondary min-h-[46px] px-5 text-sm shrink-0 cursor-pointer disabled:opacity-60"
            >
              {redeeming ? 'Verifying...' : 'Activate key'}
            </button>
          </div>
        </form>

        <div className="text-xs leading-relaxed" style={{ color: 'var(--color-muted)' }}>
          Purchased with another email address? Sign out and log in with that email, or contact{' '}
          <span className="font-mono">{BUSINESS_CONFIG.supportEmail}</span>.
        </div>
      </div>
    </div>
  );
};
