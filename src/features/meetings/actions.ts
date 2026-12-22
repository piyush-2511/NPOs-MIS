'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import { serverEnv } from '@/config/env';
import { boardMembers } from '@/features/board/queries';
import { resolutionsOf } from '@/features/resolutions/queries';
import { action, check, checkField, must } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { todayIST } from '@/lib/dates';
import { sendEmail } from '@/lib/email/send';
import { MeetingNotice, noticeSubject } from '@/lib/email/templates/MeetingNotice';
import { pdfFile } from '@/lib/export/table';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { letterhead } from '@/lib/org/letterhead';
import { listValues } from '@/lib/org/lists';
import { getMeeting, meetingPeople, meetingQuorum, type SignedFacts } from './queries';
import { attendanceSchema, cancelSchema, meetingRowSchema, meetingSchema, minutesSchema, noticeSchema } from './schema';

const done = () => revalidatePath('/governance', 'layout');
const GROUP = 20;

export const saveMeetingAction = action({ permission: 'governance.meeting.edit', schema: meetingSchema }, async ({ id, ...v }, ctx) => {
  const res = id ? await ctx.supabase.from('meetings').update(v).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle()
    : await ctx.supabase.from('meetings').insert({ organization_id: ctx.orgId, ...v }).select('id').single();
  checkField(res);
  const row = must(res);
  done();
  return row.id;
});

