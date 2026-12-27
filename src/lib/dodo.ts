import { trackInitiateCheckout } from './metaPixel';

export interface DodoCheckoutResult {
  ok: boolean;
  error?: string;
}

export async function startDodoCheckout(
  emailInput: string,
  numericUsdPrice: number
): Promise<DodoCheckoutResult> {
  const email = emailInput.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  trackInitiateCheckout(numericUsdPrice, 'USD');

  try {
    const res = await fetch('/api/create-dodo-checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });

    const data = (await res.json()) as {
      checkout_url?: string;
      session_id?: string;
      error?: string;
    };

    if (!res.ok || !data.checkout_url) {
      return {
        ok: false,
        error: data.error ?? 'Failed to initialize Global Checkout session.',
      };
    }

    try {
      sessionStorage.setItem('lifeos_dodo_last_email', email);
      if (data.session_id) {
        sessionStorage.setItem('lifeos_dodo_session_id', data.session_id);
      }
    } catch {
      // ignore sessionStorage restriction
    }

    window.location.href = data.checkout_url;
    return { ok: true };
  } catch {
    return { ok: false, error: 'Network error starting Global Checkout. Please try again.' };
  }
}
