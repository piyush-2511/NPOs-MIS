'use server';

import { revalidatePath } from 'next/cache';
import { action, check, must, numberIsMade } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { encryptSecret } from '@/lib/crypto/encrypt';
import { loadFlexForm } from '@/lib/forms/flex';
import { checkFlex, shownSections, splitFlex, type FlexField, type FlexValue } from '@/lib/forms/flex-values';
import { hasPermission } from '@/lib/authz/permissions';
import type { Json } from '@/lib/supabase/database.types';
import {
  bankSchema, beneficiarySchema, consentSchema, deleteEntrySchema, entrySchema, findSchema, joinProgramSchema, leaveProgramSchema,
  moveSchema, trashSchema, withdrawConsentSchema,
} from './schema';

type PgError = { code?: string; details?: string | null; message?: string; hint?: string | null };

/** A value the database refused is shown under its field. Other problems become a message at the bottom. */
function flexCheck(res: { error: PgError | null }, keys: string[]) {
  const e = res.error;
  if (e?.code === '22023' && e.details && keys.includes(e.details)) throw new ActionError('invalid', undefined, { [e.details]: 'invalid' });
  check(res);
}

/** The saved values of these fields, under their field keys, so a hidden choice stays valid. */
function savedValues(fields: FlexField[], row: Record<string, unknown> | null, data: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...data };
  if (row) for (const f of fields) if (f.core) out[f.key] = row[f.core];
  return out;
}

/** Keeps the saved answers of fields the form did not show (hidden, or for another type). */
function merge(shown: FlexField[], old: Record<string, unknown>, data: Record<string, FlexValue>): { [key: string]: Json } {
  const keys = new Set(shown.filter((f) => !f.core).map((f) => f.key));
  const kept = Object.fromEntries(Object.entries(old).filter(([k]) => !keys.has(k)));
  return { ...kept, ...data } as { [key: string]: Json };
}

