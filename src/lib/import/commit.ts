import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/lib/legacy/database.types';
import type { ValidRow } from './validate';
import { cleanPhone, dobFromAge, normalizeName } from '@/lib/program/dedupe';
import { normalizePlaceName } from '@/lib/places/normalize';

type Db = SupabaseClient<Database>;
export const UNDO_HOURS = 24;
export const INLINE_COMMIT_LIMIT = 2000;

export type ImportContext = { orgId: string; jobId: string; context: Record<string, string> };
/** Shape of import_jobs.rows: raw parsed rows until validation, validated rows until commit, then context only. */
export type ImportPayload = { raw?: Record<string, string>[]; valid?: ValidRow[]; context: Record<string, string> };
export type CommitResult = { inserted: number; skipped: number };

/**
 * Per-entity importers. Imports only ADD records: rows whose unique key already exists are skipped (idempotent,
 * so re-running a file is safe), and every inserted row carries import_batch_id = job id for undo within 24 hours.
 */
type Importer = {
  commit(db: Db, rows: ValidRow[], ctx: ImportContext): Promise<CommitResult>;
  undo(db: Db, ctx: ImportContext): Promise<number>;
};

const IMPORTERS: Record<string, Importer> = {
  lookup_values: {
    async commit(db, rows, ctx) {
      const list = ctx.context.list_key;
      if (!list) throw new Error('list_key missing');
      const { data: existing } = await db
        .from('lookup_values')
        .select('value_key')
        .eq('organization_id', ctx.orgId)
        .eq('list_key', list);
      const have = new Set((existing ?? []).map((r) => r.value_key));
      const fresh = rows.filter((r) => !have.has(String(r.values.value_key)));
      for (let i = 0; i < fresh.length; i += 500) {
        const chunk = fresh.slice(i, i + 500).map((r) => ({
          organization_id: ctx.orgId,
          list_key: list,
          value_key: String(r.values.value_key),
          label_en: String(r.values.label_en),
          label_hi: (r.values.label_hi as string | undefined) ?? null,
          sort_order: (r.values.sort_order as number | undefined) ?? 0,
          active: (r.values.active as boolean | undefined) ?? true,
          import_batch_id: ctx.jobId,
        }));
        const { error } = await db.from('lookup_values').insert(chunk);
        if (error) throw error;
      }
      return { inserted: fresh.length, skipped: rows.length - fresh.length };
    },
    async undo(db, ctx) {
      const { data, error } = await db
        .from('lookup_values')
        .delete()
        .eq('organization_id', ctx.orgId)
        .eq('import_batch_id', ctx.jobId)
        .select('id');
      if (error) throw error;
      return data?.length ?? 0;
    },
  },
  beneficiaries: {
    /**
     * Each row needs a program code (in the importer's scope) and a village: by LGD code, or by name with block and
     * district to tell same-named villages apart. Rows matching an existing person (same name and birth date, or same
     * name and mobile) are skipped, as are rows whose program or village cannot be found. Consent is recorded later.
     */
    async commit(db, rows, ctx) {
      const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
      const { data: programs } = await db.from('programs').select('id, code').eq('organization_id', ctx.orgId).is('deleted_at', null);
      const programByCode = new Map((programs ?? []).map((p) => [p.code.toUpperCase(), p.id]));
      const codes = [...new Set(rows.map((r) => Number(r.values.village_lgd_code)).filter((n) => Number.isFinite(n) && n > 0))];
      const placeByCode = new Map<number, string>();
      for (let i = 0; i < codes.length; i += 500) {
        const { data } = await db.from('places').select('id, lgd_code').eq('level', 'village').in('lgd_code', codes.slice(i, i + 500));
        for (const p of data ?? []) placeByCode.set(Number(p.lgd_code), p.id);
      }
      const placeByName = new Map<string, string | null>();
      const findPlace = async (village: string, block?: string, district?: string): Promise<string | null> => {
        const key = [village, block, district].map((x) => normalizePlaceName(x ?? '')).join('|');
        if (placeByName.has(key)) return placeByName.get(key)!;
        const { data } = await db.rpc('match_places', { p_org: ctx.orgId, p_q: village, p_parent: null, p_level: 'village', p_limit: 20 });
        const want = [block, district].filter(Boolean).map((x) => normalizePlaceName(x!));
        const hit = (data ?? [])
          .filter((p) => p.score >= 0.6 && want.every((w) => normalizePlaceName(p.path).includes(w)))
          .sort((a, b) => b.score - a.score);
        // Ambiguous (several equally good villages and no block/district to choose): skip rather than guess.
        const id = hit.length === 1 || (hit.length > 1 && hit[0]!.score > hit[1]!.score) ? hit[0]!.id : null;
        placeByName.set(key, id);
        return id;
      };
      const { data: existing } = await db
        .from('beneficiaries')
        .select('name_norm, dob, phone')
        .eq('organization_id', ctx.orgId)
        .is('deleted_at', null)
        .limit(200000);
      const seen = new Set<string>();
      for (const e of existing ?? []) {
        if (e.dob) seen.add(`${e.name_norm}|${e.dob}`);
        if (e.phone) seen.add(`${e.name_norm}|${e.phone}`);
      }
      let inserted = 0;
      let skipped = 0;
      const batch: Record<string, unknown>[] = [];
      const flush = async () => {
        if (!batch.length) return;
        const { error } = await db.from('beneficiaries').insert(batch as never);
        if (error) throw error;
        inserted += batch.length;
        batch.length = 0;
      };
      for (const r of rows) {
        const v = r.values;
        const name = String(v.full_name ?? '').trim();
        const programId = programByCode.get(String(v.program_code ?? '').trim().toUpperCase());
        const placeId =
          (v.village_lgd_code ? placeByCode.get(Number(v.village_lgd_code)) : undefined) ??
          (v.village ? await findPlace(String(v.village), v.block as string | undefined, v.district as string | undefined) : null);
        const dob = (v.dob as string | undefined) ?? (typeof v.age === 'number' ? dobFromAge(v.age, today) : null);
        const phone = cleanPhone(v.phone as string | undefined);
        const norm = normalizeName(name);
        if (!name || !programId || !placeId || (dob && seen.has(`${norm}|${dob}`)) || (phone && seen.has(`${norm}|${phone}`))) {
          skipped++;
          continue;
        }
        if (dob) seen.add(`${norm}|${dob}`);
        if (phone) seen.add(`${norm}|${phone}`);
        const { data: code, error } = await db.rpc('next_number', { p_org: ctx.orgId, p_series: 'beneficiary', p_period: '', p_prefix: 'BEN-', p_pad: 6 });
        if (error || !code) throw error ?? new Error('next_number failed');
        const custom = Object.fromEntries(Object.entries(v).filter(([k]) => k.startsWith('cf_')));
        batch.push({
          organization_id: ctx.orgId,
          code,
          full_name: name,
          sex: v.sex,
          dob,
          dob_estimated: !v.dob && dob !== null,
          guardian_name: (v.guardian_name as string | undefined) ?? null,
          phone,
          place_id: placeId,
          address: (v.address as string | undefined) ?? null,
          primary_program_id: programId,
          registered_on: (v.registered_on as string | undefined) ?? today,
          custom_fields: custom as Json,
          import_batch_id: ctx.jobId,
        });
        if (batch.length >= 200) await flush();
      }
      await flush();
      return { inserted, skipped };
    },
    /** Undo hides the imported people (soft delete); IDs already issued are not reused. */
    async undo(db, ctx) {
      const { data, error } = await db
        .from('beneficiaries')
        .update({ deleted_at: new Date().toISOString() })
        .eq('organization_id', ctx.orgId)
        .eq('import_batch_id', ctx.jobId)
        .is('deleted_at', null)
        .select('id');
      if (error) throw error;
      return data?.length ?? 0;
    },
  },
};

