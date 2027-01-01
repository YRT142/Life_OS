import { expect, it } from 'vitest';
import { normalizeToV2 } from '../src/lib/migration';
import { getCleanState } from '../src/lib/defaults';

it('preserves unknown fields and intentionally empty arrays across two reads', () => {
  const s = getCleanState();
  const raw = {...s, future:{theme:'next'},today:{...s.today,supplements:[],skyDetail:0,
    plan:[{id:'keep', title:'Block', done:false, extra:{available:false}}]}};
  const result = normalizeToV2(normalizeToV2(raw));
  expect(result).toMatchObject({future:raw.future,today:{skyDetail:0,supplements:[],plan:raw.today.plan}});
});

it('normalizes legacy tasks and partial saved modules without adding financial samples', () => {
  const tx = {id:'t',amount:199,title:'A',type:'expense',category:'Other',date:'2026-12-01'};
  const result = normalizeToV2({today:{list:[{id:'legacy',text:'Saved'}]},budget:{transactions:[tx]},health:{meals:[]}});
  expect(result!.tasks[0].id).toBe('legacy');
  expect(result!.budget).toMatchObject({transactions:[tx],jars:[],monthlyIncome:0});
  expect(result!.health!.workouts).toEqual([]);
});

it('blocks malformed or future payloads instead of rewriting them', () => {
  expect(normalizeToV2({today:{},meta:{schemaVersion:3}})).toBeNull();
  expect(normalizeToV2({today:{},health:{meals:'corrupt'}})).toBeNull();
});
