import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { applyCheck, bloomStage, gardenStats, growth, type Plant } from '../src/features/rhythm/garden';
import { HabitGarden } from '../src/features/rhythm/HabitGarden';

const today = '2027-01-04';
const seed: Plant = { id: 'walk', name: 'Walk', completedDates: [] };
const check = { id: seed.id, date: today, done: true };

describe('habit garden', () => {
  it('blooms on completion, buds the next day and reverses on undo', () => {
    expect(bloomStage(seed, today)).toBe('sprout');
    const plants = applyCheck([seed], check);
    expect(bloomStage(plants[0], today)).toBe('flower');
    expect(bloomStage(plants[0], '2027-01-05')).toBe('bud');
    const undone = applyCheck(plants, { ...check, done: false });
    expect(bloomStage(undone[0], today)).toBe('sprout');
    expect(gardenStats(undone, today).xp).toBe(0);
    expect(seed.completedDates).toEqual([]);
  });

  it('awards 15 per unique due habit and local day, including after replay', () => {
    const plants = applyCheck(applyCheck([seed], check), check);
    const duplicate = { ...seed, completedDates: [today, today, '2027-01-03', '2027-01-05', '2026-02-30'] };
    const stats = gardenStats([...plants, duplicate, { ...plants[0], id: 'stretch' }], today);
    expect(stats).toMatchObject({ xp: 45, completed: 2, scheduled: 2 });
    expect(stats.days.get(today)?.size).toBe(2);
  });

  it('skips rest days without removing historical data', () => {
    const weekend = { ...seed, frequency: 'weekends' as const, completedDates: ['2027-01-03', today] };
    expect(gardenStats([weekend], today)).toMatchObject({ xp: 15, completed: 0, scheduled: 0 });
    expect(bloomStage(weekend, today)).toBe('bud');
    expect(applyCheck([weekend], { ...check, done: false })[0]).toBe(weekend);
  });

  it('uses the progressive level curve and tree thresholds', () => {
    expect(growth(99)).toMatchObject({ level: 1, progress: 99, stage: 'seed' });
    expect(growth(100)).toMatchObject({ level: 2, progress: 0, target: 150 });
    expect(growth(250).stage).toBe('sapling');
    expect(growth(700).stage).toBe('canopy');
    expect(growth(1750).stage).toBe('luminous');
    expect(growth(999999).level).toBe(99);
  });

  it.each([0, 1, 10, 11])('renders %i app habits without emitting events', count => {
    const callback = vi.fn();
    const html = renderToStaticMarkup(createElement(HabitGarden, {
      mode: 'app', today, atmosphere: { theme: 'dawn', skyMode: 'night' },
      plants: Array.from({ length: count }, (_, i) => ({ ...seed, id: String(i) })),
      onCheck: callback, onAtmosphereChange: callback,
    }));
    expect(html.match(/class="plant-tile"/g)?.length ?? 0).toBe(Math.min(10, count));
    expect(html.includes('Show all 11')).toBe(count === 11);
    expect(callback).not.toHaveBeenCalled();
  });

  it.each([3, 4, 5] as const)('starts %i preview slots with zero XP', slots => {
    const html = renderToStaticMarkup(createElement(HabitGarden, { mode: 'preview', slots }));
    expect(html.match(/class="plant-tile"/g)).toHaveLength(slots);
    expect(html).toContain('0 XP');
    expect(html).not.toContain('plant-xp');
  });
});
