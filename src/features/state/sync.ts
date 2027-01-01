import type { LifeOSState } from '../../types/lifeos';
import { SCHEMA_VERSION } from '../../lib/defaults';
import { normalizeToV2 } from '../../lib/migration';
import { supabase } from '../../lib/supabase';
import { equal, reconcileStates } from './merge';

export type Row = { state: LifeOSState; updated_at: string; revision?: number };
export type Conflict = { localState: LifeOSState; cloudState: LifeOSState; base?: LifeOSState; paths: string[] };
export const revisionEnabled = import.meta.env.VITE_STATE_REVISION === 'true';
const table = 'user_life_os_state';

export function pendingWrite(state: LifeOSState, acknowledged: LifeOSState | null) {
  return !equal(state,acknowledged);
}

export function combine(local: LifeOSState, remote: LifeOSState | null, base: LifeOSState | null) {
  if (!remote) return { state: local, conflicts: [] };
  return reconcileStates(local, remote, base ?? undefined);
}

export function payloadFor(state: LifeOSState, revision?: number) {
  if (revision !== undefined && (!Number.isSafeInteger(revision) || revision < 0 || revision >= Number.MAX_SAFE_INTEGER)) {
    throw new Error('Unsupported state revision');
  }
  return {
    state, schema_version: SCHEMA_VERSION, client_updated_at: state.meta.updatedAt,
    ...(revision === undefined ? {} : {revision: revision + 1}),
  };
}

export async function fetchRow(owner: string, signal: AbortSignal, backup?: (raw: unknown) => Promise<void>): Promise<Row | null> {
  if (!supabase) throw new Error('Sync unavailable');
  const {data,error} = await supabase.from(table).select('*').eq('user_id',owner)
    .abortSignal(signal).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  if (backup && !signal.aborted) await backup(data.state);
  const state = normalizeToV2(data.state);
  if (!state || data.schema_version > SCHEMA_VERSION || !data.updated_at) throw new Error('Unreadable cloud state');
  return { state, updated_at: data.updated_at, revision: data.revision };
}

// One conditional write. A stale update or insert race must refetch and merge.
export async function writeRow(owner: string, state: LifeOSState, prior: Row | null, signal: AbortSignal): Promise<Row | null> {
  if (!supabase) throw new Error('Sync unavailable');
  const revision = prior ? prior.revision : revisionEnabled ? 0 : undefined;
  const payload = payloadFor(state,revision);
  const query = prior
    ? supabase.from(table).update(payload).eq('user_id', owner)
        .eq(revision === undefined ? 'updated_at' : 'revision', revision ?? prior.updated_at)
    : supabase.from(table).insert({...payload,user_id:owner});
  const {data,error} = await query.select('updated_at').abortSignal(signal).maybeSingle();
  if (error?.code === '23505') return null;
  if (error) throw error;
  return data?.updated_at ? {state, updated_at:data.updated_at, revision:payload.revision} : null;
}
