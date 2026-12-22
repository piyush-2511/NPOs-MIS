import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { AssessmentList } from '@/features/assessment-forms/components/Fill';
import { listAssessments, listTemplates } from '@/features/assessment-forms/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.vol'))('assessments') };
}

export default async function VolunteerAssessmentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/hr/volunteer-assessments');
  const me = await requirePermission('hr.volunteer.view');
  const q = parseListQuery(await searchParams, { filters: ['template_id', 'on'], sorts: ['assessed_on'] });
  const [templates, list, canAdd, t, ta, tc] = await Promise.all([listTemplates(me.organization.id), listAssessments(me, q, true), can('hr.volunteer.edit'), getTranslations('hr.vol'), getTranslations('work.assess'), getTranslations('admin')]);
  const tools = templates.filter((x) => x.applies_to === 'volunteer');
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('assessments')} intro={tools.length ? undefined : t('noTools')} />
      <SearchForm fields={[
        { param: 'q', label: ta('name'), type: 'text' }, { param: 'f_template_id', label: ta('tool'), type: 'select', options: tools.map((x) => ({ value: x.id, label: `${x.name} (v${x.version})` })) },
        { param: 'f_on_from', label: ta('fromDate'), type: 'date' }, { param: 'f_on_to', label: ta('toDate'), type: 'date' },
      ]} />
      <AssessmentList {...list} page={q.page} pageSize={q.size} sort={q.sort} canAdd={canAdd && tools.some((x) => x.active)} base="/hr/volunteer-assessments" />
    </>
  );
}
