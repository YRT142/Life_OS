import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useSync } from '../../store/SyncContext';
import { useLifeOS } from '../../store/LifeOSContext';

interface OnboardingModalProps {
  open: boolean;
  onClose: () => void;
  prefillEmail?: string;
}

type AuthMode = 'signin' | 'signup' | 'magic' | 'forgot';

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  open,
  onClose,
  prefillEmail,
}) => {
  const { showToast } = useLifeOS();
  const {
    isConfigured,
    sessionKickedMessage,
    clearSessionKickedMessage,
    signInWithEmail,
    signUpWithEmail,
    signInWithMagicLink,
    sendPasswordReset,
    signInWithGoogle,
  } = useSync();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    if (open && prefillEmail) {
      setEmail((prev) => (prev.trim() ? prev : prefillEmail));
    }
  }, [open, prefillEmail]);

  const handleClose = useCallback(() => {
    clearSessionKickedMessage();
    onClose();
  }, [clearSessionKickedMessage, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setBusy(true);

    let err: string | null = null;
    if (mode === 'signin') {
      err = await signInWithEmail(email.trim(), password);
      if (!err) {
        showToast('Signed in successfully', 'success');
        handleClose();
      }
    } else if (mode === 'signup') {
      err = await signUpWithEmail(email.trim(), password, displayName);
      if (!err) {
        setFeedback({
          type: 'success',
          text: 'Account created! If confirmation is required, check your inbox before signing in.',
        });
      }
    } else if (mode === 'magic') {
      err = await signInWithMagicLink(email.trim());
      if (!err) {
        setFeedback({
          type: 'success',
          text: `Magic sign-in link sent to ${email.trim()}. Check your inbox.`,
        });
      }
    } else {
      err = await sendPasswordReset(email.trim());
      if (!err) {
        setFeedback({
          type: 'success',
          text: `Password reset link sent to ${email.trim()}. Open the link to choose a new password.`,
        });
      }
    }

    if (err) {
      setFeedback({ type: 'error', text: err });
    }
    setBusy(false);
  };

  const handleGoogle = async () => {
    setFeedback(null);
    setBusy(true);
    const err = await signInWithGoogle();
    if (err) setFeedback({ type: 'error', text: err });
    setBusy(false);
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title={mode === 'signup' ? 'Create private account' : 'Sign in to Life OS'}
      subtitle="Paid personal planner workspace with automatic account saving"
      maxWidthClass="max-w-md"
    >
      <div className="space-y-4">
        {sessionKickedMessage && (
          <div
            role="alert"
            className="p-3 border rounded-[2px] flex items-start gap-2.5 text-xs"
            style={{
              borderColor: 'var(--color-error)',
              backgroundColor: 'color-mix(in oklab, var(--color-error) 12%, var(--color-paper))',
              color: 'var(--color-ink)',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-error)' }} />
            <span>{sessionKickedMessage}</span>
          </div>
        )}

        {!isConfigured && (
          <div
            className="p-3 border rounded-[2px] text-xs leading-relaxed"
            style={{
              borderColor: 'var(--color-rule-2)',
              backgroundColor: 'var(--color-paper)',
              color: 'var(--color-ink-2)',
            }}
          >
            Supabase credentials are not configured in this environment yet. Add{' '}
            <span className="font-mono">VITE_SUPABASE_URL</span> and{' '}
            <span className="font-mono">VITE_SUPABASE_ANON_KEY</span> to enable authentication.
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogle}
          disabled={busy || !isConfigured}
          className="midnight-btn-secondary w-full min-h-[46px] px-4 text-sm flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 5.04c1.64 0 3.12.56 4.28 1.66l3.2-3.2C17.54 1.68 14.96.6 12 .6 7.36.6 3.36 3.26 1.44 7.12l3.74 2.9C6.06 7.18 8.78 5.04 12 5.04Z"
            />
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.85-.08-1.68-.22-2.47H12v4.67h6.44a5.5 5.5 0 0 1-2.39 3.61l3.67 2.85c2.15-1.98 3.77-4.9 3.77-8.66Z"
            />
            <path
              fill="#FBBC05"
              d="M5.18 14.98A6.96 6.96 0 0 1 4.82 12c0-1.04.18-2.04.5-2.98L1.58 6.12A11.4 11.4 0 0 0 .6 12c0 1.84.44 3.58 1.22 5.12l3.36-2.14Z"
            />
            <path
              fill="#34A853"
              d="M12 23.4c3.24 0 5.96-1.07 7.95-2.91l-3.67-2.85c-1.07.72-2.44 1.14-4.28 1.14-3.22 0-5.94-2.14-6.92-5.02l-3.74 2.9C3.36 20.74 7.36 23.4 12 23.4Z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--color-muted)' }}>
          <span className="flex-1 h-px" style={{ backgroundColor: 'var(--color-rule)' }} />
          <span>or with email</span>
          <span className="flex-1 h-px" style={{ backgroundColor: 'var(--color-rule)' }} />
        </div>

        {/* Mode Switcher */}
        <div
          className="grid grid-cols-3 p-1 border rounded-[2px] gap-1"
          style={{
            backgroundColor: 'var(--color-paper)',
            borderColor: 'var(--color-rule)',
          }}
        >
          {(
            [
              { id: 'signin', label: 'Sign in' },
              { id: 'signup', label: 'Create' },
              { id: 'magic', label: 'Magic link' },
            ] as const
          ).map((tab) => {
            const active = mode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setFeedback(null);
                }}
                className="py-1.5 text-xs font-medium rounded-[2px] transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--color-paper-3)' : 'transparent',
                  color: active ? 'var(--color-ink)' : 'var(--color-muted)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-display-name"
                className="block text-xs font-medium mb-1"
                style={{ color: 'var(--color-ink-2)' }}
              >
                Display name
              </label>
              <input
                id="auth-display-name"
                type="text"
                autoComplete="name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Alex Sharma"
                className="w-full min-h-[44px] px-3 py-2 text-base border rounded-[2px] focus:outline-none"
                style={{
                  backgroundColor: 'var(--color-paper)',
                  borderColor: 'var(--color-rule-2)',
                  color: 'var(--color-ink)',
                }}
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-medium mb-1"
              style={{ color: 'var(--color-ink-2)' }}
            >
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              inputMode="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full min-h-[44px] px-3 py-2 text-base border rounded-[2px] focus:outline-none"
              style={{
                backgroundColor: 'var(--color-paper)',
                borderColor: 'var(--color-rule-2)',
                color: 'var(--color-ink)',
              }}
            />
          </div>

          {mode !== 'magic' && mode !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium"
                  style={{ color: 'var(--color-ink-2)' }}
                >
                  Password
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setFeedback(null);
                    }}
                    className="text-xs underline hover:text-[var(--color-ink)] cursor-pointer"
                    style={{ color: 'var(--color-accent)' }}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="auth-password"
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="w-full min-h-[44px] px-3 py-2 text-base border rounded-[2px] focus:outline-none"
                style={{
                  backgroundColor: 'var(--color-paper)',
                  borderColor: 'var(--color-rule-2)',
                  color: 'var(--color-ink)',
                }}
              />
            </div>
          )}

          {mode === 'forgot' && (
            <div className="text-xs" style={{ color: 'var(--color-muted)' }}>
              Enter your registered email above to receive a password reset link.{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setFeedback(null);
                }}
                className="underline font-medium cursor-pointer"
                style={{ color: 'var(--color-accent)' }}
              >
                Back to password sign in
              </button>
            </div>
          )}

          {feedback && (
            <div
              role="alert"
              className="p-3 border rounded-[2px] flex items-start gap-2 text-xs leading-relaxed"
              style={{
                borderColor:
                  feedback.type === 'error' ? 'var(--color-error)' : 'var(--color-success)',
                backgroundColor:
                  feedback.type === 'error'
                    ? 'color-mix(in oklab, var(--color-error) 12%, var(--color-paper))'
                    : 'color-mix(in oklab, var(--color-success) 12%, var(--color-paper))',
                color: 'var(--color-ink)',
              }}
            >
              {feedback.type === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-error)' }} />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-success)' }} />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !isConfigured}
            className="midnight-btn-primary w-full min-h-[46px] px-4 text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {(mode === 'magic' || mode === 'forgot') && <Mail className="w-4 h-4" />}
            <span>
              {busy
                ? 'Working...'
                : mode === 'signin'
                  ? 'Sign in'
                  : mode === 'signup'
                    ? 'Create account'
                    : mode === 'forgot'
                      ? 'Send password reset link'
                      : 'Send magic sign-in link'}
            </span>
          </button>
        </form>
      </div>
    </Modal>
  );
};
