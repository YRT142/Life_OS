import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { SyncStatus } from '../types/lifeos';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useStateSync } from '../features/state/useStateSync';
import type { Conflict as PendingMerge } from '../features/state/sync';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useLifeOS } from './LifeOSContext';

export type LicenseStatus = 'loading' | 'active' | 'unlicensed';

interface SyncContextValue {
  user: User | null;
  session: Session | null;
  authReady: boolean;
  isConfigured: boolean;
  syncStatus: SyncStatus;
  licenseStatus: LicenseStatus;
  licensePlan: string | null;
  lastSyncedAt: string | null;
  pendingMerge: PendingMerge | null;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  passwordRecoveryOpen: boolean;
  setPasswordRecoveryOpen: (open: boolean) => void;
  sessionKickedMessage: string | null;
  clearSessionKickedMessage: () => void;
  signInWithEmail: (email: string, password: string) => Promise<string | null>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<string | null>;
  signInWithMagicLink: (email: string) => Promise<string | null>;
  sendPasswordReset: (email: string) => Promise<string | null>;
  updatePassword: (newPassword: string) => Promise<string | null>;
  signInWithGoogle: () => Promise<string | null>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  refreshLicense: () => Promise<boolean>;
  resolveMerge: (strategy: 'use_local' | 'use_cloud' | 'merge') => Promise<void>;
  deleteCloudData: () => Promise<boolean>;
}

const SyncContext = createContext<SyncContextValue | null>(null);
const SESSION_KEY = 'nap_device_session_id';

