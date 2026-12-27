import { trackInitiateCheckout, trackPurchase } from './metaPixel';
import { BUSINESS_CONFIG } from '../config/business';

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, cb: (res: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

let scriptPromise: Promise<boolean> | null = null;

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export interface CheckoutResult {
  ok: boolean;
  email?: string;
  orderId?: string;
  error?: string;
}

export async function startRazorpayCheckout(emailInput: string): Promise<CheckoutResult> {
  const email = emailInput.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  trackInitiateCheckout(BUSINESS_CONFIG.priceInr, 'INR');

  const loaded = await loadRazorpayScript();
  if (!loaded || !window.Razorpay) {
    return { ok: false, error: 'Could not load Razorpay Checkout. Check your connection.' };
  }

  const orderRes = await fetch('/api/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });

  const orderData = (await orderRes.json()) as {
    orderId?: string;
    amount?: number;
    currency?: string;
    keyId?: string;
    error?: string;
  };

  if (!orderRes.ok || !orderData.orderId || !orderData.keyId) {
    return { ok: false, error: orderData.error ?? 'Failed to initialize payment order.' };
  }

  const amountPaise = orderData.amount ?? BUSINESS_CONFIG.pricePaise;
  const currency = orderData.currency ?? 'INR';

  return new Promise<CheckoutResult>((resolve) => {
    const RzCtor = window.Razorpay!;
    const rz = new RzCtor({
      key: orderData.keyId,
      amount: amountPaise,
      currency,
      name: 'Not Another Planner — Life OS',
      description: 'Lifetime Access (Web + Android PWA + AI Co-Pilot)',
      order_id: orderData.orderId,
      prefill: { email },
      notes: { email, plan: 'lifetime' },
      theme: { color: '#3B82F6', backdrop_color: '#090C12' },
      config: {
        display: {
          blocks: {
            upi: { name: 'Pay via UPI / GPay / PhonePe', instruments: [{ method: 'upi' }] },
          },
          sequence: ['block.upi', 'block.card', 'block.netbanking'],
          preferences: { show_default_blocks: true },
        },
      },
      handler: async (response: RazorpaySuccessResponse) => {
        try {
          const verifyRes = await fetch('/api/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              email,
            }),
          });
          const verifyJson = (await verifyRes.json()) as { verified?: boolean; error?: string };
          if (!verifyRes.ok || !verifyJson.verified) {
            resolve({
              ok: false,
              error: verifyJson.error ?? 'Payment verification failed.',
            });
            return;
          }

          trackPurchase(
            Number((amountPaise / 100).toFixed(2)),
            response.razorpay_order_id,
            'INR'
          );
          resolve({ ok: true, email, orderId: response.razorpay_order_id });
        } catch {
          resolve({ ok: false, error: 'Network error verifying payment.' });
        }
      },
      modal: {
        ondismiss: () => {
          resolve({ ok: false, error: 'Checkout cancelled.' });
        },
      },
    });

    rz.on('payment.failed', (res) => {
      resolve({ ok: false, error: res.error?.description ?? 'Payment failed.' });
    });

    rz.open();
  });
}
