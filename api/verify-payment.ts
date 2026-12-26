import { computeHmacSha256Hex, safeEqualHex } from './_lib/crypto.js';
import { findUserIdByEmail, getSupabaseAdmin } from './_lib/supabaseAdmin.js';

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
  if (!keySecret) {
    res.status(503).json({
      error: 'RAZORPAY_KEY_SECRET is not configured in Vercel Environment Variables.',
    });
    return;
  }

  let admin;
  try {
    admin = getSupabaseAdmin();
  } catch (err) {
    res.status(503).json({
      error: err instanceof Error ? err.message : 'Supabase Admin configuration incomplete.',
    });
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

  const rawPrice = Number(process.env.LIFEOS_PRICE_PAISE ?? '100');
  const amountPaise = Number.isFinite(rawPrice) ? Math.round(rawPrice) : 100;
  const normalizedEmail = email.trim().toLowerCase();
  const existingUserId = await findUserIdByEmail(admin, normalizedEmail);

  const licenseRecord: Record<string, unknown> = {
    email: normalizedEmail,
    plan: 'lifetime',
    status: 'active',
    payment_provider: 'razorpay',
    payment_id: paymentId,
    order_id: orderId,
    amount_paise: amountPaise,
  };
  if (existingUserId) {
    licenseRecord.user_id = existingUserId;
  }

  const { error } = await admin
    .from('paid_licenses')
    .upsert(licenseRecord, { onConflict: 'email' });

  if (error) {
    res.status(500).json({ error: `Failed to activate license: ${error.message}` });
    return;
  }

  res.status(200).json({
    verified: true,
    email: normalizedEmail,
    plan: 'lifetime',
    orderId,
    paymentId,
  });
}
