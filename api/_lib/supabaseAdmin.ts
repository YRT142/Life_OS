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

export function getSupabaseAdmin(): SupabaseClient {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL)?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!url && !serviceRoleKey) {
    throw new Error(
      'Supabase Admin configuration error: missing SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY environment variables.'
    );
  }
  if (!url) {
    throw new Error(
      'Supabase Admin configuration error: missing SUPABASE_URL (or VITE_SUPABASE_URL) environment variable.'
    );
  }
  if (!serviceRoleKey) {
    throw new Error(
      'Supabase Admin configuration error: missing SUPABASE_SERVICE_ROLE_KEY environment variable.'
    );
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Looks up an existing auth.users row id by normalized email so payments can
 * immediately link `paid_licenses.user_id` if the customer already signed up.
 */
export async function findUserIdByEmail(
  admin: SupabaseClient,
  email: string
): Promise<string | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;

  try {
    for (let page = 1; page <= 10; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({
        page,
        perPage: 200,
      });
      if (error || !data?.users?.length) break;

      const match = data.users.find(
        (u) => (u.email ?? '').trim().toLowerCase() === normalized
      );
      if (match?.id) return match.id;
      if (data.users.length < 200) break;
    }
  } catch {
    // Non-fatal: email matching on sign-in still unlocks the license
  }
  return null;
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
