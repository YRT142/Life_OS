import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getCleanState } from '../../lib/defaults';
import { normalizeToV2 } from '../../lib/migration';
import { supabase } from '../../lib/supabase';
import { reducer, useLifeOS } from '../../store/LifeOSContext';
import { lockedSex, withBody } from '../health/development';
import type { LifeOSState, SyncStatus } from '../../types/lifeos';
import { runDailyRollover } from '../../utils/dailyRollover';
import { reconcileStates } from './merge';
import { readDraft, saveDraft, snapshot } from './ownerCache';
import { combine, fetchRow, pendingWrite, revisionEnabled, writeRow, type Conflict, type Row } from './sync';

type Resolution = 'use_local' | 'use_cloud' | 'merge';
type Controller = {
  edit: (state: LifeOSState) => void;
  flush: () => Promise<void>;
  resolve: (choice: Resolution) => Promise<void>;
  deleted: () => void;
};

export function useStateSync(authorizedId: string | undefined, online: boolean) {
  const {state, dispatch, showToast, confirmBody} = useLifeOS();
  const [account, setAccount] = useState<User | null>(null);
  const [ready, setReady] = useState<string>();
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [pendingMerge, setPendingMerge] = useState<Conflict | null>(null);
  const controller = useRef<Controller | null>(null);
  const [attempt,setAttempt] = useState(0);
  const owner = account?.id === authorizedId ? authorizedId : undefined;
  const pullFromCloud = useCallback(async (user: User) => setAccount(user), []);
  const name = account?.user_metadata?.full_name || account?.user_metadata?.display_name ||
    account?.email?.split('@')[0] || 'Explorer';

  useEffect(() => {
    setReady(undefined);
    setLastSyncedAt(null);
    setPendingMerge(null);
    if (!owner) return;
    const abort = new AbortController();
    const {signal} = abort;
    let base: Row | null = null;
    let current: LifeOSState | undefined;
    let conflict: Conflict | null = null;
    let timer: number | undefined;
    let deadline: number | undefined;
    let running: Promise<void> | undefined;
    let repeat = false;
    let refresh = false;
    let loaded = false;

    const fail = () => {
      if (signal.aborted) return;
      setSyncStatus(navigator.onLine ? 'error' : 'offline');
      showToast('Sync paused. Check storage and connection before retrying.', 'error');
    };
    const publish = (next: LifeOSState) => {
      current = next;
      dispatch({type:'SET_STATE',payload:next,preserveTimestamp:true,hydratedOwner:owner});
      setReady(owner);
    };
    const checkpoint = async (backup?: unknown) => {
      if (current && !signal.aborted) await saveDraft(owner,{state:current,base},backup);
    };

    async function pull() {
      const remote = await fetchRow(owner!,signal, loaded ? undefined : raw => snapshot(owner!, 'cloud', raw));
      if (signal.aborted) return;
      if (base && !remote) throw new Error('Remote state removed');
      const local = current;
      const original = base;
      const result = local ? combine(local,remote?.state ?? null,original?.state ?? null) :
        {state:remote?.state ?? getCleanState(name),conflicts:[]};
      if (local && remote && result.conflicts.length) {
        conflict = {localState:local,cloudState:remote.state,base:original?.state,paths:result.conflicts};
        await checkpoint(conflict);
        if (signal.aborted) return;
        if (current !== local) {
          conflict = null;
          refresh = true;
          repeat = true;
          return;
        }
        base = remote;
        setPendingMerge(conflict);
        setSyncStatus('error');
        if (!loaded) publish(local);
        return;
      }
      base = remote;
      const rolled = runDailyRollover(result.state).state;
      const next = {...rolled, meta:{...rolled.meta, onboarded:true}};
      if (!loaded || !local || pendingWrite(next,local)) publish(next);
      await checkpoint();
      if (!signal.aborted) setLastSyncedAt(remote?.updated_at ?? null);
    }

    async function work() {
      if (!loaded) {
        const draft = await readDraft(owner!);
        if (signal.aborted) return;
        if (draft) {
          await snapshot(owner!, 'device', draft.state);
          if (signal.aborted) return;
          const saved = normalizeToV2(draft.state);
          if (!saved) throw new Error('Unreadable local draft');
          current = saved;
          base = draft.base;
        }
      }
      if (!navigator.onLine) {
        if (!loaded && current) publish(runDailyRollover(current).state);
        loaded = !!current;
        setSyncStatus('offline');
        return;
      }
      setSyncStatus('saving');
      if (!loaded || refresh) {
        refresh = false;
        await pull();
        if (signal.aborted || conflict) return;
        loaded = true;
      }
      if (!current) return;
      for (let tries = 0; tries < 3 && pendingWrite(current,base?.state ?? null); tries++) {
        const submitted: LifeOSState = current;
        await checkpoint();
        if (signal.aborted) return;
        const ack = await writeRow(owner!,submitted,base,signal);
        if (signal.aborted) return;
        if (!ack) {
          await pull();
          if (signal.aborted || conflict) return;
          continue;
        }
        base = ack;
        setLastSyncedAt(ack.updated_at);
        await checkpoint();
        if (signal.aborted) return;
        if (current !== submitted) { repeat = true; return; }
      }
      if (pendingWrite(current,base?.state ?? null)) throw new Error('Concurrent writers');
      setSyncStatus('synced');
    }

    function flush(): Promise<void> {
      window.clearTimeout(deadline);
      deadline = undefined;
      window.clearTimeout(timer);
      if (signal.aborted || conflict) return Promise.resolve();
      if (running) { repeat = true; return running; }
      running = work().catch(fail).finally(() => {
        running = undefined;
        if (repeat && !signal.aborted) { repeat = false; void flush(); }
      });
      return running;
    }
    function invalidate() { refresh = true; void flush(); }
    // Serialize the one-time selection with regular writes. Show it only after
    // the owner's conditional update wins. A stale device must first refetch.
    confirmBody.current = async (accountId, bodySex) => {
      if (accountId !== owner || signal.aborted || !navigator.onLine || running || conflict ||
          !loaded || !current || !base || pendingWrite(current,base.state) || lockedSex(current.health)) return false;
      const prior = current;
      const candidate = reducer(prior,{type:'LOCK_BODY_SEX',bodySex,confirmed:true});
      let accepted = false;
      setSyncStatus('saving');
      running = writeRow(owner,candidate,base,signal).then(async ack=>{
        if (signal.aborted || !current) return;
        if (!ack) { refresh = repeat = true; return; }
        base = ack;
        if (prior !== current) repeat = true;
        publish(prior === current ? candidate : withBody(current,bodySex));
        await checkpoint();
        if (signal.aborted) return;
        accepted = true;
        setLastSyncedAt(ack.updated_at);
        setSyncStatus('synced');
      }).catch(fail).finally(()=>{
        running = undefined;
        if (repeat && !signal.aborted) { repeat = false; void flush(); }
      });
      await running;
      return accepted;
    };
    controller.current = {
      flush,
      edit(next) {
        if (signal.aborted || !current || !pendingWrite(next,current)) return;
        current = next;
        void checkpoint().catch(fail);
        if (conflict) return;
        setSyncStatus(navigator.onLine ? 'saving' : 'offline');
        window.clearTimeout(timer);
        timer = window.setTimeout(flush, 300);
        deadline ??= window.setTimeout(flush, 1000);
      },
      async resolve(choice) {
        if (!conflict || choice === 'merge') return;
        const {localState,cloudState,base:ancestor} = conflict;
        const result = reconcileStates(localState,cloudState,ancestor,choice === 'use_local' ? 'local' : 'cloud');
        const resolved = runDailyRollover(result.state).state;
        publish({...resolved,meta:{...resolved.meta, updatedAt:new Date().toISOString()}});
        loaded = true;
        conflict = null;
        setPendingMerge(null);
        try { await checkpoint(); await flush(); } catch { fail(); }
      },
      deleted() { base = null; },
    };
    const onVisibility = () => document.hidden ? void flush() : invalidate();
    document.addEventListener('visibilitychange',onVisibility);
    window.addEventListener('online',invalidate);
    const channel = revisionEnabled && supabase
      ? supabase.channel('state-' + owner).on('postgres_changes',
          {event:'UPDATE',schema:'public',table:'user_life_os_state',filter:'user_id=eq.' + owner},
          invalidate).subscribe(status => { if (status === 'SUBSCRIBED') invalidate(); })
      : undefined;
    void flush();
    return () => {
      abort.abort();
      confirmBody.current = null;
      controller.current = null;
      window.clearTimeout(deadline);
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange',onVisibility);
      window.removeEventListener('online',invalidate);
      if (channel) void supabase?.removeChannel(channel);
    };
  },[owner, name, attempt, dispatch, showToast, confirmBody]);

  useEffect(() => {
    if (ready && ready === owner && !pendingMerge) controller.current?.edit(state);
  },[ready,owner,state,pendingMerge]);
  useEffect(() => {
    if (owner && !online) setSyncStatus('offline');
  },[online,owner]);

  return {
    pullFromCloud, syncStatus, lastSyncedAt, pendingMerge,
    loading: !!authorizedId && ready !== authorizedId,
    retry: () => setAttempt(n => n + 1),
    syncNow: async () => { await controller.current?.flush(); },
    resolveMerge: async (choice: Resolution) => { await controller.current?.resolve(choice); },
    deleted: () => controller.current?.deleted(),
  };
}
