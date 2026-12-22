import 'server-only';
import { programNames } from '@/features/program-list/queries';
import { colleagues } from '@/lib/org/colleagues';
import { supabaseServer } from '@/lib/supabase/server';
import type { BatchNames } from './components/BatchViews';

export async function batchNames(orgId: string): Promise<BatchNames> {
  const supabase = await supabaseServer();
  const [branches, programs, people] = await Promise.all([
    supabase.from('branches').select('id, name, active').eq('organization_id', orgId).order('name'), programNames(orgId), colleagues(orgId),
  ]);
  if (branches.error) throw branches.error;
  return { branches: branches.data, programs, people };
}
