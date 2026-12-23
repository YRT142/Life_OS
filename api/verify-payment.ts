import { computeHmacSha256Hex, safeEqualHex } from './_lib/crypto';
import { getSupabaseAdmin } from './_lib/supabaseAdmin';

declare const process: {
  env: Record<string, string | undefined>;
};

interface VercelReq {
  method?: string;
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

  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const admin = getSupabaseAdmin();
  if (!keySecret || !admin) {
    res.status(503).json({ error: 'Payment verification server configuration incomplete.' });
    return;
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as
    | {
        razorpay_order_id?: unknown;
        razorpay_payment_id?: unknown;
        razorpay_signature?: unknown;
        email?: unknown;
      }
    | undefined;

  const orderId = typeof body?.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
  const paymentId =
    typeof body?.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
  const signature =
    typeof body?.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';

  if (!orderId || !paymentId || !signature || !email) {
    res.status(400).json({ error: 'Missing required payment verification fields.' });
    return;
  }

  const expectedHex = await computeHmacSha256Hex(keySecret, `${orderId}|${paymentId}`);
  if (!safeEqualHex(expectedHex, signature)) {
    res.status(400).json({ error: 'Invalid payment signature.' });
    return;
  }

  const rawPrice = Number(process.env.LIFEOS_PRICE_PAISE ?? '49900');
  const amountPaise = Number.isFinite(rawPrice) ? Math.round(rawPrice) : 49900;

  const { error } = await admin.from('paid_licenses').upsert(
    {
      email,
      plan: 'lifetime',
      status: 'active',
      payment_provider: 'razorpay',
      payment_id: paymentId,
      order_id: orderId,
      amount_paise: amountPaise,
    },
    { onConflict: 'email' }
  );

  if (error) {
    res.status(500).json({ error: `Failed to activate license: ${error.message}` });
    return;
  }

  res.status(200).json({
    verified: true,
    email,
    plan: 'lifetime',
    orderId,
    paymentId,
  });
}
