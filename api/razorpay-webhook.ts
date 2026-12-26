import { computeHmacSha256Hex, safeEqualHex } from './_lib/crypto.js';
import { findUserIdByEmail, getSupabaseAdmin } from './_lib/supabaseAdmin.js';

declare const process: {
  env: Record<string, string | undefined>;
};

export const config = {
  api: {
    bodyParser: false,
  },
};

interface AsyncIterableReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
  [Symbol.asyncIterator](): AsyncIterator<Uint8Array | string>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
}

async function readRawBody(req: AsyncIterableReq): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  const enc = new TextEncoder();
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? enc.encode(chunk) : chunk);
  }
  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const merged = new Uint8Array(totalLen);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }
  return merged;
}

export default async function handler(req: AsyncIterableReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!webhookSecret) {
    res.status(503).json({
      error: 'RAZORPAY_WEBHOOK_SECRET is not configured in Vercel Environment Variables.',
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

  const sigHeader = req.headers['x-razorpay-signature'];
  const signature = Array.isArray(sigHeader) ? sigHeader[0] : sigHeader;
  if (!signature) {
    res.status(400).json({ error: 'Missing x-razorpay-signature header.' });
    return;
  }

  const rawBytes = await readRawBody(req);
  const expected = await computeHmacSha256Hex(webhookSecret, rawBytes);
  if (!safeEqualHex(expected, signature)) {
    res.status(400).json({ error: 'Invalid webhook signature.' });
    return;
  }

  const rawText = new TextDecoder().decode(rawBytes);
  const event = JSON.parse(rawText) as {
    event?: string;
    payload?: {
      payment?: {
        entity?: {
          id?: string;
          order_id?: string;
          amount?: number;
          email?: string;
          notes?: { email?: string };
        };
      };
      order?: {
        entity?: {
          id?: string;
          amount?: number;
          notes?: { email?: string };
        };
      };
      payment_link?: {
        entity?: {
          id?: string;
          amount?: number;
          customer?: { email?: string };
          notes?: { email?: string };
        };
      };
      refund?: {
        entity?: {
          payment_id?: string;
        };
      };
    };
  };

  const eventName = event.event ?? '';
  const payment = event.payload?.payment?.entity;
  const order = event.payload?.order?.entity;
  const link = event.payload?.payment_link?.entity;
  const refund = event.payload?.refund?.entity;

  if (
    eventName === 'order.paid' ||
    eventName === 'payment.captured' ||
    eventName === 'payment_link.paid'
  ) {
    const email = (
      payment?.notes?.email ||
      payment?.email ||
      order?.notes?.email ||
      link?.customer?.email ||
      link?.notes?.email ||
      ''
    )
      .trim()
      .toLowerCase();

    if (email) {
      const normalizedEmail = email.trim().toLowerCase();
      const existingUserId = await findUserIdByEmail(admin, normalizedEmail);
      const licenseRecord: Record<string, unknown> = {
        email: normalizedEmail,
        plan: 'lifetime',
        status: 'active',
        payment_provider: 'razorpay',
        payment_id: payment?.id ?? null,
        order_id: payment?.order_id ?? order?.id ?? link?.id ?? null,
        amount_paise: payment?.amount ?? order?.amount ?? link?.amount ?? null,
      };
      if (existingUserId) {
        licenseRecord.user_id = existingUserId;
      }

      await admin.from('paid_licenses').upsert(licenseRecord, { onConflict: 'email' });
    }
  } else if (eventName === 'refund.processed') {
    const paymentId = refund?.payment_id ?? payment?.id;
    if (paymentId) {
      await admin
        .from('paid_licenses')
        .update({ status: 'refunded' })
        .eq('payment_id', paymentId);
    }
  }

  res.status(200).json({ received: true, event: eventName });
}
