import { expect, type Page } from '@playwright/test';
import { session } from './state';

export async function visit(page: Page, mode: 'paid' | 'expired' | 'public' = 'paid') {
  const errors: string[] = [];
  const unexpected: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(data => {
    if (data) localStorage.setItem('sb-fixture-auth-token', JSON.stringify(data));
    const calls: string[] = [];
    Object.assign(window, { calls, fbq: (kind: string, event: string) => {
      if (kind === 'track') calls.push(event);
    } });
  }, mode === 'public' ? null : session());

  let row: Record<string, unknown> | null = null;
  await page.route('**/*', async route => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;
    if (url.hostname === '127.0.0.1') {
      if (!path.startsWith('/api/')) return route.continue();
      if (path === '/api/geo') return route.fulfill({ json: { region: 'IN' } });
      if (path === '/api/register-session' && mode === 'paid') {
        expect(req.headers().authorization).toBe('Bearer synthetic');
        expect(req.postDataJSON().sessionId).toBeTruthy();
        return route.fulfill({ json: { valid: true } });
      }
    }
    if (url.hostname === 'fixture.supabase.co' && mode !== 'public') {
      if (path.endsWith('/paid_licenses')) {
        expect(url.searchParams.get('status')).toBe('eq.active');
        return route.fulfill({ json: mode === 'paid' ? [{ id: 'test', status: 'active', plan: 'lifetime' }] : [] });
      }
      if (path.endsWith('/user_life_os_state') && mode === 'paid') {
        if (req.method() !== 'GET') {
          row = { ...req.postDataJSON(), updated_at: new Date().toISOString() };
        }
        return route.fulfill({ json: row ? [row] : [] });
      }
    }
    if (url.hostname.startsWith('fonts.')) return route.fulfill({ body: '', contentType: 'text/css' });
    unexpected.push(url.hostname + path);
    return route.abort();
  });
  await page.goto('/');
  return () => {
    expect(errors).toEqual([]);
    expect(unexpected).toEqual([]);
    return page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  };
}
