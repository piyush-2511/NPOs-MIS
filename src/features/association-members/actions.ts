'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { action, check, checkField, must, serialIsMade } from '@/lib/actions/action';
import { tableFile, type TableCell } from '@/lib/export/table';
import type { Locale } from '@/lib/i18n/config';
import { letterhead } from '@/lib/org/letterhead';
import { listValues } from '@/lib/org/lists';
import { parseListQuery } from '@/lib/views/filters';
import { allMembers, MEMBER_FILTERS, MEMBER_SORTS } from './queries';
import { feeSchema, memberSchema, memberSearchSchema, paymentSchema } from './schema';

const done = () => {
  revalidatePath('/governance', 'layout');
  revalidatePath('/finance', 'layout');
};

export const saveMemberAction = action({ permission: 'governance.board.edit', schema: memberSchema }, async ({ id, ...v }, ctx) => {
  const res = id ? await ctx.supabase.from('association_members').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id, number').maybeSingle()
    : await ctx.supabase.from('association_members').insert(serialIsMade({ organization_id: ctx.orgId, ...v })).select('id, number').single();
  checkField(res);
  const row = must(res);
  done();
  return row.number;
});

export const recordFeeAction = action({ permission: 'governance.fee', schema: feeSchema }, async (v, ctx) => {
  const res = await ctx.supabase.rpc('record_membership_fee', { p_member: v.member_id, p_year_start: v.year_start, p_amount: v.amount, p_paid_on: v.paid_on, p_source: v.source_id as string, p_reference: v.reference ?? '' });
  checkField(res);
  done();
  return true;
});
export const undoFeeAction = action({ permission: 'governance.fee', schema: paymentSchema }, async ({ id }, ctx) => {
  check(await ctx.supabase.rpc('undo_membership_fee', { p_payment: id }));
  done();
  return true;
});

/** The list as it is searched now. */
export const exportMembersAction = action({ permission: 'governance.view', schema: memberSearchSchema }, async ({ query }, ctx) => {
  const locale = (await getLocale()) as Locale;
  const q = parseListQuery(new URLSearchParams(query), { filters: MEMBER_FILTERS, sorts: MEMBER_SORTS });
  const [rows, { membership_type }, t, head] = await Promise.all([allMembers(ctx.orgId, q), listValues(ctx.orgId, ['membership_type'], locale), getTranslations('gov.am'), letterhead(ctx.org)]);
  return tableFile({
    title: t('title'), fileName: 'association-members', format: 'xlsx', locale, ...head,
    headers: [t('number'), t('name'), t('type'), t('email'), t('phone'), t('joined'), t('fee'), t('feeStatus'), t('paidOn'), t('governing'), t('active')],
    rows: rows.map((m): TableCell[] => [m.number, m.name, membership_type.find((x) => x.id === m.type_id)?.label ?? '', m.email, m.phone, new Date(m.joined_on), Number(m.fee), t(`fees.${m.fee_status}`), m.paid_on ? new Date(m.paid_on) : null, m.governing_body ? t('yes') : t('no'), m.active ? t('yes') : t('no')]),
  });
});
