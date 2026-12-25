import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { LifeOSState, SyncStatus } from '../types/lifeos';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { hasMeaningfulLocalData, normalizeToV2 } from '../lib/migration';
import { getCleanState, SCHEMA_VERSION } from '../lib/defaults';
import { getLocalDateKey, runDailyRollover } from '../utils/dailyRollover';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useLifeOS } from './LifeOSContext';

export type LicenseStatus = 'loading' | 'active' | 'unlicensed';

interface PendingMerge {
  cloudState: LifeOSState;
  localState: LifeOSState;
}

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

function mergeStates(local: LifeOSState, cloud: LifeOSState): LifeOSState {
  const taskIds = new Set(cloud.tasks.map((t) => t.id));
  const mergedTasks = [...cloud.tasks, ...local.tasks.filter((t) => !taskIds.has(t.id))];

  const habitIds = new Set(cloud.today.habits.map((h) => h.id));
  const mergedHabits = [...cloud.today.habits, ...local.today.habits.filter((h) => !habitIds.has(h.id))];

  const planIds = new Set(cloud.today.plan.map((p) => p.id));
  const mergedPlan = [...cloud.today.plan, ...local.today.plan.filter((p) => !planIds.has(p.id))].sort(
    (a, b) => a.hour - b.hour
  );

  const blockIds = new Set(cloud.week.blocks.map((b) => b.id));
  const mergedBlocks = [...cloud.week.blocks, ...local.week.blocks.filter((b) => !blockIds.has(b.id))];

  const journalIds = new Set(cloud.today.journal.map((j) => j.id));
  const mergedJournal = [...local.today.journal.filter((j) => !journalIds.has(j.id)), ...cloud.today.journal];

  const streakIds = new Set(cloud.today.streaks.map((s) => s.id));
  const mergedStreaks = [...cloud.today.streaks, ...local.today.streaks.filter((s) => !streakIds.has(s.id))];

  return {
    ...cloud,
    meta: {
      ...cloud.meta,
      updatedAt: new Date().toISOString(),
      onboarded: true,
      isSampleData: false,
    },
    profile: {
      ...cloud.profile,
      focusMinutes: Math.max(cloud.profile.focusMinutes, local.profile.focusMinutes),
    },
    today: {
      ...cloud.today,
      plan: mergedPlan,
      habits: mergedHabits,
      journal: mergedJournal,
      streaks: mergedStreaks,
      water: Math.max(cloud.today.water, local.today.water),
      move: Math.max(cloud.today.move, local.today.move),
    },
    tasks: mergedTasks,
    week: {
      ...cloud.week,
      blocks: mergedBlocks,
    },
    maps: {
      ...cloud.maps,
      nodes: { ...local.maps.nodes, ...cloud.maps.nodes },
    },
  };
}

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { state, dispatch, showToast } = useLifeOS();
  const isOnline = useOnlineStatus();

  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus>('loading');
  const [licensePlan, setLicensePlan] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(state.meta.lastSyncedAt ?? null);
  const [pendingMerge, setPendingMerge] = useState<PendingMerge | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [passwordRecoveryOpen, setPasswordRecoveryOpen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const hash = window.location.hash;
    const queryType = new URLSearchParams(window.location.search).get('type');
    return hash.includes('type=recovery') || queryType === 'recovery';
  });
  const [sessionKickedMessage, setSessionKickedMessage] = useState<string | null>(null);

  const stateRef = useRef<LifeOSState>(state);
  const dirtyRef = useRef(false);
  const isHydratingRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const lastPushedUpdatedAtRef = useRef<string>('');
  const deviceSessionIdRef = useRef<string>(getOrCreateDeviceSessionId());

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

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

  const pushToCloud = useCallback(
    async (targetUser: User, payloadState: LifeOSState): Promise<boolean> => {
      if (!supabase) return false;
      if (!navigator.onLine) {
        setSyncStatus('offline');
        dirtyRef.current = true;
        return false;
      }

      setSyncStatus('saving');
      try {
        const nowIso = new Date().toISOString();
        const { error } = await supabase.from('user_life_os_state').upsert(
          {
            user_id: targetUser.id,
            state: payloadState,
            schema_version: SCHEMA_VERSION,
            client_updated_at: payloadState.meta.updatedAt,
          },
          { onConflict: 'user_id' }
        );

        if (error) throw error;

        dirtyRef.current = false;
        lastPushedUpdatedAtRef.current = payloadState.meta.updatedAt;
        setLastSyncedAt(nowIso);
        setSyncStatus('synced');
        return true;
      } catch {
        dirtyRef.current = true;
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
        return false;
      }
    },
    []
  );

  const pullFromCloud = useCallback(
    async (targetUser: User) => {
      if (!supabase) return;
      isHydratingRef.current = true;
      setSyncStatus('saving');

      try {
        const { data, error } = await supabase
          .from('user_life_os_state')
          .select('state, updated_at, client_updated_at')
          .eq('user_id', targetUser.id)
          .maybeSingle();

        if (error) throw error;

        const local = stateRef.current;
        const localHasData = hasMeaningfulLocalData(local);

        if (data?.state) {
          const cloudNormalized = normalizeToV2(data.state, true);
          if (cloudNormalized) {
            const cloudTime = new Date(data.client_updated_at ?? data.updated_at).getTime();
            const localTime = new Date(local.meta.updatedAt).getTime();

            if (localHasData && local.meta.onboarded && !local.meta.lastSyncedAt) {
              setPendingMerge({ cloudState: cloudNormalized, localState: local });
              setSyncStatus('synced');
            } else if (cloudTime >= localTime || !localHasData) {
              const rolled = runDailyRollover(cloudNormalized, getLocalDateKey());
              rolled.state.meta.onboarded = true;
              rolled.state.meta.lastSyncedAt = new Date().toISOString();
              lastPushedUpdatedAtRef.current = rolled.state.meta.updatedAt;
              dispatch({ type: 'SET_STATE', payload: rolled.state, preserveTimestamp: true });
              if (rolled.rolledOver) {
                showToast('New day started — daily system refreshed', 'success');
                void pushToCloud(targetUser, rolled.state);
              }
              setLastSyncedAt(rolled.state.meta.lastSyncedAt);
              setSyncStatus('synced');
            } else {
              await pushToCloud(targetUser, local);
            }
          }
        } else {
          const nameFromAuth =
            (targetUser.user_metadata?.display_name as string | undefined) ||
            (targetUser.user_metadata?.full_name as string | undefined) ||
            targetUser.email?.split('@')[0] ||
            'Explorer';
          const fresh = getCleanState(nameFromAuth);
          fresh.meta.onboarded = true;
          dispatch({ type: 'SET_STATE', payload: fresh, preserveTimestamp: true });
          await pushToCloud(targetUser, fresh);
        }
      } catch {
        setSyncStatus(navigator.onLine ? 'error' : 'offline');
      } finally {
        window.setTimeout(() => {
          isHydratingRef.current = false;
        }, 120);
      }
    },
    [dispatch, pushToCloud, showToast]
  );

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
      setSyncStatus(isOnline ? 'error' : 'offline');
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
  useEffect(() => {
    if (!user || licenseStatus !== 'active') return;
    if (!isOnline) {
      setSyncStatus('offline');
    } else if (dirtyRef.current) {
      void pushToCloud(user, stateRef.current);
    } else {
      setSyncStatus('synced');
    }
  }, [isOnline, user, licenseStatus, pushToCloud]);

  // Debounced cloud sync on state edits (1200ms)
  useEffect(() => {
    if (!user || licenseStatus !== 'active' || isHydratingRef.current) return;
    if (state.meta.updatedAt === lastPushedUpdatedAtRef.current) return;

    dirtyRef.current = true;
    if (!isOnline) {
      setSyncStatus('offline');
      return;
    }

    setSyncStatus('saving');
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = window.setTimeout(() => {
      void pushToCloud(user, stateRef.current);
    }, 1200);

    return () => {
      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, [state, user, licenseStatus, isOnline, pushToCloud]);

  // Flush pending sync on tab hide / unload
  useEffect(() => {
    const flush = () => {
      if (user && licenseStatus === 'active' && dirtyRef.current && navigator.onLine) {
        void pushToCloud(user, stateRef.current);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('beforeunload', flush);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('beforeunload', flush);
    };
  }, [user, licenseStatus, pushToCloud]);

  const refreshLicense = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    const active = await checkLicense(user);
    if (active) {
      await hydrateAuthorizedUser(session);
    }
    return active;
  }, [user, session, checkLicense, hydrateAuthorizedUser]);

  const syncNow = useCallback(async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (licenseStatus !== 'active') return;
    if (!navigator.onLine) {
      setSyncStatus('offline');
      showToast('Offline — changes saved locally', 'warn');
      return;
    }
    const ok = await pushToCloud(user, stateRef.current);
    showToast(
      ok ? 'Progress saved to your account' : 'Save failed — stored locally',
      ok ? 'success' : 'error'
    );
  }, [user, licenseStatus, pushToCloud, showToast]);

  const resolveMerge = useCallback(
    async (strategy: 'use_local' | 'use_cloud' | 'merge') => {
      if (!pendingMerge || !user) return;
      let chosen: LifeOSState;
      if (strategy === 'use_local') {
        chosen = {
          ...pendingMerge.localState,
          meta: { ...pendingMerge.localState.meta, onboarded: true, updatedAt: new Date().toISOString() },
        };
      } else if (strategy === 'use_cloud') {
        chosen = {
          ...pendingMerge.cloudState,
          meta: { ...pendingMerge.cloudState.meta, onboarded: true },
        };
      } else {
        chosen = mergeStates(pendingMerge.localState, pendingMerge.cloudState);
      }
      dispatch({ type: 'SET_STATE', payload: chosen, preserveTimestamp: true });
      setPendingMerge(null);
      await pushToCloud(user, chosen);
      showToast('Account progress merged and saved', 'success');
    },
    [pendingMerge, user, dispatch, pushToCloud, showToast]
  );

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
      {children}
    </SyncContext.Provider>
  );
};

export function useSync(): SyncContextValue {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used within SyncProvider');
  return ctx;
}
