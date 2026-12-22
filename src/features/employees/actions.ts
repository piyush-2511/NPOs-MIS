'use server';

import { revalidatePath } from 'next/cache';
import { action, check, checkField, must, type ActionContext } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { hasPermission } from '@/lib/authz/permissions';
import { encryptSecret } from '@/lib/crypto/encrypt';
import { keyedHash } from '@/lib/crypto/keyed-hash';
import { loadFlexForm } from '@/lib/forms/flex';
import { flexCheck, mergeFlex, savedValues } from '@/lib/forms/flex-save';
import { checkFlex, shownSections, splitFlex, type FlexSection } from '@/lib/forms/flex-values';
import { setStep } from './steps';
import { employeeSchema, entrySchema, jobSchema, loginSchema, paySchema, personSchema, privateSchema, rowSchema } from './schema';

const done = () => revalidatePath('/hr', 'layout');
type Res = Parameters<typeof checkField>[0];
/** Problems of our own rules, then problems of the admin's fields, each under its box. */
function checkBoth(res: Res, keys: string[]) {
  if (res.error?.code === 'P0001') checkField(res);
  flexCheck(res, keys);
}
const employee = async (ctx: ActionContext, id: string) => must(await ctx.supabase.from('employees').select('*').eq('id', id).eq('organization_id', ctx.orgId).maybeSingle());

/** Checks the answers of these sections and turns them into columns and data. */
async function readPerson(ctx: ActionContext, typeId: string, values: Record<string, unknown>, old: Record<string, unknown> | null, only?: string[]) {
  const form = await loadFlexForm(ctx.orgId, 'employee', 'en');
  const all = form.sections.filter((s) => s.storage === 'main').flatMap((s) => s.fields);
  const fields = shownSections(form, 'main', typeId).filter((s: FlexSection) => !only || only.includes(s.id)).flatMap((s) => s.fields);
  const oldData = (old?.data ?? {}) as Record<string, unknown>;
  const { values: ok, errors } = checkFlex(fields, values, savedValues(all, old, oldData));
  const { core, data } = splitFlex(fields, ok);
  return { keys: all.map((f) => f.key), errors, core: core as { name?: string | null; phone?: string | null; email?: string | null; photo_file_id?: string | null }, data: mergeFlex(fields, oldData, data) };
}

