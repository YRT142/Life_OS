import DodoPayments from 'dodopayments';

declare const process: {
  env: Record<string, string | undefined>;
};

interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
}

function resolveOrigin(headers: Record<string, string | string[] | undefined>): string {
  const rawOrigin = Array.isArray(headers.origin) ? headers.origin[0] : headers.origin;
  if (typeof rawOrigin === 'string' && /^https?:\/\//i.test(rawOrigin.trim())) {
    return rawOrigin.trim().replace(/\/+$/, '');
  }

  const rawHost = Array.isArray(headers.host) ? headers.host[0] : headers.host;
  if (typeof rawHost === 'string' && rawHost.trim()) {
    const host = rawHost.trim().replace(/\/+$/, '');
    const proto = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host) ? 'http' : 'https';
    return `${proto}://${host}`;
  }

  return 'https://lifeos-rosy-iota-59.vercel.app';
}

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim();
  const productId = process.env.DODO_PAYMENTS_PRODUCT_ID?.trim();
  if (!apiKey || !productId) {
    res.status(503).json({
      error:
        'Dodo Payments is not configured on the server. Add DODO_PAYMENTS_API_KEY and DODO_PAYMENTS_PRODUCT_ID.',
    });
    return;
  }

  let body: { email?: unknown } | undefined;
  try {
    body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as
      | { email?: unknown }
      | undefined;
  } catch {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }

  const email = typeof body?.email === 'string' ? body.email : '';
  const normalizedEmail = email.toLowerCase().trim();
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const origin = resolveOrigin(req.headers);

  try {
    const client = new DodoPayments({
      bearerToken: apiKey,
      environment:
        process.env.DODO_PAYMENTS_ENVIRONMENT?.trim() === 'live_mode'
          ? 'live_mode'
          : 'test_mode',
    });

    const session = await client.checkoutSessions.create({
      product_cart: [{ product_id: productId, quantity: 1 }],
      customer: { email: normalizedEmail },
      metadata: { email: normalizedEmail, product: 'life_os' },
      return_url: `${origin}/?payment=dodo_success&email=${encodeURIComponent(normalizedEmail)}`,
    });

    if (!session.checkout_url) {
      res.status(502).json({ error: 'Dodo Payments did not return a checkout URL.' });
      return;
    }

    res.status(200).json({
      checkout_url: session.checkout_url,
      session_id: session.session_id,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Failed to create Dodo Checkout session.',
    });
  }
}
