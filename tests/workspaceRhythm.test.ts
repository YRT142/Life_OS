import { expect, it } from 'vitest';
import { getCleanState } from '../src/lib/defaults';
import { normalizeToV2 } from '../src/lib/migration';
import { reducer } from '../src/store/LifeOSContext';
import { buildDailySnapshot, getWeekdayIndex, runDailyRollover, shiftDateKey } from '../src/utils/dailyRollover';
import { calculateLifeXp } from '../src/utils/xpSystem';

it('round-trips independent theme and sky changes through v2 and rollover', () => {
  const state = getCleanState('Fixture');
  const changed = reducer(state, { type: 'SET_ATMOSPHERE', theme: 'dawn', skyMode: 'golden' });
  const palette = reducer(changed, { type: 'SET_PROFILE_THEME', theme: 'plum' });
  expect(palette.today.skyMode).toBe('golden');
  const sky = reducer(palette, { type: 'SET_SKY_MODE', skyMode: 'night' });
  const next = runDailyRollover(sky, shiftDateKey(state.today.dateKey, 1)).state;
  const saved = normalizeToV2(JSON.parse(JSON.stringify(next)))!;
  expect(saved.profile.theme).toBe('plum');
  expect(saved.today.skyMode).toBe('night');
});

it('preserves explicit zero and quarter hours and keeps a prior week out of today', () => {
  const state = getCleanState('Fixture');
  const date = state.today.dateKey;
  const previous = shiftDateKey(date, -7);
  state.dailyLogs[previous] = { ...buildDailySnapshot(state, date), date: previous };
  const prior = reducer(state, { type: 'LOG_SLEEP', date: previous, hours: 6.25 });
  expect(prior.dailyLogs[previous].sleepHrs).toBe(6.25);
  expect(prior.today.dailySleepHrs).toBeNull();
  expect(buildDailySnapshot(prior, date).sleepHrs).toBeNull();
  const logged = reducer(prior, { type: 'LOG_SLEEP', date, hours: 7.75 });
  expect(logged.today.sleep.days[getWeekdayIndex(date)]).toBe(7.75);
  const zero = reducer(logged, { type: 'LOG_SLEEP', date, hours: 0 });
  const next = runDailyRollover(zero, shiftDateKey(date, 1)).state;
  expect(normalizeToV2(next)!.dailyLogs[date].sleepHrs).toBe(0);
  expect(next.today.dailySleepHrs).toBeNull();
});

it('credits an accepted garden check once and ignores stale submissions', () => {
  const state = getCleanState('Fixture');
  state.today.habits = [{ id: 'walk', name: 'Walk', streak: Array(7).fill(false), completedDates: [] }];
  const check = { type: 'CHECK_HABIT', id: 'walk', date: state.today.dateKey, done: true } as const;
  const checked = reducer(state, check);
  expect(reducer(checked, check)).toBe(checked);
  expect(calculateLifeXp(checked).habitsXp).toBe(15);
  expect(reducer(state, { ...check, date: shiftDateKey(check.date, -1) })).toBe(state);
  expect(calculateLifeXp(reducer(checked, { ...check, done: false })).habitsXp).toBe(0);
});
