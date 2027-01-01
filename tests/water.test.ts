import { describe, expect, it } from 'vitest';
import { waterAfter, waterLimit } from '../src/features/health/measurements';
import { getCleanState } from '../src/lib/defaults';
import { reducer } from '../src/store/LifeOSContext';
import { runDailyRollover, shiftDateKey } from '../src/utils/dailyRollover';
import { calculateLifeXp } from '../src/utils/xpSystem';

const pour = { type: 'UPDATE_WATER', delta: 1 } as const;
const reset = { type: 'RESET_WATER' } as const;

describe('water panel', () => {
  it('caps the preview at its goal and resets repeatedly to zero', () => {
    const limit = waterLimit(8, 'preview');
    expect(waterAfter(3, limit, pour)).toBe(4);
    expect(waterAfter(7, limit, pour)).toBe(8);
    expect(waterAfter(8, limit, pour)).toBe(8);
    expect(waterAfter(8, limit, reset)).toBe(0);
    expect(waterAfter(0, limit, reset)).toBe(0);
  });

  it('matches the app limit, logs accepted units and clears the streak on reset', () => {
    let state = getCleanState('Water fixture');
    state.profile.targets.water = 5;
    state.profile.targets.waterMlPerGlass = 320;
    const limit = waterLimit(5, 'app');
    for (let i = 0; i < 13; i++) {
      const expected = waterAfter(state.today.water, limit, pour);
      state = reducer(state, pour);
      expect(state.today.water).toBe(expected);
    }
    expect(state.today.waterHistory).toHaveLength(11);
    expect(state.today.waterHistory[0].ml).toBe(320);
    expect(state.today.waterStreak).toBe(1);
    const cleared = reducer(state, reset);
    expect(cleared.today.water).toBe(0);
    expect(cleared.today.waterStreak).toBe(0);
    expect(calculateLifeXp(cleared).wellnessXp).toBe(0);
  });

  it('keeps one credit per glass across midnight after undo', () => {
    let state = getCleanState('Water fixture');
    state.profile.targets.waterMlPerGlass = 375;
    for (let i = 0; i < 9; i++) state = reducer(state, pour);
    state = reducer(state, { type: 'UNDO_WATER' });
    expect(calculateLifeXp(state).wellnessXp).toBe(40);
    const next = runDailyRollover(state, shiftDateKey(state.today.dateKey, 1)).state;
    expect(calculateLifeXp(next).wellnessXp).toBe(40);
  });
});
