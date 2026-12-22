import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Button } from '@/components/ui/button';
import { AssessmentList } from '@/features/assessment-forms/components/Fill';
import { listAssessments } from '@/features/assessment-forms/queries';
import { ActivityTable } from '@/features/volunteers/components/ActivityViews';
import { VolunteerForm } from '@/features/volunteers/components/VolunteerViews';
import { activityChoices, getVolunteer, listActivities, volunteerChoices } from '@/features/volunteers/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.vol'))('volunteer') };
}

export default async function VolunteerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { id } = await params;
  await requireUser(`/hr/volunteers/${id}`);
  const me = await requirePermission('hr.volunteer.view');
  const org = me.organization.id;
  const v = await getVolunteer(org, id);
  if (!v) notFound();
  const locale = await getLocale();
  const q = parseListQuery({ ...(await searchParams), f_volunteer_id: id }, { filters: ['volunteer_id'], sorts: ['assessed_on'] });
  const [choices, ac, activities, assessments, canEdit, t, tc] = await Promise.all([volunteerChoices(org, locale), activityChoices(org, locale), listActivities(org, { volunteer: id }), listAssessments(me, q, true), can('hr.volunteer.edit'), getTranslations('hr.vol'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/hr/volunteers' }]} title={`${v.name} (${v.file_no})`}>
        {canEdit && <Button asChild variant="quiet"><Link href={`/hr/volunteer-assessments/new?volunteer=${id}`} className="no-underline">{t('assess')}</Link></Button>}
      </PageHead>
      <VolunteerForm key={JSON.stringify(v)} choices={choices} volunteer={v} readOnly={!canEdit} />
      <ActivityTable rows={activities} choices={ac} title={t('activities')} />
      {assessments.total > 0 && <AssessmentList {...assessments} page={q.page} pageSize={q.size} sort={q.sort} canAdd={false} base="/hr/volunteer-assessments" />}
    </>
  );
}
