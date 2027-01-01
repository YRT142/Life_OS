import { describe, expect, it } from 'vitest';
import { arcHours, clampSleep, formatSleep } from '../src/features/health/measurements';

describe('sleep dial', () => {
  it.each([[-1, 0], [0, 0], [6.48, 6.5], [7.74, 7.75], [11, 11], [12, 12], [14, 12], [NaN, 0]])(
    'snaps %s hours to %s', (hours, expected) => expect(clampSleep(hours)).toBe(expected));

  it('distinguishes unlogged, zero, fractional and legacy durations', () => {
    expect(formatSleep(null)).toBe('Unlogged');
    expect(formatSleep(0)).toBe('0h 00m');
    expect(formatSleep(7.5)).toBe('7h 30m');
    expect(formatSleep(11.25)).toBe('11h 15m');
    expect(formatSleep(14)).toBe('14h 00m');
  });

  it('maps the semicircle and clamps drags below the baseline', () => {
    expect(arcHours(-50, 10)).toBe(0);
    expect(arcHours(-50, -50)).toBe(3);
    expect(arcHours(0, -50)).toBe(6);
    expect(arcHours(50, -50)).toBe(9);
    expect(arcHours(50, 10)).toBe(12);
  });
});