function getOrCreateDeviceSessionId(): string {
  try {
    const existing = sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(SESSION_KEY, created);
    return created;
  } catch {
    return `sess_${Date.now()}`;
  }
}

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { showToast } = useLifeOS();
  const isOnline = useOnlineStatus();

  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus>('loading');
  const [licensePlan, setLicensePlan] = useState<string | null>(null);
  const { pullFromCloud, syncStatus, lastSyncedAt, pendingMerge, resolveMerge, syncNow, loading, retry, deleted } =
    useStateSync(licenseStatus === 'active' ? user?.id : undefined, isOnline);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [passwordRecoveryOpen, setPasswordRecoveryOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const hash = window.location.hash;
    const queryType = new URLSearchParams(window.location.search).get('type');
    return hash.includes('type=recovery') || queryType === 'recovery';
  });
  const [sessionKickedMessage, setSessionKickedMessage] = useState<string | null>(null);

  const deviceSessionIdRef = useRef<string>(getOrCreateDeviceSessionId());

  const checkLicense = useCallback(async (targetUser: User): Promise<boolean> => {
    if (!supabase) {
      setLicenseStatus('unlicensed');
      return false;
    }

    setLicenseStatus('loading');
    const email = targetUser.email?.toLowerCase().trim() ?? '';

    const { data, error } = await supabase
      .from('paid_licenses')
      .select('id, plan, status')
      .eq('status', 'active')
      .or(`user_id.eq.${targetUser.id}${email ? `,email.eq.${email}` : ''}`)
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      setLicenseStatus('unlicensed');
      setLicensePlan(null);
      return false;
    }

    setLicenseStatus('active');
    setLicensePlan((data.plan as string | undefined) ?? 'lifetime');
    return true;
  }, []);

  const hydrateAuthorizedUser = useCallback(
    async (nextSession: Session | null) => {
      const nextUser = nextSession?.user ?? null;
      setSession(nextSession);
      setUser(nextUser);

      if (!nextUser) {
        setLicenseStatus('unlicensed');
        setLicensePlan(null);
        setAuthReady(true);
        return;
      }

      const active = await checkLicense(nextUser);
      setAuthReady(true);

      if (active) {
        // Register this device session against active_session_id
        if (nextSession?.access_token) {
          void fetch('/api/register-session', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${nextSession.access_token}`,
            },
            body: JSON.stringify({
              sessionId: deviceSessionIdRef.current,
              action: 'register',
            }),
          }).catch(() => {});
        }
        await pullFromCloud(nextUser);
      }
    },
    [checkLicense, pullFromCloud]
  );

  // Subscribe to Supabase Auth state changes
  useEffect(() => {
    if (!supabase) {
      setLicenseStatus('unlicensed');
      setAuthReady(true);
      return;
    }

    void supabase.auth.getSession().then(({ data }) => {
      void hydrateAuthorizedUser(data.session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryOpen(true);
      }
      void hydrateAuthorizedUser(nextSession);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [hydrateAuthorizedUser]); // eslint-disable-line react-hooks/exhaustive-deps

  // Anti-sharing periodic session check (25s + tab focus)
  useEffect(() => {
    if (!user || !session?.access_token || licenseStatus !== 'active') return;

    const verifySession = async () => {
      if (!navigator.onLine) return;
      try {
        const res = await fetch('/api/register-session', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            sessionId: deviceSessionIdRef.current,
            action: 'check',
          }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as { valid?: boolean };
        if (json.valid === false) {
          setSessionKickedMessage('Signed out because your account was opened on another device.');
          setAuthModalOpen(true);
          await supabase?.auth.signOut();
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const interval = window.setInterval(() => void verifySession(), 25_000);
    const onVis = () => {
      if (document.visibilityState === 'visible') void verifySession();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [user, session?.access_token, licenseStatus]);

  // Track online/offline recovery
  const refreshLicense = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    const active = await checkLicense(user);
    if (active) {
      await hydrateAuthorizedUser(session);
    }
    return active;
  }, [user, session, checkLicense, hydrateAuthorizedUser]);

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<string | null> => {
    if (!supabase) return 'Supabase is not configured yet.';
    setSessionKickedMessage(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName: string): Promise<string | null> => {
      if (!supabase) return 'Supabase is not configured yet.';
      setSessionKickedMessage(null);
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data: { display_name: displayName.trim() || 'Explorer' },
        },
      });
      return error ? error.message : null;
    },
    []
  );

  const signInWithMagicLink = useCallback(async (email: string): Promise<string | null> => {
    if (!supabase) return 'Supabase is not configured yet.';
    setSessionKickedMessage(null);
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    return error ? error.message : null;
  }, []);

  const sendPasswordReset = useCallback(async (email: string): Promise<string | null> => {
    if (!supabase) return 'Supabase is not configured yet.';
    setSessionKickedMessage(null);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    return error ? error.message : null;
  }, []);

  const updatePassword = useCallback(
    async (newPassword: string): Promise<string | null> => {
      if (!supabase) return 'Supabase is not configured yet.';
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) return error.message;
      if (
        typeof window !== 'undefined' &&
        (window.location.hash.includes('type=recovery') ||
          window.location.search.includes('type=recovery'))
      ) {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
      setPasswordRecoveryOpen(false);
      showToast('Password updated successfully', 'success');
      return null;
    },
    [showToast]
  );

  const signInWithGoogle = useCallback(async (): Promise<string | null> => {
    if (!supabase) return 'Supabase is not configured yet.';
    setSessionKickedMessage(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    return error ? error.message : null;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setLicenseStatus('unlicensed');
    setLicensePlan(null);
    showToast('Signed out', 'info');
  }, [showToast]);

  const deleteCloudData = useCallback(async (): Promise<boolean> => {
    if (!supabase || !user) return false;
    try {
      const { error } = await supabase
        .from('user_life_os_state')
        .delete()
        .eq('user_id', user.id);
      if (error) throw error;
      deleted();
      showToast('Saved account data deleted', 'info');
      return true;
    } catch {
      showToast('Failed to delete saved account data', 'error');
      return false;
    }
  }, [user, showToast]);

  return (
    <SyncContext.Provider
      value={{
        user,
        session,
        authReady,
        isConfigured: isSupabaseConfigured,
        syncStatus,
        licenseStatus,
        licensePlan,
        lastSyncedAt,
        pendingMerge,
        authModalOpen,
        setAuthModalOpen,
        passwordRecoveryOpen,
        setPasswordRecoveryOpen,
        sessionKickedMessage,
        clearSessionKickedMessage: () => setSessionKickedMessage(null),
        signInWithEmail,
        signUpWithEmail,
        signInWithMagicLink,
        sendPasswordReset,
        updatePassword,
        signInWithGoogle,
        signOut,
        syncNow,
        refreshLicense,
        resolveMerge,
        deleteCloudData,
      }}
    >
      {loading && !passwordRecoveryOpen ? (
        <div role="status" className="min-h-screen grid place-content-center gap-4 text-center">
          {syncStatus === 'offline' || syncStatus === 'error' ? (
            <>
              <p>Could not safely load your workspace. Your saved data is unchanged.</p>
              <button className="min-h-[44px]" type="button" onClick={retry}>Retry sync</button>
              <button className="min-h-[44px]" type="button" onClick={() => void signOut()}>Sign out</button>
            </>
          ) : 'Loading your workspace…'}
        </div>
      ) : children}
    </SyncContext.Provider>
  );
};

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used within SyncProvider');
  return ctx;
}