export const cancelMeetingAction = action({ permission: 'governance.meeting.edit', schema: cancelSchema }, async ({ id, cancelled }, ctx) => {
  must(await ctx.supabase.from('meetings').update({ status: cancelled ? 'cancelled' : 'scheduled' }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle());
  done();
  return true;
});

export const saveAttendanceAction = action({ permission: 'governance.meeting.edit', schema: attendanceSchema }, async ({ id, board, members }, ctx) => {
  check(await ctx.supabase.rpc('set_attendance', { p_meeting: id, p_board: board, p_members: members }));
  done();
  return true;
});

export const saveMinutesAction = action({ permission: 'governance.meeting.edit', schema: minutesSchema }, async ({ id, minutes }, ctx) => {
  const res = await ctx.supabase.from('meetings').update({ minutes }).eq('id', id).eq('organization_id', ctx.orgId).select('id').maybeSingle();
  check(res);
  must(res);
  done();
  return true;
});

export const signMinutesAction = action({ permission: 'governance.meeting.sign', schema: meetingRowSchema }, async ({ id }, ctx) => {
  check(await ctx.supabase.rpc('sign_minutes', { p_meeting: id }));
  done();
  return true;
});

/** Sends the notice to one group of people. The page calls it again with `next` until nobody is left. */
export const sendNoticeAction = action({ permission: 'governance.meeting.edit', schema: noticeSchema }, async ({ id, from, sent }, ctx) => {
  const m = await getMeeting(ctx.orgId, id);
  if (!m) throw new ActionError('notFound');
  if (m.status !== 'scheduled' || m.meets_on < todayIST()) throw new ActionError('noticeLate');
  const lang = (await getLocale()) === 'hi' ? 'hi' : 'en';
  const [people, { meeting_type }, details] = await Promise.all([meetingPeople(id), listValues(ctx.orgId, ['meeting_type'], lang), ctx.supabase.from('organization_details').select('email').eq('organization_id', ctx.orgId).single()]);
  if (details.error) throw details.error;
  const withEmail = people.filter((p) => p.email);
  if (!withEmail.length) throw new ActionError('noticeNobody');
  const org = ctx.org.organization.name;
  const address = /<([^>]+)>/.exec(serverEnv().EMAIL_FROM)?.[1] ?? serverEnv().EMAIL_FROM;
  const group = withEmail.slice(from, from + GROUP);
  let ok = 0;
  for (const p of group) {
    const mail = await sendEmail({
      to: p.email!, from: `"${org.replace(/["\\<>\r\n]/g, ' ').trim()}" <${address}>`, replyTo: details.data.email ?? undefined, subject: noticeSubject(lang, m.title, formatDate(m.meets_on, lang)),
      react: MeetingNotice({ locale: lang, org, name: p.name, type: meeting_type.find((x) => x.id === m.type_id)?.label ?? '', title: m.title, when: `${formatDate(m.meets_on, lang)}, ${m.starts_at}`, venue: m.venue, agenda: m.agenda, note: m.note }),
    });
    if (mail.sent) ok++;
  }
  const next = from + group.length;
  const total = sent + ok;
  if (next >= withEmail.length && total > 0) {
    check(await ctx.supabase.rpc('notice_sent', { p_meeting: id, p_count: total }));
    done();
  }
  return { sent: total, next: next < withEmail.length ? next : null, failed: next - total, noEmail: people.length - withEmail.length };
});

/** Signed minutes are printed from the copy made at the moment of signing. Before that the paper says draft. */
export const minutesPdfAction = action({ permission: 'governance.view', schema: meetingRowSchema }, async ({ id }, ctx) => {
  const m = await getMeeting(ctx.orgId, id);
  if (!m) throw new ActionError('notFound');
  const locale = (await getLocale()) as Locale;
  const [t, head] = await Promise.all([getTranslations('gov.meet'), letterhead(ctx.org)]);
  let f: SignedFacts | null = m.signed_facts;
  if (!f) {
    const [people, quorum, board, { meeting_type }, decisions] = await Promise.all([meetingPeople(id), meetingQuorum(id), boardMembers(ctx.orgId), listValues(ctx.orgId, ['meeting_type'], locale), resolutionsOf(ctx.orgId, id)]);
    const who = (x: string | null) => board.find((b) => b.id === x)?.name ?? null;
    f = {
      type: meeting_type.find((x) => x.id === m.type_id)?.label ?? '', chair: who(m.chair_id), secretary: who(m.secretary_id), signed_by: '', needed: quorum.needed, expected: quorum.expected, present: people.filter((p) => p.present).map((p) => p.name),
      absent: people.length <= 60 ? people.filter((p) => !p.present).map((p) => p.name) : [], resolutions: decisions.map((r) => ({ number: r.number, text: r.resolution_text, proposed: who(r.proposed_by), seconded: who(r.seconded_by), for: r.votes_for, against: r.votes_against, abstained: r.abstained, passed: !!r.passed })),
    };
  }
  return pdfFile(`minutes-${m.meets_on}`, {
    title: `${t('minutesOf')}: ${m.title}${m.signed_at ? '' : ` (${t('draft')})`}`, locale, ...head,
    details: [[t('type'), f.type], [t('when'), `${formatDate(m.meets_on, locale)}, ${m.starts_at}`], [t('heldAs'), t(`held.${m.held_as}`)], [t('venue'), m.venue], [t('chair'), f.chair], [t('secretary'), f.secretary], [t('present'), `${f.present.length} / ${f.expected}. ${f.present.join(', ')}`], [t('absent'), f.absent.join(', ')], [t('quorum'), String(f.needed)]],
    tables: [
      { title: t('agenda'), headers: [t('no'), t('point')], widths: [1, 14], rows: m.agenda.map((a, i) => [String(i + 1), a]) },
      ...(f.resolutions.length ? [{ title: t('decisions'), headers: [t('no'), t('decision'), t('proposed'), t('seconded'), t('votes'), t('result')], widths: [2, 6, 2.5, 2.5, 2, 1.8], rows: f.resolutions.map((r) => [r.number, r.text, r.proposed ?? '', r.seconded ?? '', `${r.for} / ${r.against} / ${r.abstained}`, r.passed ? t('passed') : t('failed')]) }] : []),
    ],
    notes: [t('minutes'), ...(m.minutes ?? '').split(/\n+/).filter(Boolean), ...(m.signed_at ? [t('signedLine', { name: f.signed_by, date: formatDate(m.signed_at, locale) })] : [])], signatures: [t('chair'), t('secretary')],
  });
});
