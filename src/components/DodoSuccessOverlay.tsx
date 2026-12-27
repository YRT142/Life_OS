import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  LogIn,
  RefreshCw,
} from 'lucide-react';
import { useBillingRegion } from '../context/BillingRegionContext';
import { startDodoCheckout } from '../lib/dodo';
import { trackDodoPurchaseOnce } from '../lib/metaPixel';
import { useSync } from '../store/SyncContext';
import { ReactiveDotBackground } from './ReactiveDotBackground';

interface DodoSuccessOverlayProps {
  checkoutEmail: string | null;
  paymentStatus: string | null;
  paymentId: string | null;
  onDismiss: () => void;
  onReturnToPricing: () => void;
  onOpenSignIn: (email?: string) => void;
}

export const DodoSuccessOverlay: React.FC<DodoSuccessOverlayProps> = ({
  checkoutEmail,
  paymentStatus,
  paymentId,
  onDismiss,
  onReturnToPricing,
  onOpenSignIn,
}) => {
  const { usdPrice } = useBillingRegion();
  const { user, refreshLicense, signInWithGoogle } = useSync();

  const normalizedStatus = paymentStatus?.trim().toLowerCase() || null;
  const isFailure =
    normalizedStatus === 'failed' ||
    normalizedStatus === 'cancelled' ||
    normalizedStatus === 'expired';
  const isConfirmedSuccess = normalizedStatus === 'succeeded';
  const isProcessingOrMissing = !isFailure && !isConfirmedSuccess;

  const [pollAttempt, setPollAttempt] = useState(0);
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const [busyGoogle, setBusyGoogle] = useState(false);
  const [retryingCheckout, setRetryingCheckout] = useState(false);
  const [checkingManual, setCheckingManual] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const startedPollRef = useRef(false);

  const getDedupSeed = (): string => {
    try {
      const storedSession = sessionStorage.getItem('lifeos_dodo_session_id');
      return paymentId || storedSession || checkoutEmail || 'dodo_global';
    } catch {
      return paymentId || checkoutEmail || 'dodo_global';
    }
  };

  // Fire Meta Pixel Purchase ONLY when status === 'succeeded' (never on failed/cancelled/expired/processing)
  useEffect(() => {
    if (!isConfirmedSuccess) return;
    trackDodoPurchaseOnce(usdPrice, getDedupSeed());
  }, [isConfirmedSuccess, usdPrice, paymentId, checkoutEmail]);

  // Poll license activation automatically when signed in and payment was not rejected
  useEffect(() => {
    if (!user || isFailure || startedPollRef.current) return;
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
        trackDodoPurchaseOnce(usdPrice, getDedupSeed());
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
  }, [user, isFailure, usdPrice, refreshLicense, onDismiss]);

  const handleManualCheck = async () => {
    setCheckingManual(true);
    const ok = await refreshLicense();
    setCheckingManual(false);
    if (ok) {
      trackDodoPurchaseOnce(usdPrice, getDedupSeed());
      onDismiss();
    }
  };

  const handleRetryCheckout = async () => {
    const targetEmail = (checkoutEmail || user?.email || '').trim().toLowerCase();
    if (!targetEmail) {
      onReturnToPricing();
      return;
    }
    setActionError(null);
    setRetryingCheckout(true);
    const res = await startDodoCheckout(targetEmail, usdPrice);
    if (!res.ok) {
      setRetryingCheckout(false);
      if (res.error) setActionError(res.error);
    }
  };

  const handleGoogleContinue = async () => {
    setActionError(null);
    setBusyGoogle(true);
    const err = await signInWithGoogle();
    if (err) setActionError(err);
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
      <div
        className={`w-full max-w-[520px] rounded-2xl bg-[#0E1110] border p-6 sm:p-8 space-y-6 relative z-10 shadow-[0_24px_60px_rgba(0,0,0,0.65)] ${
          isFailure ? 'border-rose-500/35' : 'border-[#22C55E]/35'
        }`}
      >
        {isFailure ? (
          <>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/40 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-rose-400" />
              </div>
              <div className="space-y-1">
                <div className="text-xs font-mono uppercase tracking-wider text-rose-400">
                  Checkout {normalizedStatus}
                </div>
                <h1 className="obsidian-display text-2xl sm:text-3xl text-white">
                  Payment was not completed
                </h1>
              </div>
            </div>

            <p className="text-sm text-zinc-300 leading-relaxed">
              Your card or checkout session was not charged ({normalizedStatus}). No license was
              activated—you can retry checkout below or return to the pricing section.
            </p>

            {displayEmail && (
              <div className="p-4 rounded-xl bg-[#0A0C0B] border border-white/[0.08]">
                <div className="text-xs text-zinc-500 mb-0.5">Checkout email</div>
                <div className="font-mono text-sm font-medium text-white break-all">
                  {displayEmail}
                </div>
              </div>
            )}

            {actionError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200"
              >
                {actionError}
              </div>
            )}

            <div className="flex flex-wrap gap-3">
              {displayEmail && (
                <button
                  type="button"
                  onClick={handleRetryCheckout}
                  disabled={retryingCheckout}
                  className="obsidian-btn-primary min-h-[46px] px-5 text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <span>{retryingCheckout ? 'Redirecting to Checkout...' : 'Retry Checkout'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onReturnToPricing}
                className={`${
                  displayEmail ? 'obsidian-btn-secondary' : 'obsidian-btn-primary'
                } min-h-[46px] px-5 text-sm inline-flex items-center gap-2 cursor-pointer`}
              >
                <span>Return to Pricing</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/40 flex items-center justify-center shrink-0">
                {isConfirmedSuccess ? (
                  <CheckCircle2 className="w-5 h-5 text-[#22C55E]" />
                ) : (
                  <Loader2 className="w-5 h-5 text-[#22C55E] animate-spin" />
                )}
              </div>
              <div className="space-y-1">
                <div className="text-xs font-mono uppercase tracking-wider text-[#22C55E]">
                  {isConfirmedSuccess ? 'Global Checkout Complete' : 'Verifying Payment'}
                </div>
                <h1 className="obsidian-display text-2xl sm:text-3xl text-white">
                  {isConfirmedSuccess
                    ? 'Payment received — activating your Life OS license...'
                    : 'Confirming your payment...'}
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
                  {isProcessingOrMissing
                    ? 'Once payment confirmation completes, your license activates automatically for '
                    : 'Your license unlocks automatically for '}
                  <span className="font-mono text-white">
                    {displayEmail || 'your checkout email'}
                  </span>
                  . Sign in with that exact email below to verify and enter Life OS.
                </p>

                {actionError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200"
                  >
                    {actionError}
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
                  onClick={onReturnToPricing}
                  className="text-xs text-zinc-500 hover:text-zinc-300 underline cursor-pointer"
                >
                  Return to Pricing
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