export const saveBeneficiaryAction = action({ schema: beneficiarySchema }, async (input, ctx) => {
  if (!hasPermission(ctx.permissions, input.id ? 'program.beneficiary.edit' : 'program.beneficiary.add')) throw new ActionError('forbidden');
  const form = await loadFlexForm(ctx.orgId, 'beneficiary', 'en');
  const all = form.sections.filter((s) => s.storage === 'main').flatMap((s) => s.fields);
  const old = input.id
    ? must(await ctx.supabase.from('beneficiaries').select('*').eq('id', input.id).eq('organization_id', ctx.orgId).is('trashed_at', null).maybeSingle())
    : null;
  if (!form.types.some((t) => t.id === input.type_id && (t.active || t.id === old?.type_id))) {
    throw new ActionError('invalid', undefined, { type_id: 'choiceInvalid' });
  }
  // The branch changes only with "Change Location", and the status keeps its history, so both are handled apart.
  let fields = shownSections(form, 'main', input.type_id).flatMap((s) => s.fields);
  if (old) fields = fields.filter((f) => f.core !== 'branch_id');
  const oldValues = savedValues(all, old, (old?.data ?? {}) as Record<string, unknown>);
  const { values, errors } = checkFlex(fields, input.values, oldValues);
  const statusField = all.find((f) => f.core === 'status_id');
  const newStatus = statusField ? (values[statusField.key] as string | null) : null;
  const statusChanged = !!old && !!newStatus && newStatus !== old.status_id;
  if (statusChanged && !input.status_on) errors.status_on = 'required';
  if (Object.keys(errors).length) throw new ActionError('invalid', undefined, errors);

  const { core, data } = splitFlex(fields, values);
  const keys = all.map((f) => f.key);
  if (!old) {
    const res = await ctx.supabase.from('beneficiaries').insert(numberIsMade({
      organization_id: ctx.orgId, type_id: input.type_id, data: merge(fields, {}, data),
      name: String(core.name ?? ''), branch_id: String(core.branch_id ?? ''), status_id: String(core.status_id ?? ''),
      registered_on: (core.registered_on as string | null) ?? undefined, phone: (core.phone as string | null) ?? null,
      manager_id: (core.manager_id as string | null) ?? null, photo_file_id: (core.photo_file_id as string | null) ?? null,
    })).select('id').single();
    flexCheck(res, keys);
    revalidatePath('/program/beneficiaries');
    return res.data!.id;
  }
  const res = await ctx.supabase.from('beneficiaries').update({
    type_id: input.type_id, data: merge(fields, old.data as Record<string, unknown>, data),
    name: String(core.name ?? old.name), registered_on: (core.registered_on as string | null) ?? old.registered_on,
    phone: (core.phone as string | null) ?? null, manager_id: (core.manager_id as string | null) ?? null,
    photo_file_id: (core.photo_file_id as string | null) ?? null,
  }).eq('id', old.id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
  flexCheck(res, keys);
  if (!res.data) throw new ActionError('notFound');
  if (statusChanged) {
    check(await ctx.supabase.rpc('set_beneficiary_status', { p_beneficiary: old.id, p_status: newStatus, p_on: input.status_on!, p_reason: input.status_reason ?? undefined }));
  }
  revalidatePath('/program/beneficiaries', 'layout');
  return old.id;
});

/** A tab of the file: the one set of answers of a tab filled in once, or one row of a list tab. */
export const saveEntryAction = action({ permission: 'program.beneficiary.edit', schema: entrySchema }, async (input, ctx) => {
  const ben = must(await ctx.supabase.from('beneficiaries').select('id, type_id').eq('id', input.beneficiary_id).eq('organization_id', ctx.orgId).is('trashed_at', null).maybeSingle());
  const form = await loadFlexForm(ctx.orgId, 'beneficiary', 'en');
  const section = shownSections(form, 'tabs', ben.type_id).find((s) => s.id === input.section_id);
  if (!section) throw new ActionError('notFound');
  type Saved = { id: string; data: Record<string, unknown> };
  let existing: Saved | null = null as Saved | null;
  if (section.storage === 'single' || input.entry_id) {
    let q = ctx.supabase.from('beneficiary_entries').select('id, data').eq('beneficiary_id', ben.id).eq('section_id', section.id);
    if (input.entry_id) q = q.eq('id', input.entry_id);
    const r = await q.maybeSingle();
    check(r);
    existing = r.data as Saved | null;
    if (input.entry_id && !existing) throw new ActionError('notFound');
  }
  const { values, errors } = checkFlex(section.fields, input.values, existing?.data ?? {});
  if (Object.keys(errors).length) throw new ActionError('invalid', undefined, errors);
  const { data } = splitFlex(section.fields, values);
  const merged = merge(section.fields, existing?.data ?? {}, data);
  const keys = section.fields.map((f) => f.key);
  if (existing) flexCheck(await ctx.supabase.from('beneficiary_entries').update({ data: merged }).eq('id', existing.id), keys);
  else flexCheck(await ctx.supabase.from('beneficiary_entries').insert({ organization_id: ctx.orgId, beneficiary_id: ben.id, section_id: section.id, data: merged }), keys);
  revalidatePath(`/program/beneficiaries/${ben.id}`);
  return true;
});

export const deleteEntryAction = action({ permission: 'program.beneficiary.edit', schema: deleteEntrySchema }, async ({ id }, ctx) => {
  const res = await ctx.supabase.from('beneficiary_entries').delete().eq('id', id).eq('organization_id', ctx.orgId).eq('is_list', true).select('beneficiary_id').maybeSingle();
  const row = must(res);
  revalidatePath(`/program/beneficiaries/${row.beneficiary_id}`);
  return true;
});

export const moveBeneficiaryAction = action({ permission: 'program.beneficiary.move', schema: moveSchema }, async (input, ctx) => {
  check(await ctx.supabase.rpc('move_beneficiary', { p_beneficiary: input.id, p_branch: input.branch_id, p_on: input.on, p_reason: input.reason ?? undefined }));
  revalidatePath('/program/beneficiaries', 'layout');
  return true;
});

export const trashBeneficiaryAction = action({ permission: 'program.beneficiary.edit', schema: trashSchema }, async ({ id, trash }, ctx) => {
  must(await ctx.supabase.from('beneficiaries').update({ trashed_at: trash ? new Date().toISOString() : null }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  revalidatePath('/program/beneficiaries', 'layout');
  return true;
});

export const joinProgramAction = action({ permission: 'program.beneficiary.edit', schema: joinProgramSchema }, async (input, ctx) => {
  const res = await ctx.supabase.from('beneficiary_programs').insert({ organization_id: ctx.orgId, ...input });
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { program_id: 'alreadyInProgram' });
  check(res);
  revalidatePath(`/program/beneficiaries/${input.beneficiary_id}`);
  return true;
});

export const leaveProgramAction = action({ permission: 'program.beneficiary.edit', schema: leaveProgramSchema }, async ({ id, left_on }, ctx) => {
  const row = must(await ctx.supabase.from('beneficiary_programs').update({ left_on }).eq('id', id).eq('organization_id', ctx.orgId).select('beneficiary_id').maybeSingle());
  revalidatePath(`/program/beneficiaries/${row.beneficiary_id}`);
  return true;
});

export const saveBankAction = action({ permission: 'program.beneficiary.private', schema: bankSchema }, async ({ beneficiary_id, account_number, ...rest }, ctx) => {
  if (!hasPermission(ctx.permissions, 'program.beneficiary.edit')) throw new ActionError('forbidden');
  const old = await ctx.supabase.from('beneficiary_bank').select('beneficiary_id').eq('beneficiary_id', beneficiary_id).maybeSingle();
  check(old);
  if (!old.data && !account_number) throw new ActionError('invalid', undefined, { account_number: 'required' });
  const secret = account_number ? { account_number_encrypted: await encryptSecret(account_number), account_last4: account_number.slice(-4) } : {};
  const res = old.data
    ? await ctx.supabase.from('beneficiary_bank').update({ ...rest, ...secret }).eq('beneficiary_id', beneficiary_id)
    : await ctx.supabase.from('beneficiary_bank').insert({ organization_id: ctx.orgId, beneficiary_id, ...rest, ...(secret as { account_number_encrypted: string; account_last4: string }) });
  check(res);
  revalidatePath(`/program/beneficiaries/${beneficiary_id}`);
  return true;
});

export const giveConsentAction = action({ permission: 'program.beneficiary.edit', schema: consentSchema }, async (input, ctx) => {
  const res = await ctx.supabase.from('beneficiary_consents').insert({ organization_id: ctx.orgId, ...input });
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { purpose: 'consentGiven' });
  check(res);
  revalidatePath(`/program/beneficiaries/${input.beneficiary_id}`);
  return true;
});

export const withdrawConsentAction = action({ permission: 'program.beneficiary.edit', schema: withdrawConsentSchema }, async ({ id, ...rest }, ctx) => {
  const row = must(await ctx.supabase.from('beneficiary_consents').update(rest).eq('id', id).eq('organization_id', ctx.orgId).select('beneficiary_id').maybeSingle());
  revalidatePath(`/program/beneficiaries/${row.beneficiary_id}`);
  return true;
});

/** For pickers: beneficiaries whose name, file number or phone matches. Only those the person may see. */
export const findBeneficiariesAction = action({ permission: 'program.beneficiary.view', schema: findSchema }, async ({ q }, ctx) => {
  const text = q.trim();
  let query = ctx.supabase.from('beneficiaries').select('id, name, file_no, phone, branch_id').eq('organization_id', ctx.orgId).is('trashed_at', null);
  if (text) {
    const s = `%${text.replace(/[%_\\,()]/g, '')}%`;
    query = query.or(`name.ilike.${s},file_no.ilike.${s},phone.ilike.${s}`);
  }
  const { data, error } = await query.order('name').limit(50);
  if (error) throw error;
  return data;
});
