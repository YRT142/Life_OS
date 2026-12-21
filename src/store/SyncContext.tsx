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
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useLifeOS } from './LifeOSContext';

interface PendingMerge {
  cloudState: LifeOSState;
  localState: LifeOSState;
}

interface SyncContextValue {
  user: User | null;
  session: Session | null;
  isConfigured: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  pendingMerge: PendingMerge | null;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  signInWithEmail: (email: string, password: string) => Promise<string | null>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<string | null>;
  signInWithMagicLink: (email: string) => Promise<string | null>;
  signInWithGoogle: () => Promise<string | null>;
  signOut: () => Promise<void>;
  syncNow: () => Promise<void>;
  resolveMerge: (strategy: 'use_local' | 'use_cloud' | 'merge') => Promise<void>;
  deleteCloudData: () => Promise<boolean>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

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
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('guest');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(state.meta.lastSyncedAt ?? null);
  const [pendingMerge, setPendingMerge] = useState<PendingMerge | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const stateRef = useRef<LifeOSState>(state);
  const dirtyRef = useRef(false);
  const isHydratingRef = useRef(false);
  const debounceTimerRef = useRef<number | null>(null);
  const lastPushedUpdatedAtRef = useRef<string>('');

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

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
              // Guest had local edits before signing in -> ask user how to resolve
              setPendingMerge({ cloudState: cloudNormalized, localState: local });
              setSyncStatus('synced');
            } else if (cloudTime >= localTime || !localHasData) {
              cloudNormalized.meta.onboarded = true;
              cloudNormalized.meta.lastSyncedAt = new Date().toISOString();
              lastPushedUpdatedAtRef.current = cloudNormalized.meta.updatedAt;
              dispatch({ type: 'SET_STATE', payload: cloudNormalized, preserveTimestamp: true });
              setLastSyncedAt(cloudNormalized.meta.lastSyncedAt);
              setSyncStatus('synced');
            } else {
              await pushToCloud(targetUser, local);
            }
          }
        } else {
          // Brand new cloud account
          if (localHasData) {
            // Seamlessly push guest's local progress to their new cloud account
            const next = {
              ...local,
              meta: { ...local.meta, onboarded: true, updatedAt: new Date().toISOString() },
            };
            dispatch({ type: 'SET_STATE', payload: next, preserveTimestamp: true });
            await pushToCloud(targetUser, next);
            showToast('Your local progress is now backed up to your account!', 'success');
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

  // Subscribe to Supabase Auth state changes
  useEffect(() => {
    if (!supabase) {
      setSyncStatus(isOnline ? 'guest' : 'offline');
      return;
    }

    void supabase.auth.getSession().then(({ data }) => {
      const s = data.session;
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) {
        void pullFromCloud(s.user);
      } else {
        setSyncStatus(isOnline ? 'guest' : 'offline');
      }
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        void pullFromCloud(nextSession.user);
      } else {
        setSyncStatus(navigator.onLine ? 'guest' : 'offline');
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [pullFromCloud]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track online/offline recovery
  useEffect(() => {
    if (!user) {
      setSyncStatus(isOnline ? 'guest' : 'offline');
      return;
    }
    if (!isOnline) {
      setSyncStatus('offline');
    } else if (dirtyRef.current) {
      void pushToCloud(user, stateRef.current);
    } else {
      setSyncStatus('synced');
    }
  }, [isOnline, user, pushToCloud]);

  // Debounced cloud sync on state edits (1200ms)
  useEffect(() => {
    if (!user || isHydratingRef.current) return;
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
  }, [state, user, isOnline, pushToCloud]);

  // Flush pending sync on tab hide / unload
  useEffect(() => {
    const flush = () => {
      if (user && dirtyRef.current && navigator.onLine) {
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
  }, [user, pushToCloud]);

  const syncNow = useCallback(async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!navigator.onLine) {
      setSyncStatus('offline');
      showToast('Offline — changes saved locally', 'warn');
      return;
    }
    const ok = await pushToCloud(user, stateRef.current);
    showToast(ok ? 'Synced to cloud' : 'Sync failed — saved locally', ok ? 'success' : 'error');
  }, [user, pushToCloud, showToast]);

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
      showToast('Account data synced cleanly', 'success');
    },
    [pendingMerge, user, dispatch, pushToCloud, showToast]
  );

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<string | null> => {
    if (!supabase) return 'Cloud sync is not configured yet.';
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return error ? error.message : null;
  }, []);

  const signUpWithEmail = useCallback(
    async (email: string, password: string, displayName: string): Promise<string | null> => {
      if (!supabase) return 'Cloud sync is not configured yet.';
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
    if (!supabase) return 'Cloud sync is not configured yet.';
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    return error ? error.message : null;
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<string | null> => {
    if (!supabase) return 'Cloud sync is not configured yet.';
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    });
    return error ? error.message : null;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSyncStatus(navigator.onLine ? 'guest' : 'offline');
    showToast('Signed out — local copy preserved', 'info');
  }, [showToast]);

  const deleteCloudData = useCallback(async (): Promise<boolean> => {
    if (!supabase || !user) return false;
    try {
      const { error } = await supabase
        .from('user_life_os_state')
        .delete()
        .eq('user_id', user.id);
      if (error) throw error;
      showToast('Cloud data deleted', 'info');
      return true;
    } catch {
      showToast('Failed to delete cloud data', 'error');
      return false;
    }
  }, [user, showToast]);

  return (
    <SyncContext.Provider
      value={{
        user,
        session,
        isConfigured: isSupabaseConfigured,
        syncStatus,
        lastSyncedAt,
        pendingMerge,
        authModalOpen,
        setAuthModalOpen,
        signInWithEmail,
        signUpWithEmail,
        signInWithMagicLink,
        signInWithGoogle,
        signOut,
        syncNow,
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
