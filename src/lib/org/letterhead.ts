import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';
import type { Membership } from './active-org';

/** Name, address and contact for the top of printed papers. */
export async function letterhead(me: Membership): Promise<{ orgName: string; lines: string[] }> {
  const supabase = await supabaseServer();
  const { data: d, error } = await supabase
    .from('organization_details').select('address_1, address_2, address_3, city, district, state, pin_code, phone, email').eq('organization_id', me.organization.id).single();
  if (error) throw error;
  const join = (...parts: (string | null)[]) => [...new Set(parts.filter(Boolean))].join(', ');
  return { orgName: me.organization.name, lines: [join(d.address_1, d.address_2, d.address_3, d.city, d.district, d.state, d.pin_code), join(d.phone, d.email)].filter(Boolean) };
}
