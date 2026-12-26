import {
  findActiveLicenseForUser,
  getAuthenticatedUser,
  getSupabaseAdmin,
} from './_lib/supabaseAdmin.js';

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

function parseSessionList(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter((x): x is string => typeof x === 'string' && x.length > 0);
    }
  } catch {
    // Fallback for plain string
  }
  return raw.trim() ? [raw.trim()] : [];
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
      error: err instanceof Error ? err.message : 'Supabase Admin not configured.',
    });
    return;
  }

  const user = await getAuthenticatedUser(admin, req.headers.authorization);
  if (!user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const license = await findActiveLicenseForUser(admin, user);
  if (!license) {
    res.status(403).json({ valid: false, reason: 'unlicensed' });
    return;
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body) : req.body) as
    | { sessionId?: unknown; action?: unknown }
    | undefined;
  const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';
  const action = body?.action === 'check' ? 'check' : 'register';

  if (!sessionId) {
    res.status(400).json({ error: 'sessionId is required' });
    return;
  }

  const maxDevicesRaw = Number(process.env.MAX_CONCURRENT_DEVICES ?? '2');
  const maxDevices =
    Number.isFinite(maxDevicesRaw) && maxDevicesRaw >= 1 ? Math.round(maxDevicesRaw) : 2;

  const existing = parseSessionList(license.active_session_id);

  if (action === 'check') {
    const valid = existing.length === 0 || existing.includes(sessionId);
    res.status(200).json({ valid, maxDevices });
    return;
  }

  const updatedList = [...existing.filter((id) => id !== sessionId), sessionId].slice(-maxDevices);

  await admin
    .from('paid_licenses')
    .update({
      active_session_id: JSON.stringify(updatedList),
      user_id: license.user_id ?? user.id,
    })
    .eq('id', license.id);

  res.status(200).json({ valid: true, maxDevices });
}