export const saveEmployeeAction = action({ permission: 'hr.employee.edit', schema: employeeSchema }, async ({ id, values, ...v }, ctx) => {
  const old = id ? await employee(ctx, id) : null;
  const p = await readPerson(ctx, v.type_id, values, old);
  if (Object.keys(p.errors).length) throw new ActionError('invalid', undefined, p.errors);
  // A field that the admin hides later keeps what was saved.
  const own = { phone: old?.phone ?? null, email: old?.email ?? null, photo_file_id: old?.photo_file_id ?? null, ...p.core };
  const row = { ...v, ...own, data: p.data, name: String(p.core.name ?? old?.name ?? '') };
  let res;
  if (old) res = await ctx.supabase.from('employees').update(row).eq('id', old.id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
  else {
    // The database does not let anyone set these two for someone new.
    const fresh: Omit<typeof row, 'left_on' | 'left_reason'> & Partial<Pick<typeof row, 'left_on' | 'left_reason'>> = { ...row };
    delete fresh.left_on;
    delete fresh.left_reason;
    res = await ctx.supabase.from('employees').insert({ organization_id: ctx.orgId, ...fresh }).select('id').single();
  }
  checkBoth(res, p.keys);
  done();
  return must(res).id;
});

/** Steps 1 and 2 of the induction. "Save for later" keeps what is right so far and leaves the step open. */
export const savePersonAction = action({ permission: 'hr.employee.edit', schema: personSchema }, async (v, ctx) => {
  const old = await employee(ctx, v.id);
  const p = await readPerson(ctx, old.type_id, v.values, old, v.sections);
  const errors = v.done ? p.errors : Object.fromEntries(Object.entries(p.errors).filter(([, code]) => code !== 'required'));
  if (Object.keys(errors).length) throw new ActionError('invalid', undefined, errors);
  // Only the columns of this step change.
  const core = Object.fromEntries(Object.entries(p.core).filter(([k, x]) => k !== 'name' || x));
  checkBoth(await ctx.supabase.from('employees').update({ data: p.data, ...core }).eq('id', old.id).select('id').maybeSingle(), p.keys);
  await setStep(ctx, old.id, v.step, v.done);
  done();
  return true;
});

export const saveJobAction = action({ permission: 'hr.employee.edit', schema: jobSchema }, async ({ id, ...v }, ctx) => {
  const res = await ctx.supabase.from('employees').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
  checkField(res);
  must(res);
  await setStep(ctx, id, 3, true);
  done();
  return true;
});

/** Connects a person's app login with their staff record, so they see their own leave and payslips. */
export const linkLoginAction = action({ permission: 'hr.employee.edit', schema: loginSchema }, async ({ id, member_id }, ctx) => {
  const res = await ctx.supabase.from('employees').update({ member_id }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { member_id: 'loginTaken' });
  checkField(res);
  must(res);
  done();
  return true;
});

export const saveEmployeeEntryAction = action({ permission: 'hr.employee.edit', schema: entrySchema }, async (input, ctx) => {
  const emp = await employee(ctx, input.employee_id);
  const section = shownSections(await loadFlexForm(ctx.orgId, 'employee', 'en'), 'tabs', emp.type_id).find((s) => s.id === input.section_id);
  if (!section) throw new ActionError('notFound');
  type Saved = { id: string; data: Record<string, unknown> };
  let existing: Saved | null = null as Saved | null;
  if (section.storage === 'single' || input.entry_id) {
    let q = ctx.supabase.from('employee_entries').select('id, data').eq('employee_id', emp.id).eq('section_id', section.id);
    if (input.entry_id) q = q.eq('id', input.entry_id);
    const { data, error } = await q.maybeSingle();
    check({ error });
    existing = data as Saved | null;
    if (input.entry_id && !existing) throw new ActionError('notFound');
  }
  const { values, errors } = checkFlex(section.fields, input.values, existing?.data ?? {});
  if (Object.keys(errors).length) throw new ActionError('invalid', undefined, errors);
  const data = mergeFlex(section.fields, existing?.data ?? {}, splitFlex(section.fields, values).data);
  flexCheck(existing ? await ctx.supabase.from('employee_entries').update({ data }).eq('id', existing.id)
    : await ctx.supabase.from('employee_entries').insert({ organization_id: ctx.orgId, employee_id: emp.id, section_id: section.id, data }), section.fields.map((f) => f.key));
  done();
  return true;
});
export const deleteEmployeeEntryAction = action({ permission: 'hr.employee.edit', schema: rowSchema }, async ({ id }, ctx) => {
  must(await ctx.supabase.from('employee_entries').delete().eq('id', id).eq('organization_id', ctx.orgId).eq('is_list', true).select('id').maybeSingle());
  done();
  return true;
});

export const saveEmployeePrivateAction = action({ permission: 'hr.employee.private', schema: privateSchema }, async ({ employee_id, pan, account_number, ...v }, ctx) => {
  if (!hasPermission(ctx.permissions, 'hr.employee.edit')) throw new ActionError('forbidden');
  const old = await ctx.supabase.from('employee_private').select('account_last4').eq('employee_id', employee_id).maybeSingle();
  check({ error: old.error });
  // Bank details come complete: a salary cannot be paid to half an account.
  const bank = { bank_name: v.bank_name, account_holder: v.account_holder, ifsc: v.ifsc };
  if (account_number || old.data?.account_last4 || Object.values(bank).some(Boolean)) {
    const missing = Object.fromEntries(Object.entries({ ...bank, account_number: account_number || old.data?.account_last4 }).filter(([, x]) => !x).map(([k]) => [k, 'required']));
    if (Object.keys(missing).length) throw new ActionError('invalid', undefined, missing);
  }
  const secret = {
    ...(pan ? { pan_encrypted: await encryptSecret(pan), pan_last4: pan.slice(-4), pan_hash: keyedHash('pan', pan) } : {}),
    ...(account_number ? { account_encrypted: await encryptSecret(account_number), account_last4: account_number.slice(-4) } : {}),
  };
  const res = old.data ? await ctx.supabase.from('employee_private').update({ ...v, ...secret }).eq('employee_id', employee_id).select('employee_id').maybeSingle()
    : await ctx.supabase.from('employee_private').insert({ organization_id: ctx.orgId, employee_id, ...v, ...secret }).select('employee_id').maybeSingle();
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { pan: 'panTakenStaff' });
  must(res);
  done();
  return true;
});

export const savePayAction = action({ permission: 'hr.pay.edit', schema: paySchema }, async ({ id, employee_id, ...v }, ctx) => {
  const res = id ? await ctx.supabase.from('employee_pay').update(v).eq('id', id).eq('employee_id', employee_id).select('id').maybeSingle()
    : await ctx.supabase.from('employee_pay').insert({ organization_id: ctx.orgId, employee_id, ...v }).select('id').single();
  if (res.error?.code === '23505') throw new ActionError('invalid', undefined, { starts_on: 'payMonthTwice' });
  checkField(res);
  must(res);
  done();
  return true;
});
export const deletePayAction = action({ permission: 'hr.pay.edit', schema: rowSchema }, async ({ id }, ctx) => {
  must(await ctx.supabase.from('employee_pay').delete().eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return true;
});
