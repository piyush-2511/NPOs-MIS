import 'server-only';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { hashInviteToken, isInviteExpired } from './invites';

export type Invitation = { organizationName: string; email: string; state: 'open' | 'accepted' | 'cancelled' | 'expired' | 'unavailable' };

/** The `auth.errors` text for an invitation that cannot be used. */
export function inviteProblem(inv: Invitation | null): string {
  if (inv?.state === 'unavailable') return 'serviceUnavailable';
  return inv?.state === 'expired' ? 'inviteExpired' : inv?.state === 'accepted' ? 'inviteUsed' : 'inviteInvalid';
}

/**
 * Looks up an invitation by the secret in its link. Uses the server key because the visitor has not joined yet;
 * holding the 32-byte secret is the proof that they were sent it.
 */
export async function findInvitation(token: string): Promise<Invitation | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const { data, error } = await supabaseAdmin()
    .from('invitations')
    .select('email, expires_at, accepted_at, cancelled_at, organization:organizations!inner(name, status)')
    .eq('token_hash', await hashInviteToken(token))
    .maybeSingle();
  if (error) {
    // A lost connection must not tell someone that their good link is wrong.
    console.error('[auth] invitation lookup failed', error.code, error.message);
    return { organizationName: '', email: '', state: 'unavailable' };
  }
  if (!data || data.organization.status !== 'active') return null;
  const state = data.accepted_at ? 'accepted' : data.cancelled_at ? 'cancelled' : isInviteExpired(data.expires_at) ? 'expired' : 'open';
  return { organizationName: data.organization.name, email: String(data.email), state };
}
