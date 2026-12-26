import { getAuthenticatedUser, getSupabaseAdmin } from './_lib/supabaseAdmin.js';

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

  let admin;
  try {
    admin = getSupabaseAdmin();
  } catch (err) {
    res.status(503).json({
      error: err instanceof Error ? err.message : 'Supabase Admin is not configured on the server.',
    });
    return;
  }

  const user = await getAuthenticatedUser(admin, req.headers.authorization);
  if (!user || !user.email) {
    res.status(401).json({ error: 'Authentication required to redeem a license key.' });
    return;
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as
    | { licenseKey?: unknown }
    | undefined;
  const licenseKey =
    typeof body?.licenseKey === 'string' ? body.licenseKey.trim().toUpperCase() : '';

  if (!licenseKey || !/^LIFEOS-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(licenseKey)) {
    res.status(400).json({ error: 'Invalid license key format (expected LIFEOS-XXXX-XXXX).' });
    return;
  }

  const { data: existing, error: fetchErr } = await admin
    .from('paid_licenses')
    .select('id, user_id, email, status')
    .eq('license_key', licenseKey)
    .maybeSingle();

  if (fetchErr || !existing) {
    res.status(404).json({ error: 'License key not found.' });
    return;
  }

  if (existing.status !== 'active') {
    res.status(403).json({ error: `License key is ${existing.status}.` });
    return;
  }

  if (existing.user_id && existing.user_id !== user.id) {
    res.status(409).json({ error: 'This license key has already been claimed by another account.' });
    return;
  }

  // Atomically bind user_id & email where user_id is still null (or already this user)
  const updateQuery = admin
    .from('paid_licenses')
    .update({
      user_id: user.id,
      email: user.email.toLowerCase(),
    })
    .eq('id', existing.id);

  const { data: updated, error: updateErr } = await (existing.user_id
    ? updateQuery.eq('user_id', existing.user_id)
    : updateQuery.is('user_id', null)
  )
    .select('id, plan, status')
    .maybeSingle();

  if (updateErr || !updated) {
    res.status(409).json({ error: 'Could not claim license key — it may have just been claimed.' });
    return;
  }

  res.status(200).json({ redeemed: true, plan: updated.plan, status: updated.status });
}
