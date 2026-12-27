type FbqFn = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: (...args: unknown[]) => number;
  loaded?: boolean;
  version?: string;
};

declare global {
  interface Window {
    fbq?: FbqFn;
    _fbq?: FbqFn;
  }
}

const PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID?.trim() ?? '';
let initialized = false;

export function initMetaPixel(): boolean {
  if (!PIXEL_ID || typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  if (initialized) return true;

  if (!window.fbq) {
    const n: FbqFn = function (...args: unknown[]) {
      if (n.callMethod) {
        n.callMethod(...args);
      } else {
        n.queue?.push(args);
      }
    };
    if (!window._fbq) window._fbq = n;
    n.push = n as unknown as (...args: unknown[]) => number;
    n.loaded = true;
    n.version = '2.0';
    n.queue = [];
    window.fbq = n;

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    const first = document.getElementsByTagName('script')[0];
    first?.parentNode?.insertBefore(script, first);
  }

  window.fbq('init', PIXEL_ID);
  initialized = true;
  return true;
}

export function trackPageView(): void {
  if (!initMetaPixel()) return;
  window.fbq?.('track', 'PageView');
}

export function trackViewContent(value = 199, currency: 'INR' | 'USD' = 'INR'): void {
  if (!initMetaPixel()) return;
  window.fbq?.('track', 'ViewContent', {
    value,
    currency,
    content_name: 'Personal Lifetime License',
  });
}

export function trackInitiateCheckout(value = 199, currency: 'INR' | 'USD' = 'INR'): void {
  if (!initMetaPixel()) return;
  window.fbq?.('track', 'InitiateCheckout', {
    value,
    currency,
  });
}

const DODO_PURCHASE_DEDUP_KEY = 'lifeos_dodo_purchase_fired';

export function trackPurchase(
  value: number,
  eventId: string,
  currency: 'INR' | 'USD' = 'INR'
): void {
  if (!initMetaPixel()) return;
  window.fbq?.(
    'track',
    'Purchase',
    {
      value,
      currency,
    },
    { eventID: eventId }
  );
}

export function trackDodoPurchaseOnce(
  valueUsd: number,
  dedupSeed?: string | null
): void {
  const seed = (dedupSeed ?? '').trim() || 'dodo_global';
  try {
    if (sessionStorage.getItem(DODO_PURCHASE_DEDUP_KEY) === seed) {
      return;
    }
    sessionStorage.setItem(DODO_PURCHASE_DEDUP_KEY, seed);
  } catch {
    // sessionStorage unavailable; still avoid errors
  }
  trackPurchase(valueUsd, `dodo_${seed}`, 'USD');
}
