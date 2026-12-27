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

export default async function handler(req: VercelReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawCountry = req.headers['x-vercel-ip-country'];
  const countryVal = Array.isArray(rawCountry) ? rawCountry[0] : rawCountry;
  const country = typeof countryVal === 'string' ? countryVal.trim().toUpperCase() : '';
  if (country && country !== 'IN') {
    res.status(403).json({
      error: 'INR checkout is only available in India. Please refresh for global checkout.',
    });
    return;
  }

  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !keySecret) {
    res.status(503).json({
      error: 'Razorpay is not configured on the server. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
    });
    return;
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as
    | { email?: unknown }
    | undefined;

  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const rawPrice = Number(process.env.LIFEOS_PRICE_PAISE ?? '100');
  const amount = Number.isFinite(rawPrice) && rawPrice >= 100 ? Math.round(rawPrice) : 100;
  const currency = process.env.LIFEOS_CURRENCY?.trim() || 'INR';

  try {
    const auth = btoa(`${keyId}:${keySecret}`);
    const rzRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        amount,
        currency,
        receipt: `lifeos_${Date.now()}`,
        notes: {
          email,
          plan: 'lifetime',
          product: 'Not Another Planner — Life OS 2.0',
        },
      }),
    });

    const rzData = (await rzRes.json()) as {
      id?: string;
      amount?: number;
      currency?: string;
      error?: { description?: string };
    };

    if (!rzRes.ok || !rzData.id) {
      res.status(rzRes.status >= 500 ? 502 : rzRes.status).json({
        error: rzData.error?.description ?? 'Failed to create Razorpay order.',
      });
      return;
    }

    res.status(200).json({
      orderId: rzData.id,
      amount: rzData.amount ?? amount,
      currency: rzData.currency ?? currency,
      keyId,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Unexpected error creating order.',
    });
  }
}
