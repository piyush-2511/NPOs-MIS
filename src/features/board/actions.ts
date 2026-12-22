'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkField, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { encryptSecret } from '@/lib/crypto/encrypt';
import { boardMemberSchema, rowSchema, settingsSchema } from './schema';

const done = () => revalidatePath('/governance', 'layout');

export const saveBoardMemberAction = action({ permission: 'governance.board.edit', schema: boardMemberSchema }, async ({ id, pan, aadhaar_last4, ...v }, ctx) => {
  const res = id ? await ctx.supabase.from('board_members').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('board_members').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  checkField(res);
  const row = must(res);
  // An empty PAN box means "leave it": the saved number is never sent back to the browser.
  const ids = { aadhaar_last4, ...(pan ? { pan_encrypted: await encryptSecret(pan), pan_last4: pan.slice(-4) } : {}) };
  const old = await ctx.supabase.from('board_member_ids').update(ids).eq('board_member_id', row.id).eq('organization_id', ctx.orgId).select('board_member_id').maybeSingle();
  check(old);
  if (!old.data && (pan || aadhaar_last4)) check(await ctx.supabase.from('board_member_ids').insert({ board_member_id: row.id, organization_id: ctx.orgId, ...ids }));
  done();
  return row.id;
});

/** Only for a mistake: a person who is named in a meeting, resolution or policy stays, with a last day. */
export const deleteBoardMemberAction = action({ permission: 'governance.board.edit', schema: rowSchema }, async ({ id }, ctx) => {
  const res = await ctx.supabase.from('board_members').delete().eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
  if (res.error?.code === '23503') throw new ActionError('boardInUse');
  must(res);
  done();
  return true;
});

export const saveGovernanceSettingsAction = action({ permission: 'governance.setup', schema: settingsSchema }, async (v, ctx) => {
  must(await ctx.supabase.from('governance_settings').update(v).eq('organization_id', ctx.orgId).select('organization_id').maybeSingle());
  done();
  return true;
});
