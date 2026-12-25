import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useSync } from '../../store/SyncContext';

export const PasswordRecoveryModal: React.FC = () => {
  const { user, passwordRecoveryOpen, setPasswordRecoveryOpen, updatePassword } = useSync();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaved(false);

    if (newPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setBusy(true);
    const err = await updatePassword(newPassword);
    setBusy(false);

    if (err) {
      setErrorMsg(err);
      return;
    }

    setSaved(true);
    setNewPassword('');
    setConfirmPassword('');
  };

  return (
    <Modal
      open={passwordRecoveryOpen}
      onClose={() => setPasswordRecoveryOpen(false)}
      title="Set new password"
      subtitle={user?.email ? `Account: ${user.email}` : 'Update your Life OS sign-in password'}
      maxWidthClass="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div
          className="p-3 border rounded-[2px] flex items-center gap-2 text-xs"
          style={{
            borderColor: 'var(--color-rule)',
            backgroundColor: 'var(--color-paper)',
            color: 'var(--color-ink-2)',
          }}
        >
          <KeyRound className="w-4 h-4 shrink-0" style={{ color: 'var(--color-accent)' }} />
          <span>Enter a new password so you can sign in cleanly across devices.</span>
        </div>

        <div>
          <label
            htmlFor="recovery-new-password"
            className="block text-xs font-medium mb-1"
            style={{ color: 'var(--color-ink-2)' }}
          >
            New password
          </label>
          <input
            id="recovery-new-password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="Minimum 6 characters"
            className="w-full min-h-[44px] px-3 py-2 text-base border rounded-[2px] focus:outline-none"
            style={{
              backgroundColor: 'var(--color-paper)',
              borderColor: 'var(--color-rule-2)',
              color: 'var(--color-ink)',
            }}
          />
        </div>

        <div>
          <label
            htmlFor="recovery-confirm-password"
            className="block text-xs font-medium mb-1"
            style={{ color: 'var(--color-ink-2)' }}
          >
            Confirm new password
          </label>
          <input
            id="recovery-confirm-password"
            type="password"
            required
            minLength={6}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter password"
            className="w-full min-h-[44px] px-3 py-2 text-base border rounded-[2px] focus:outline-none"
            style={{
              backgroundColor: 'var(--color-paper)',
              borderColor: 'var(--color-rule-2)',
              color: 'var(--color-ink)',
            }}
          />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 border rounded-[2px] flex items-start gap-2 text-xs"
            style={{
              borderColor: 'var(--color-error)',
              backgroundColor: 'color-mix(in oklab, var(--color-error) 12%, var(--color-paper))',
              color: 'var(--color-ink)',
            }}
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-error)' }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {saved && (
          <div
            className="p-3 border rounded-[2px] flex items-start gap-2 text-xs"
            style={{
              borderColor: 'var(--color-success)',
              backgroundColor: 'color-mix(in oklab, var(--color-success) 12%, var(--color-paper))',
              color: 'var(--color-ink)',
            }}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--color-success)' }} />
            <span>Password updated.</span>
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="midnight-btn-primary w-full min-h-[46px] px-4 text-sm cursor-pointer disabled:opacity-60"
        >
          {busy ? 'Saving...' : 'Save new password'}
        </button>
      </form>
    </Modal>
  );
};
