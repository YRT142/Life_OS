export const owner = '00000000-0000-4000-8000-000000000001';

export function session() {
  return {
    access_token: 'synthetic', refresh_token: 'synthetic', token_type: 'bearer',
    expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: owner, email: 'fixture@example.invalid', user_metadata: { full_name: 'Test Pilot' } },
  };
}
