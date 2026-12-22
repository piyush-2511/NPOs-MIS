'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must, numberIsMade } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { hasPermission } from '@/lib/authz/permissions';
import { encryptSecret } from '@/lib/crypto/encrypt';
import { keyedHash } from '@/lib/crypto/keyed-hash';
import { loadFlexForm } from '@/lib/forms/flex';
import { flexCheck, mergeFlex, savedValues } from '@/lib/forms/flex-save';
import { checkFlex, shownSections, splitFlex } from '@/lib/forms/flex-values';
import { donorEntrySchema, donorIdSchema, donorRowSchema, donorSchema, donorTrashSchema, findDonorsSchema } from './schema';

const done = () => revalidatePath('/fundraising', 'layout');

export const saveDonorAction = action({ schema: donorSchema }, async (input, ctx) => {
  if (!hasPermission(ctx.permissions, input.id ? 'fundraising.donor.edit' : 'fundraising.donor.add')) throw new ActionError('forbidden');
  const form = await loadFlexForm(ctx.orgId, 'donor', 'en');
  const all = form.sections.filter((s) => s.storage === 'main').flatMap((s) => s.fields);
  const old = input.id
    ? must(await ctx.supabase.from('donors').select('*').eq('id', input.id).eq('organization_id', ctx.orgId).is('trashed_at', null).maybeSingle())
    : null;
  if (!form.types.some((t) => t.id === input.type_id && (t.active || t.id === old?.type_id))) throw new ActionError('invalid', undefined, { type_id: 'choiceInvalid' });
  const fields = shownSections(form, 'main', input.type_id).flatMap((s) => s.fields);
  const oldData = (old?.data ?? {}) as Record<string, unknown>;
  const { values, errors } = checkFlex(fields, input.values, savedValues(all, old, oldData));
  if (Object.keys(errors).length) throw new ActionError('invalid', undefined, errors);
  const { core, data } = splitFlex(fields, values);
  const row = {
    type_id: input.type_id, data: mergeFlex(fields, oldData, data), name: String(core.name ?? old?.name ?? ''), registered_on: String(core.registered_on ?? old?.registered_on ?? ''),
    status_id: String(core.status_id ?? old?.status_id ?? ''), tax_status_id: String(core.tax_status_id ?? old?.tax_status_id ?? ''),
    phone: (core.phone as string | null) ?? null, email: (core.email as string | null) ?? null,
  };
  const res = old
    ? await ctx.supabase.from('donors').update(row).eq('id', old.id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('donors').insert(numberIsMade({ organization_id: ctx.orgId, ...row })).select('id').single();
  flexCheck(res, all.map((f) => f.key));
  done();
  return must(res).id;
});

export const saveDonorEntryAction = action({ permission: 'fundraising.donor.edit', schema: donorEntrySchema }, async (input, ctx) => {
  const donor = must(await ctx.supabase.from('donors').select('id, type_id').eq('id', input.donor_id).eq('organization_id', ctx.orgId).is('trashed_at', null).maybeSingle());
  const form = await loadFlexForm(ctx.orgId, 'donor', 'en');
  const section = shownSections(form, 'tabs', donor.type_id).find((s) => s.id === input.section_id);
  if (!section) throw new ActionError('notFound');
  type Saved = { id: string; data: Record<string, unknown> };
  let existing: Saved | null = null as Saved | null;
  if (section.storage === 'single' || input.entry_id) {
    let q = ctx.supabase.from('donor_entries').select('id, data').eq('donor_id', donor.id).eq('section_id', section.id);
    if (input.entry_id) q = q.eq('id', input.entry_id);
    const { data, error } = await q.maybeSingle();
    check({ error });
    existing = data as Saved | null;
    if (input.entry_id && !existing) throw new ActionError('notFound');
  }
  const { values, errors } = checkFlex(section.fields, input.values, existing?.data ?? {});
  if (Object.keys(errors).length) throw new ActionError('invalid', undefined, errors);
  const data = mergeFlex(section.fields, existing?.data ?? {}, splitFlex(section.fields, values).data);
  flexCheck(existing
    ? await ctx.supabase.from('donor_entries').update({ data }).eq('id', existing.id)
    : await ctx.supabase.from('donor_entries').insert({ organization_id: ctx.orgId, donor_id: donor.id, section_id: section.id, data }), section.fields.map((f) => f.key));
  done();
  return true;
});

export const deleteDonorEntryAction = action({ permission: 'fundraising.donor.edit', schema: donorRowSchema }, async ({ id }, ctx) => {
  must(await ctx.supabase.from('donor_entries').delete().eq('id', id).eq('organization_id', ctx.orgId).eq('is_list', true).select('id').maybeSingle());
  done();
  return true;
});

export const trashDonorAction = action({ permission: 'fundraising.donor.edit', schema: donorTrashSchema }, async ({ id, trash }, ctx) => {
  must(await ctx.supabase.from('donors').update({ trashed_at: trash ? new Date().toISOString() : null }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return true;
});

/** PAN and one other ID, encrypted before they reach the database. The same PAN on two donors is refused. */
export const saveDonorIdsAction = action({ permission: 'fundraising.donor.private', schema: donorIdSchema }, async (v, ctx) => {
  if (!hasPermission(ctx.permissions, 'fundraising.donor.edit')) throw new ActionError('forbidden');
  const old = await ctx.supabase.from('donor_private').select('donor_id, other_id_type').eq('donor_id', v.donor_id).maybeSingle();
  check({ error: old.error });
  if (v.other_id_type && !v.other_id && v.other_id_type !== old.data?.other_id_type) throw new ActionError('invalid', undefined, { other_id: 'required' });
  if (!v.other_id_type && v.other_id) throw new ActionError('invalid', undefined, { other_id_type: 'required' });
  const pan = v.pan ? { pan_encrypted: await encryptSecret(v.pan), pan_last4: v.pan.slice(-4), pan_hash: keyedHash('pan', v.pan) } : {};
  const other = !v.other_id_type ? { other_id_type: null, other_id_encrypted: null, other_id_last4: null }
    : v.other_id ? { other_id_type: v.other_id_type, other_id_encrypted: await encryptSecret(v.other_id), other_id_last4: v.other_id.slice(-4) } : {};
  const res = old.data
    ? await ctx.supabase.from('donor_private').update({ ...pan, ...other }).eq('donor_id', v.donor_id)
    : await ctx.supabase.from('donor_private').insert({ organization_id: ctx.orgId, donor_id: v.donor_id, ...pan, ...other });
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { pan: 'panTaken' });
  check(res);
  done();
  return true;
});

/** For pickers: donors whose name, number, phone or email matches. */
export const findDonorsAction = action({ permission: 'fundraising.donor.view', schema: findDonorsSchema }, async ({ q }, ctx) => {
  const s = `%${q.trim().replace(/[%_\\,()"]/g, '')}%`;
  const { data, error } = await ctx.supabase.from('donors').select('id, name, file_no, phone, tax_status_id').eq('organization_id', ctx.orgId).is('trashed_at', null)
    .or(`name.ilike.${s},file_no.ilike.${s},phone.ilike.${s},email.ilike.${s}`).order('name').limit(50);
  if (error) throw error;
  return data;
});
