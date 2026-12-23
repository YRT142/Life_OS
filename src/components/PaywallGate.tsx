import React, { useState } from 'react';
import {
  ArrowRight,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useSync } from '../store/SyncContext';
import { useLifeOS } from '../store/LifeOSContext';
import { BUSINESS_CONFIG } from '../config/business';
import { startRazorpayCheckout } from '../lib/razorpay';

export const PaywallGate: React.FC = () => {
  const { user, session, signOut, refreshLicense } = useSync();
  const { showToast } = useLifeOS();

  const [licenseKey, setLicenseKey] = useState('');
  const [busyBuy, setBusyBuy] = useState(false);
  const [busyRedeem, setBusyRedeem] = useState(false);
  const [busyRefresh, setBusyRefresh] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const email = user?.email ?? '';

  const handleBuy = async () => {
    if (!email || busyBuy) return;
    setErrorMsg(null);
    setBusyBuy(true);
    const res = await startRazorpayCheckout(email);
    setBusyBuy(false);

    if (res.ok) {
      showToast('Payment verified! Unlocking Life OS...', 'success');
      await refreshLicense();
    } else if (res.error && res.error !== 'Checkout cancelled.') {
      setErrorMsg(res.error);
    }
  };

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!licenseKey.trim() || !session?.access_token || busyRedeem) return;
    setErrorMsg(null);
    setBusyRedeem(true);

    try {
      const res = await fetch('/api/redeem-license', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ licenseKey: licenseKey.trim().toUpperCase() }),
      });
      const json = (await res.json()) as { redeemed?: boolean; error?: string };
      if (!res.ok || !json.redeemed) {
        setErrorMsg(json.error ?? 'Could not redeem license key.');
      } else {
        showToast('License key activated! Welcome to Life OS.', 'success');
        await refreshLicense();
      }
    } catch {
      setErrorMsg('Network error redeeming license key.');
    } finally {
      setBusyRedeem(false);
    }
  };

  const handleRefresh = async () => {
    setBusyRefresh(true);
    const active = await refreshLicense();
    setBusyRefresh(false);
    if (!active) {
      showToast('No active license found for this email yet.', 'warn');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#090C12] text-[#F5F5F5] flex items-center justify-center p-4">
      <div className="bento-card w-full max-w-md p-6 sm:p-7 space-y-5 border-amber-500/30 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center">
              <Layers className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-sm font-bold text-white">Not Another Planner</div>
              <div className="text-[10px] font-mono text-muted uppercase">Paid Access Only</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-mono font-semibold inline-flex items-center gap-1">
            <Lock className="w-3 h-3" />
            Locked
          </span>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-lg font-bold text-white">Account Not Activated</h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            Signed in as <strong className="text-cyan-300">{email}</strong>. This account does not
            have an active Life OS license yet.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleBuy()}
          disabled={busyBuy || !email}
          className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25"
        >
          {busyBuy ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <span>Buy Instant Access (₹{BUSINESS_CONFIG.priceInr})</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>

        <div className="relative flex items-center">
          <div className="flex-1 border-t border-white/[0.08]" />
          <span className="px-3 text-[10px] font-mono uppercase text-muted">or redeem key</span>
          <div className="flex-1 border-t border-white/[0.08]" />
        </div>

        <form onSubmit={handleRedeem} className="flex gap-2">
          <div className="relative flex-1">
            <KeyRound className="w-3.5 h-3.5 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              placeholder="LIFEOS-XXXX-XXXX"
              className="w-full bg-[#090C12] border border-white/[0.1] rounded-xl pl-8 pr-3 py-2 text-xs font-mono uppercase text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
          <button
            type="submit"
            disabled={busyRedeem || !licenseKey.trim()}
            className="px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-blue-600 disabled:opacity-45 text-white text-xs font-semibold transition-colors"
          >
            {busyRedeem ? '...' : 'Redeem'}
          </button>
        </form>

        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.07]">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={busyRefresh}
            className="py-2 px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs text-slate-200 flex items-center justify-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyRefresh ? 'animate-spin' : ''}`} />
            <span>Check Again</span>
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="py-2 px-3 rounded-xl bg-white/[0.05] hover:bg-rose-500/15 border border-white/[0.08] text-xs text-slate-200 flex items-center justify-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Switch Account</span>
          </button>
        </div>
      </div>
    </div>
  );
};
