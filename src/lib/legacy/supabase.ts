import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseAdmin as admin } from '@/lib/supabase/admin';
import { supabaseServer as server } from '@/lib/supabase/server';
import type { Database } from './database.types';

/**
 * OLD DATABASE. The pages that import from `lib/legacy` were written for tables that no longer exist. They are kept as
 * a source of parts and closed off in src/proxy.ts. When a page is rebuilt in its phase, move it to `lib/supabase`.
 */
export const supabaseServer = async () => (await server()) as unknown as SupabaseClient<Database>;
export const supabaseAdmin = () => admin() as unknown as SupabaseClient<Database>;
