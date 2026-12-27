import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, LogIn, RefreshCw } from 'lucide-react';
import { useBillingRegion } from '../context/BillingRegionContext';
import { trackPurchase } from '../lib/metaPixel';
import { useSync } from '../store/SyncContext';
import { ReactiveDotBackground } from './ReactiveDotBackground';

interface DodoSuccessOverlayProps {
  checkoutEmail: string | null;
  onDismiss: () => void;
  onOpenSignIn: (email?: string) => void;
}

const PURCHASE_DEDUP_KEY = 'lifeos_dodo_purchase_fired';

export const DodoSuccessOverlay: React.FC<DodoSuccessOverlayProps> = ({
  checkoutEmail,
  onDismiss,
  onOpenSignIn,
}) => {
  const { usdPrice } = useBillingRegion();
  const { user, refreshLicense, signInWithGoogle } = useSync();

  const [pollAttempt, setPollAttempt] = useState(0);
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const [busyGoogle, setBusyGoogle] = useState(false);
  const [checkingManual, setCheckingManual] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const startedPollRef = useRef(false);

  // Deduplicated Meta Pixel Purchase event (USD)
  useEffect(() => {
    try {
      const storedSession = sessionStorage.getItem('lifeos_dodo_session_id');
      const dedupKey = storedSession || checkoutEmail || 'dodo_global';
      if (sessionStorage.getItem(PURCHASE_DEDUP_KEY) !== dedupKey) {
        sessionStorage.setItem(PURCHASE_DEDUP_KEY, dedupKey);
        trackPurchase(usdPrice, `dodo_${dedupKey}`, 'USD');
      }
    } catch {
      trackPurchase(usdPrice, 'dodo_global', 'USD');
    }
  }, [checkoutEmail, usdPrice]);

  // If user is already signed in, poll refreshLicense every 2s up to 20s (10 tries)
  useEffect(() => {
    if (!user || startedPollRef.current) return;
    startedPollRef.current = true;

    let cancelled = false;
    let attempts = 0;
    const maxAttempts = 10;

    const runPoll = async () => {
      if (cancelled) return;
      attempts += 1;
      setPollAttempt(attempts);

      const ok = await refreshLicense();
      if (cancelled) return;
      if (ok) {
        onDismiss();
        return;
      }

      if (attempts >= maxAttempts) {
        setPollTimedOut(true);
        return;
      }

      window.setTimeout(() => {
        void runPoll();
      }, 2000);
    };

    void runPoll();

    return () => {
      cancelled = true;
    };
  }, [user, refreshLicense, onDismiss]);

  const handleManualCheck = async () => {
    setCheckingManual(true);
    const ok = await refreshLicense();
    setCheckingManual(false);
    if (ok) onDismiss();
  };

  const handleGoogleContinue = async () => {
    setAuthError(null);
    setBusyGoogle(true);
    const err = await signInWithGoogle();
    if (err) setAuthError(err);
    setBusyGoogle(false);
  };

  const displayEmail = checkoutEmail || user?.email || '';

  return (
    <div
      className="min-h-[100dvh] flex items-center justify-center p-5 md:p-10 relative overflow-x-clip"
      style={{
        backgroundColor: 'var(--bg-landing)',
        color: 'var(--color-ink)',
      }}
    >
      <ReactiveDotBackground variant="landing" />
      <div className="w-full max-w-[520px] rounded-2xl bg-[#0E1110] border border-[#22C55E]/35 p-6 sm:p-8 space-y-6 relative z-10 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/40 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5 text-[#22C55E]" />
          </div>
          <div className="space-y-1">
            <div className="text-xs font-mono uppercase tracking-wider text-[#22C55E]">
              Global Checkout Complete
            </div>
            <h1 className="obsidian-display text-2xl sm:text-3xl text-white">
              Payment received — activating your Life OS license...
            </h1>
          </div>
        </div>

        {displayEmail && (
          <div className="p-4 rounded-xl bg-[#0A0C0B] border border-white/[0.08]">
            <div className="text-xs text-zinc-500 mb-0.5">Checkout email</div>
            <div className="font-mono text-sm font-medium text-white break-all">
              {displayEmail}
            </div>
          </div>
        )}

        {user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 text-sm text-zinc-300">
              {!pollTimedOut ? (
                <>
                  <Loader2 className="w-4 h-4 text-[#22C55E] animate-spin shrink-0" />
                  <span>
                    Confirming your payment webhook automatically ({pollAttempt}/10)...
                  </span>
                </>
              ) : (
                <span>
                  Still waiting for confirmation. Webhooks usually clear within 30 seconds.
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleManualCheck}
                disabled={checkingManual}
                className="obsidian-btn-primary min-h-[44px] px-5 text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${checkingManual ? 'animate-spin' : ''}`} />
                <span>{checkingManual ? 'Checking...' : 'Check license status'}</span>
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="obsidian-btn-secondary min-h-[44px] px-4 text-sm cursor-pointer"
              >
                Back to Gate
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-zinc-300 leading-relaxed">
              Your license unlocks automatically for{' '}
              <span className="font-mono text-white">{displayEmail || 'your checkout email'}</span>.
              Sign in with that exact email below to enter Life OS right away.
            </p>

            {authError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200"
              >
                {authError}
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleGoogleContinue}
                disabled={busyGoogle}
                className="obsidian-btn-primary w-full min-h-[46px] px-5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <span>{busyGoogle ? 'Connecting...' : 'Continue with Google'}</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenSignIn(displayEmail || undefined)}
                className="obsidian-btn-secondary w-full min-h-[46px] px-5 text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>
                  {displayEmail
                    ? `Sign In / Magic Link with ${displayEmail}`
                    : 'Sign In with Email'}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              className="text-xs text-zinc-500 hover:text-zinc-300 underline cursor-pointer"
            >
              Return to main page
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
