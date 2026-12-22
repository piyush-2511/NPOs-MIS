import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { AssessmentForm } from '@/features/assessment-forms/components/Fill';
import { getAssessment, getTemplate } from '@/features/assessment-forms/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.assess'))('assessment') };
}

export default async function VolunteerAssessmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/hr/volunteer-assessments/${id}`);
  const me = await requirePermission('hr.volunteer.view');
  const saved = /^[0-9a-f-]{36}$/i.test(id) ? await getAssessment(me.organization.id, id) : null;
  const v = saved?.assessment.volunteer;
  if (!saved || !v) notFound();
  const [form, canEdit, t, tc] = await Promise.all([getTemplate(me.organization.id, saved.assessment.template_id, await getLocale()), can('hr.volunteer.edit'), getTranslations('hr.vol'), getTranslations('admin')]);
  if (!form) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('assessments'), href: '/hr/volunteer-assessments' }]} title={`${form.template.name}, ${v.name}`} />
      <fieldset disabled={!canEdit} className="contents">
        <AssessmentForm templates={[]} template={form.template} questions={form.questions} fixed={{ kind: 'volunteer', id: v.id, name: `${v.name} (${v.file_no})` }} batches={[]} saved={saved} base="/hr/volunteer-assessments" today={todayIST()} />
      </fieldset>
    </>
  );
}
