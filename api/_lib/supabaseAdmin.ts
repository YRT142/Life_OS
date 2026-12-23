import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

declare const process: {
  env: Record<string, string | undefined>;
};

export interface PaidLicenseRow {
  id: string;
  email: string;
  user_id: string | null;
  license_key: string | null;
  plan: string;
  status: 'active' | 'revoked' | 'refunded';
  payment_provider: string;
  payment_id: string | null;
  order_id: string | null;
  amount_paise: number | null;
  active_session_id: string | null;
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export async function getAuthenticatedUser(
  admin: SupabaseClient,
  authHeader: string | string[] | undefined
): Promise<User | null> {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw || !raw.toLowerCase().startsWith('bearer ')) return null;
  const token = raw.slice(7).trim();
  if (!token) return null;

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user;
}

export async function findActiveLicenseForUser(
  admin: SupabaseClient,
  user: User
): Promise<PaidLicenseRow | null> {
  const email = user.email?.toLowerCase().trim();

  const { data: byUser } = await admin
    .from('paid_licenses')
    .select('*')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .maybeSingle();

  if (byUser) return byUser as PaidLicenseRow;

  if (!email) return null;

  const { data: byEmail } = await admin
    .from('paid_licenses')
    .select('*')
    .eq('email', email)
    .eq('status', 'active')
    .maybeSingle();

  return (byEmail as PaidLicenseRow | null) ?? null;
}
