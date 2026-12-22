import 'server-only';
import { supabaseServer } from '@/lib/supabase/server';

export async function marketingNumbers(orgId: string) {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.rpc('marketing_numbers', { p_org: orgId });
  if (error) throw error;
  return (key: 'waiting' | 'approved' | 'month' | 'notUsable' | 'posts' | 'stories') => Number(data.find((x) => x.key === key)?.n ?? 0);
}
