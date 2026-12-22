'use server';

import { revalidatePath } from 'next/cache';
import { action, check } from '@/lib/legacy/action';
import { externalSchema, referSchema, referralUpdateSchema } from './schema';

const MODULE = 'program';
const refresh = (ids: string[] = []) => {
  revalidatePath('/program/external-programs');
  revalidatePath('/program/follow-ups');
  for (const id of ids) revalidatePath(`/program/beneficiaries/${id}`);
};

export const saveExternalAction = action({ permission: 'program.referrals.manage', module: MODULE, schema: externalSchema }, async (input, ctx) => {
  const values = {
    name: input.name, kind: input.kind, department: input.department || null, benefit: input.benefit || null, eligibility: input.eligibility || null,
    documents_needed: input.documentsNeeded || null, url: input.url || null, contact: input.contact || null, active: input.active,
  };
  if (input.id) check(await ctx.supabase.from('external_programs').update(values).eq('id', input.id).eq('organization_id', ctx.orgId));
  else check(await ctx.supabase.from('external_programs').insert({ organization_id: ctx.orgId, ...values }));
  refresh();
  return null;
});

/** Refer one or many people (e.g. a whole camp's attendees to the UDID drive). */
export const referAction = action({ permission: 'program.referrals.manage', module: MODULE, schema: referSchema, audit: (i) => ({ action: 'program.referred', note: String(i.beneficiaryIds.length) }) }, async (input, ctx) => {
  check(
    await ctx.supabase.from('referrals').insert(
      [...new Set(input.beneficiaryIds)].map((beneficiary_id) => ({
        organization_id: ctx.orgId, beneficiary_id, external_program_id: input.externalProgramId, program_id: input.programId || null,
        referred_on: input.referredOn, follow_up_on: input.followUpOn || null, notes: input.notes || null,
      })),
    ),
  );
  refresh(input.beneficiaryIds.length <= 5 ? input.beneficiaryIds : []);
  return { count: input.beneficiaryIds.length };
});

export const updateReferralAction = action({ permission: 'program.referrals.manage', module: MODULE, schema: referralUpdateSchema }, async (input, ctx) => {
  check(
    await ctx.supabase
      .from('referrals')
      .update({
        status: input.status, application_ref: input.applicationRef || null, benefit_value: input.benefitValue ?? null,
        follow_up_on: input.followUpOn || null, outcome_on: input.outcomeOn || null, notes: input.notes || null,
      })
      .eq('id', input.referralId)
      .eq('organization_id', ctx.orgId),
  );
  refresh();
  return null;
});
