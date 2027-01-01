import { expect, it } from 'vitest';
import { getCleanState } from '../src/lib/defaults';
import { pendingWrite, combine, payloadFor } from '../src/features/state/sync';

it('keeps a local draft on first insert, and after failed or stale acknowledgments', () => {
  const draft = getCleanState();
  draft.profile.name = 'edited';
  expect(combine(draft, null, null).state.profile.name).toBe('edited');
  expect(pendingWrite(draft,null)).toBe(true);
  const base = structuredClone(draft);
  draft.profile.name = 'newer';
  expect(pendingWrite(draft,base)).toBe(true);
  expect(pendingWrite(draft,structuredClone(draft))).toBe(false);
});

it('rebases disjoint changes, but requires review for a concurrent jar edit', () => {
  const base = getCleanState();
  base.budget!.jars.push({id:'j',name:'rain',target:150,saved:100,color:'red',icon:'target'});
  const phone = structuredClone(base);
  const desktop = structuredClone(base);
  phone.budget!.jars[0].saved = 20;
  desktop.profile.name = 'Edited';
  const merged = combine(phone,desktop,base);
  expect(merged.state.profile.name).toBe('Edited');
  expect(merged.state.budget!.jars[0].saved).toBe(20);
  desktop.budget!.jars[0].saved = 45;
  expect(combine(phone,desktop,base).conflicts).toContain('budget.jars.j.saved');
});

it('treats a server JSONB key reorder as an acknowledgment', () => {
  const before = getCleanState();
  const after = {...before, meta:Object.fromEntries(Object.entries(before.meta).reverse())};
  expect(pendingWrite(before,after as typeof before)).toBe(false);
});

it('does not send revision to legacy tables and never reuses an acknowledged revision', () => {
  const s = getCleanState();
  expect(payloadFor(s,undefined)).not.toHaveProperty('revision');
  expect(payloadFor(s,0)).toMatchObject({revision:1,schema_version:2});
  expect(payloadFor(s,2).revision).toBe(3);
});
