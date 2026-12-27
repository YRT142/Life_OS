import { Webhook } from 'standardwebhooks';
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

function readHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string {
  const val = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(val)) return (val[0] ?? '').trim();
  return typeof val === 'string' ? val.trim() : '';
}

interface DodoWebhookPayload {
  type?: string;
  data?: {
    payment_id?: string;
    checkout_session_id?: string | null;
    total_amount?: number;
    customer?: {
      email?: string;
    };
    metadata?: Record<string, string | undefined>;
  };
}

export default async function handler(req: AsyncIterableReq, res: VercelRes): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const webhookKey = process.env.DODO_PAYMENTS_WEBHOOK_KEY?.trim();
  if (!webhookKey) {
    res.status(503).json({
      error: 'DODO_PAYMENTS_WEBHOOK_KEY is not configured in Vercel Environment Variables.',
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

  const webhookId = readHeader(req.headers, 'webhook-id');
  const webhookTimestamp = readHeader(req.headers, 'webhook-timestamp');
  const webhookSignature = readHeader(req.headers, 'webhook-signature');

  if (!webhookId || !webhookTimestamp || !webhookSignature) {
    res.status(401).json({ error: 'Missing required webhook verification headers.' });
    return;
  }

  const rawBytes = await readRawBody(req);
  const rawText = new TextDecoder().decode(rawBytes);

  try {
    const wh = new Webhook(webhookKey);
    wh.verify(rawText, {
      'webhook-id': webhookId,
      'webhook-timestamp': webhookTimestamp,
      'webhook-signature': webhookSignature,
    });
  } catch {
    res.status(401).json({ error: 'Invalid Dodo webhook signature.' });
    return;
  }

  let event: DodoWebhookPayload;
  try {
    event = JSON.parse(rawText) as DodoWebhookPayload;
  } catch {
    res.status(400).json({ error: 'Invalid JSON payload.' });
    return;
  }

  const eventType = event.type ?? '';
  const data = event.data;

  if (eventType === 'payment.succeeded') {
    const metaProduct = data?.metadata?.product;
    if (typeof metaProduct === 'string' && metaProduct.trim() && metaProduct.trim() !== 'life_os') {
      res.status(200).json({ ignored: true });
      return;
    }

    const rawEmail = data?.metadata?.email || data?.customer?.email || '';
    const normalizedEmail = rawEmail.toLowerCase().trim();

    if (normalizedEmail) {
      const existingUserId = await findUserIdByEmail(admin, normalizedEmail);
      const licenseRecord: Record<string, unknown> = {
        email: normalizedEmail,
        plan: 'lifetime',
        status: 'active',
        payment_provider: 'dodo',
        payment_id: data?.payment_id ?? null,
        order_id: data?.checkout_session_id ?? data?.payment_id ?? null,
        amount_paise:
          typeof data?.total_amount === 'number' && Number.isFinite(data.total_amount)
            ? Math.round(data.total_amount)
            : null,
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
    }
  } else if (eventType === 'refund.succeeded') {
    const paymentId = data?.payment_id?.trim();
    if (paymentId) {
      const { error } = await admin
        .from('paid_licenses')
        .update({ status: 'refunded' })
        .eq('payment_id', paymentId);

      if (error) {
        res.status(500).json({ error: `Failed to revoke refunded license: ${error.message}` });
        return;
      }
    }
  }

  res.status(200).json({ received: true });
}
