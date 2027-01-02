import type { LifeOSState } from '../../types/lifeos';
import { record } from './codec';
import { lockedSex, withBody } from '../health/development';

type Side = 'local' | 'cloud';
// JSONB can reorder keys and drops undefined properties. Array order matters.
export function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((v,i) => equal(v,b[i]));
  }
  if (!record(a) || !record(b)) return false;
  return Object.keys(a).every(k => equal(a[k],b[k])) &&
    Object.keys(b).every(k => b[k] === undefined || Object.prototype.hasOwnProperty.call(a,k));
}

function indexRows(rows: unknown[], key: string) {
  const map = new Map<string, unknown>();
  for (const row of rows) {
    if (!record(row) || typeof row[key] !== 'string' || map.has(row[key])) return null;
    map.set(row[key], row);
  }
  return map;
}

// Missing in the common base means a new record. Missing on one side alone
// is a deletion only if that record was in the base. Concurrent scalar edits
// require review. No amount or counter is silently summed or maximized.
export function reconcileStates(local: LifeOSState, cloud: LifeOSState, base?: LifeOSState, prefer: Side = 'local') {
  const conflicts: string[] = [];
  function merge(l: unknown, r: unknown, b: unknown, path: string): unknown {
    if (equal(l, r)) return l;
    if (equal(l, b)) return r;
    if (equal(r, b)) return l;
    if (path === 'activeView' || path === 'meta.updatedAt' || path === 'meta.lastSyncedAt') return l;
    if (record(l) && record(r) && (b === undefined || record(b))) {
      const keys = new Set([...Object.keys(l), ...Object.keys(r)]);
      return Object.fromEntries([...keys].map(k => [k, merge(l[k], r[k], b?.[k], path ? path + '.' + k : k)]));
    }
    if (Array.isArray(l) && Array.isArray(r)) {
      const prior = Array.isArray(b) ? b : [];
      const key = ['today.checkinHistory','today.shutdownLogs'].includes(path) ? 'date' : 'id';
      const left = indexRows(l,key), right = indexRows(r,key), old = indexRows(prior,key);
      if (left && right && old) {
        return [...new Set([...left.keys(), ...right.keys()])]
          .map(id => merge(left.get(id),right.get(id),old.get(id),path + '.' + id))
          .filter(value => value !== undefined);
      }
      if (/\.(completedDates|takenDates)$/.test(path)) {
        return [...new Set([...l, ...r])].filter(date =>
          !prior.includes(date) || (l.includes(date) && r.includes(date))).sort();
      }
      if (l.length === r.length && (prior.length === l.length || !b) &&
          /\.(days|pixels|gratitude|gratitudeChecked|tomorrowTop3|streak)$/.test(path)) {
        return l.map((v,i) => merge(v,r[i],prior[i],path + '.' + i));
      }
      if (!b && !l.length) return r;
      if (!b && !r.length) return l;
    }
    conflicts.push(path);
    return prefer === 'local' ? l : r;
  }
  let state = merge(local,cloud,base,'') as LifeOSState;
  // Two devices can log different workouts with identical durations. A scalar
  // merge loses one session. Rebuild only when both deltas are fully explained
  // by today's session IDs, leaving independent manual movement edits alone.
  const date = state.today.dateKey;
  if (base && [local,cloud,base].every(s=>s.today.dateKey===date) &&
      !equal(local.health?.workouts,base.health?.workouts) &&
      !equal(cloud.health?.workouts,base.health?.workouts)) {
    const minutes = (s:LifeOSState) => (s.health?.workouts ?? []).reduce(
      (sum,w)=>sum+(w.date===date ? w.minutes : 0),0);
    const extra = base.today.move-minutes(base);
    if (extra>=0 && [local,cloud].every(s=>s.today.move-minutes(s)===extra)) {
      const move = extra + minutes(state);
      const log = state.dailyLogs[date];
      state = {...state, today:{...state.today,move}, dailyLogs:log ?
        {...state.dailyLogs,[date]:{...log,moveMin:move}} : state.dailyLogs};
    }
  }
  const sex = lockedSex(base?.health) ?? lockedSex(cloud.health) ?? lockedSex(local.health);
  return {state:withBody(state,sex), conflicts};
}
