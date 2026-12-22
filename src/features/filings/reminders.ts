import 'server-only';
import { createTranslator } from 'next-intl';
import { publicEnv } from '@/config/env';
import { sendEmail } from '@/lib/email/send';
import { ComplianceReminder, reminderSubject, type ReminderItem } from '@/lib/email/templates/ComplianceReminder';
import { formatDate } from '@/lib/i18n/format';
import { usersWho } from '@/lib/notify';
import { supabaseAdmin } from '@/lib/supabase/admin';
import en from '@/messages/en/gov.json';
import hi from '@/messages/hi/gov.json';

type Due = { organization_id: string; kind: string; record_id: string; name: string; period: string | null; due_on: string; days: number; stage: string; owner_user: string | null };

/** The NGOs that have something to be reminded of today. */
export async function orgsToRemind(): Promise<string[]> {
  const { data, error } = await supabaseAdmin().rpc('compliance_due');
  if (error) throw error;
  return [...new Set((data as Due[]).map((d) => d.organization_id))];
}

/**
 * One message for each person, with everything that is due: behind the bell and by email. A filing goes to its owner; when
 * it is late, or the owner has left, also to everyone who looks after compliance. What was sent is noted, so nobody is reminded twice.
 */
export async function remindOrg(orgId: string): Promise<{ people: number; emails: number }> {
  const admin = supabaseAdmin();
  const [due, org, compliance, policy] = await Promise.all([admin.rpc('compliance_due', { p_org: orgId }), admin.from('organizations').select('name').eq('id', orgId).single(), usersWho(orgId, 'governance.compliance.edit'), usersWho(orgId, 'governance.policy.edit')]);
  if (due.error) throw due.error;
  if (org.error) throw org.error;
  const items = due.data as Due[];
  if (!items.length) return { people: 0, emails: 0 };

  const forUser = new Map<string, Due[]>();
  for (const d of items) {
    const to = d.kind === 'policy' ? policy : d.kind === 'registration' ? compliance : [...(d.owner_user ? [d.owner_user] : []), ...(d.days < 0 || !d.owner_user ? compliance : [])];
    for (const u of new Set(to)) forUser.set(u, [...(forUser.get(u) ?? []), d]);
  }
  const ids = [...forUser.keys()];
  const people = await admin.from('profiles').select('id, full_name, locale').in('id', ids);
  if (people.error) throw people.error;
  let emails = 0;
  const now = new Date().toISOString();
  for (const p of people.data) {
    const mine = forUser.get(p.id)!;
    const lang = p.locale === 'hi' ? 'hi' : 'en';
    const t = createTranslator({ locale: lang, messages: lang === 'hi' ? hi : en, namespace: 'remind' });
    const list = mine.map((d): ReminderItem => ({ late: d.days < 0, text: t(`${d.kind as 'filing'}${d.days < 0 ? 'Late' : ''}`, { name: d.name, period: d.period ?? '', date: formatDate(d.due_on, lang) }) }));
    // Marked as emailed: this email is on its way, so the daily summary need not repeat it.
    const note = await admin.from('notifications').insert({ organization_id: orgId, user_id: p.id, title: t('title', { n: list.length }), body: list.slice(0, 3).map((i) => i.text).join(' · '), link: '/governance', emailed_at: now });
    if (note.error) throw note.error;
    const user = await admin.auth.admin.getUserById(p.id);
    if (user.error || !user.data.user.email) continue;
    const mail = await sendEmail({ to: user.data.user.email, subject: reminderSubject(lang, list.length, org.data.name), react: ComplianceReminder({ locale: lang, org: org.data.name, name: p.full_name, items: list, url: `${publicEnv.NEXT_PUBLIC_APP_URL}/governance/filings` }) });
    if (mail.sent) emails++;
  }
  // Also when nobody could be told: the overview shows it every day.
  const kept = await admin.from('compliance_reminders').upsert(items.map((d) => ({ organization_id: orgId, kind: d.kind, record_id: d.record_id, due_on: d.due_on, stage: d.stage })), { ignoreDuplicates: true });
  if (kept.error) throw kept.error;
  return { people: people.data.length, emails };
}