export const canImport = (entity: string) => entity in IMPORTERS;

/** Commit a validated job. `db` is the user's client inline (RLS applies) or the service client inside the job. */
export async function commitJob(db: Db, jobId: string): Promise<CommitResult> {
  const { data: job, error } = await db.from('import_jobs').select('*').eq('id', jobId).single();
  if (error || !job) throw error ?? new Error('job not found');
  if (job.status !== 'validated' && job.status !== 'committing') throw new Error(`job is ${job.status}`);
  const importer = IMPORTERS[job.entity];
  if (!importer) throw new Error(`no importer for ${job.entity}`);
  const payload = job.rows as unknown as ImportPayload | null;
  if (!payload?.valid) throw new Error('job has no validated rows');
  await db.from('import_jobs').update({ status: 'committing' }).eq('id', jobId);
  try {
    const res = await importer.commit(db, payload.valid, {
      orgId: job.organization_id,
      jobId,
      context: payload.context ?? {},
    });
    const now = new Date();
    await db
      .from('import_jobs')
      .update({
        // Parsed rows are dropped after commit (privacy); only the context needed for undo is kept.
        rows: { context: payload.context ?? {} } as Json,
        status: 'committed',
        committed_rows: res.inserted,
        committed_at: now.toISOString(),
        undo_until: new Date(now.getTime() + UNDO_HOURS * 3600_000).toISOString(),
        errors: [
          ...((job.errors as unknown[]) ?? []),
          ...(res.skipped ? [{ row: 0, field: '', code: 'skippedExisting', value: String(res.skipped) }] : []),
        ] as Json,
      })
      .eq('id', jobId);
    return res;
  } catch (e) {
    await db.from('import_jobs').update({ status: 'failed' }).eq('id', jobId);
    throw e;
  }
}

export async function undoJob(db: Db, jobId: string): Promise<number> {
  const { data: job } = await db.from('import_jobs').select('*').eq('id', jobId).single();
  if (!job || job.status !== 'committed' || !job.undo_until || new Date(job.undo_until) < new Date())
    throw new Error('undoExpired');
  const importer = IMPORTERS[job.entity];
  if (!importer) throw new Error(`no importer for ${job.entity}`);
  const payload = job.rows as unknown as { context: Record<string, string> } | null;
  const removed = await importer.undo(db, { orgId: job.organization_id, jobId, context: payload?.context ?? {} });
  await db
    .from('import_jobs')
    .update({ status: 'undone', undone_at: new Date().toISOString(), rows: null })
    .eq('id', jobId);
  return removed;
}
