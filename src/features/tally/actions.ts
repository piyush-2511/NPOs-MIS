'use server';

import { revalidatePath } from 'next/cache';
import { action, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { ledgersOf, ledgersXml, toVoucher, vouchersXml, xmlBytes, type TallyEntry } from '@/lib/finance/tally';
import { everyRow } from '@/lib/supabase/every-row';
import { exportSchema, tallyFileSchema, unlockSchema } from './schema';

const permission = 'finance.tally';

export const createExportAction = action({ permission, schema: exportSchema }, async (v, ctx) => {
  const id = must(await ctx.supabase.rpc('create_tally_export', { p_org: ctx.orgId, p_from: v.from, p_to: v.to, p_count: v.count, p_total: v.total }));
  revalidatePath('/finance', 'layout');
  return id;
});

export const unlockExportAction = action({ permission, schema: unlockSchema }, async (v, ctx) => {
  const count = must(await ctx.supabase.rpc('unlock_tally_export', { p_export: v.id, p_reason: v.reason }));
  revalidatePath('/finance', 'layout');
  return count;
});

/** The file is made again from the locked entries each time, so it is always the same. */
export const tallyFileAction = action({ permission, schema: tallyFileSchema }, async (v, ctx) => {
  const [batch, rows] = await Promise.all([
    ctx.supabase.from('tally_exports').select('company, from_date, to_date, entry_count').eq('id', v.id).eq('organization_id', ctx.orgId).maybeSingle(),
    everyRow((from, to) => ctx.supabase
      .from('finance_entries').select('id, kind, entry_date, amount, narration, voucher_no, voucher').eq('organization_id', ctx.orgId).eq('export_id', v.id).order('entry_date').order('voucher_no').order('id').range(from, to)),
  ]);
  const x = must(batch);
  // A file that misses entries would make the accounts in Tally wrong.
  if (rows.length !== x.entry_count) throw new ActionError('entryChanged');
  const entries = rows as unknown as TallyEntry[];
  const xml = v.file === 'ledgers' ? ledgersXml(ledgersOf(entries), x.company) : vouchersXml(entries.map(toVoucher), x.company);
  return { fileName: `tally-${v.file === 'ledgers' ? '1-ledgers' : '2-vouchers'}-${x.from_date}-to-${x.to_date}.xml`, mime: 'application/xml', base64: Buffer.from(xmlBytes(xml, v.utf16)).toString('base64') };
});
