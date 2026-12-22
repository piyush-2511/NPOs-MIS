'use server';

import { revalidatePath } from 'next/cache';
import { action, check } from '@/lib/legacy/action';
import { doneSchema, noteSchema } from './schema';

const MODULE = 'program';

export const addNoteAction = action({ permission: 'program.notes.write', module: MODULE, schema: noteSchema }, async (input, ctx) => {
  check(await ctx.supabase.from('beneficiary_notes').insert({
    organization_id: ctx.orgId, beneficiary_id: input.beneficiaryId, kind: input.kind, body: input.body,
    follow_up_on: input.followUpOn || null, confidential: input.confidential,
  }));
  revalidatePath(`/program/beneficiaries/${input.beneficiaryId}`);
  revalidatePath('/program/follow-ups');
  return null;
});

export const markFollowUpAction = action({ module: MODULE, schema: doneSchema }, async (input, ctx) => {
  check(await ctx.supabase.from('beneficiary_notes').update({ follow_up_done: input.done }).eq('id', input.noteId));
  revalidatePath('/program/follow-ups');
  return null;
});
