import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { AssessmentForm } from '@/features/assessment-forms/components/Fill';
import { getTemplate, listTemplates } from '@/features/assessment-forms/queries';
import { getVolunteer, volunteerNames } from '@/features/volunteers/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.assess'))('fill') };
}

/** The form is chosen with `?template=`; `?volunteer=` comes from the volunteer's file. */
export default async function NewVolunteerAssessmentPage({ searchParams }: { searchParams: Promise<{ volunteer?: string; template?: string }> }) {
  await requireUser('/hr/volunteer-assessments/new');
  const me = await requirePermission('hr.volunteer.edit');
  const sp = await searchParams;
  const org = me.organization.id;
  const [templates, chosen, v, volunteers, t, ta, tc] = await Promise.all([
    listTemplates(org), sp.template && /^[0-9a-f-]{36}$/i.test(sp.template) ? getTemplate(org, sp.template, await getLocale()) : null, sp.volunteer ? getVolunteer(org, sp.volunteer) : null, volunteerNames(org), getTranslations('hr.vol'), getTranslations('work.assess'), getTranslations('admin')]);
  const form = chosen?.template.active && chosen.template.applies_to === 'volunteer' ? chosen : null;
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('assessments'), href: '/hr/volunteer-assessments' }]} title={ta('fill')} intro={templates.some((x) => x.active && x.applies_to === 'volunteer') ? undefined : t('noTools')} />
      <AssessmentForm templates={templates.filter((x) => x.applies_to === 'volunteer')} template={form?.template ?? null} questions={form?.questions ?? []} fixed={v && { kind: 'volunteer', id: v.id, name: `${v.name} (${v.file_no})` }} volunteers={volunteers} batches={[]} base="/hr/volunteer-assessments" today={todayIST()} />
    </>
  );
}
