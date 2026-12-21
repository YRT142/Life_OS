import React, { useCallback, useState } from 'react';
import { Cloud, Layers, Loader2, Mail, Sparkles, UserCheck } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useLifeOS } from '../../store/LifeOSContext';
import { useSync } from '../../store/SyncContext';

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
  isAuthOnly?: boolean;
}

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  onClose,
  isAuthOnly = false,
}) => {
  const { dispatch, showToast } = useLifeOS();
  const {
    isConfigured,
    signInWithEmail,
    signUpWithEmail,
    signInWithMagicLink,
    signInWithGoogle,
  } = useSync();

  const [mode, setMode] = useState<'welcome' | 'signin' | 'signup' | 'magic'>(
    isAuthOnly ? 'signin' : 'welcome'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loadSample, setLoadSample] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  const finishAsGuest = useCallback(() => {
    if (loadSample) {
      dispatch({ type: 'LOAD_SAMPLE_TEMPLATE' });
      showToast('Sample template loaded — exploring in Guest Mode', 'success');
    } else {
      dispatch({ type: 'SET_ONBOARDED', value: true });
      showToast('Welcome to Life OS 2.0 (Guest Mode)', 'info');
    }
    onClose();
  }, [dispatch, loadSample, onClose, showToast]);

  const handleModalClose = useCallback(() => {
    if (!isAuthOnly) finishAsGuest();
    else onClose();
  }, [isAuthOnly, finishAsGuest, onClose]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);

    let err: string | null = null;
    if (mode === 'signin') {
      err = await signInWithEmail(email.trim(), password);
      if (!err) {
        showToast('Signed in successfully', 'success');
        onClose();
      }
    } else if (mode === 'signup') {
      err = await signUpWithEmail(email.trim(), password, displayName);
      if (!err) {
        setFeedback({
          type: 'success',
          text: 'Account created! Check your email if confirmation is enabled.',
        });
      }
    } else if (mode === 'magic') {
      err = await signInWithMagicLink(email.trim());
      if (!err) {
        setFeedback({
          type: 'success',
          text: 'Magic link sent! Check your inbox to sign in.',
        });
      }
    }

    if (err) setFeedback({ type: 'error', text: err });
    setBusy(false);
  };

  const handleGoogle = async () => {
    setFeedback(null);
    setBusy(true);
    const err = await signInWithGoogle();
    if (err) setFeedback({ type: 'error', text: err });
    setBusy(false);
  };

  const effectiveMode = isAuthOnly && mode === 'welcome' ? 'signin' : mode;

  return (
    <Modal
      open={open}
      onClose={handleModalClose}
      title={
        effectiveMode === 'welcome'
          ? 'Welcome to Life OS 2.0'
          : effectiveMode === 'signup'
            ? 'Create Your Private Account'
            : effectiveMode === 'magic'
              ? 'Sign In with Magic Link'
              : 'Sign In to Sync Across Devices'
      }
      subtitle={
        effectiveMode === 'welcome'
          ? 'Your private, offline-first personal operating system.'
          : 'All personal data is isolated with Row-Level Security.'
      }
      maxWidthClass="max-w-md"
    >
      {effectiveMode === 'welcome' ? (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-gradient-to-br from-blue-500/12 to-cyan-500/5 border border-blue-500/20 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center shrink-0">
              <Layers className="w-5 h-5 text-white" />
            </div>
            <div className="text-xs text-slate-300 leading-relaxed">
              Instant local speed, offline reliability, and optional private cloud sync for your
              tasks, habits, calendar, and 2027 goals.
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#090C12]/70 border border-white/[0.08] cursor-pointer hover:border-blue-500/30 transition-colors">
            <input
              type="checkbox"
              checked={loadSample}
              onChange={(e) => setLoadSample(e.target.checked)}
              className="mt-0.5 rounded border-white/20 bg-transparent text-blue-500"
            />
            <div>
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Load Sample Template
              </div>
              <div className="text-[11px] text-muted mt-0.5">
                Explore with sample tasks, habits &amp; mind map. Leave unchecked for a clean slate.
              </div>
            </div>
          </label>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={finishAsGuest}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-lg shadow-blue-600/20"
            >
              <UserCheck className="w-4 h-4" />
              <span>Continue as Guest (Local Only)</span>
            </button>

            <button
              type="button"
              onClick={() => setMode('signin')}
              className="w-full py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
            >
              <Cloud className="w-4 h-4 text-cyan-400" />
              <span>Sign In / Create Account</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {!isConfigured && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 leading-relaxed">
              Supabase environment variables aren&apos;t set yet. The app works fully in{' '}
              <strong>Guest Mode (Local Only)</strong>. Add <code>VITE_SUPABASE_URL</code> and{' '}
              <code>VITE_SUPABASE_ANON_KEY</code> to enable live cloud accounts.
            </div>
          )}

          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 bg-[#090C12] p-1 rounded-xl border border-white/[0.07]">
            {[
              { id: 'signin', label: 'Sign In' },
              { id: 'signup', label: 'Sign Up' },
              { id: 'magic', label: 'Magic Link' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id as 'signin' | 'signup' | 'magic');
                  setFeedback(null);
                }}
                className={`py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  effectiveMode === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'text-muted hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            {effectiveMode === 'signup' && (
              <div>
                <label className="block text-xs text-muted mb-1">Display Name</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your name"
                  className="w-full bg-[#090C12] border border-white/[0.1] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-muted mb-1">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-[#090C12] border border-white/[0.1] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
              />
            </div>

            {effectiveMode !== 'magic' && (
              <div>
                <label className="block text-xs text-muted mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-[#090C12] border border-white/[0.1] rounded-xl px-3.5 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            {feedback && (
              <div
                className={`p-2.5 rounded-xl text-xs border ${
                  feedback.type === 'error'
                    ? 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || !isConfigured}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Mail className="w-4 h-4" />
              )}
              <span>
                {effectiveMode === 'signin'
                  ? 'Sign In'
                  : effectiveMode === 'signup'
                    ? 'Create Account'
                    : 'Send Magic Link'}
              </span>
            </button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-white/[0.08]" />
            <span className="px-3 text-[10px] font-mono uppercase text-muted">or</span>
            <div className="flex-1 border-t border-white/[0.08]" />
          </div>

          <button
            type="button"
            disabled={busy || !isConfigured}
            onClick={handleGoogle}
            className="w-full py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-50 border border-white/[0.1] text-white text-sm font-medium flex items-center justify-center gap-2 transition-colors"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
            </svg>
            <span>Continue with Google</span>
          </button>

          {!isAuthOnly && (
            <button
              type="button"
              onClick={() => setMode('welcome')}
              className="w-full text-center text-xs text-muted hover:text-white pt-1"
            >
              ← Back to Guest Mode option
            </button>
          )}
        </div>
      )}
    </Modal>
  );
};
