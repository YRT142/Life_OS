import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ThemeScope, resolveSky } from '../src/features/surface/ThemeScope';
import { shouldDismiss } from '../src/features/surface/Sheet';

describe('luminous surfaces', () => {
  it('changes automatic skies at local hour boundaries', () => {
    expect([0, 4, 5, 9, 10, 15, 16, 18, 19, 23].map(h => resolveSky('auto', h)))
      .toEqual(['night', 'night', 'sunrise', 'sunrise', 'daylight', 'daylight',
        'golden', 'golden', 'night', 'night']);
  });

  it('keeps every palette independent of sky selection', () => {
    for (const theme of ['plum', 'twilight', 'dawn', 'obsidian'] as const) {
      for (const skyMode of ['auto', 'sunrise', 'daylight', 'golden', 'night'] as const) {
        const html = renderToStaticMarkup(createElement(ThemeScope, { theme, skyMode }));
        expect(html).toContain(`data-palette="${theme}"`);
        expect(html).toContain(`data-sky="${resolveSky(skyMode, new Date().getHours())}"`);
      }
    }
  });

  it('accepts long or fast downward swipes only', () => {
    expect(shouldDismiss(149, 699, 500)).toBe(false);
    expect(shouldDismiss(150, 0, 500)).toBe(true);
    expect(shouldDismiss(10, 700, 500)).toBe(true);
    expect(shouldDismiss(-200, -800, 500)).toBe(false);
  });
});
