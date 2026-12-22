import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Button } from '@/components/ui/button';
import { AssessmentList } from '@/features/assessment-forms/components/Fill';
import { listAssessments, listTemplates } from '@/features/assessment-forms/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.assess'))('title') };
}

/** "Assessment Search": filled-in assessments of beneficiaries and batches. */
export default async function AssessmentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/assessments');
  const me = await requirePermission('program.assessment.view');
  const q = parseListQuery(await searchParams, { filters: ['template_id', 'for', 'beneficiary_id', 'batch_id', 'on'], sorts: ['assessed_on'] });
  const [templates, list, canAdd, tools, t, tc] = await Promise.all([
    listTemplates(me.organization.id), listAssessments(me, q), can('program.assessment.add'), can('program.assessment.tools'), getTranslations('work.assess'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')}>
        {tools && <Button asChild variant="quiet"><Link href="/program/assessments/tools" className="no-underline">{t('tools')}</Link></Button>}
      </PageHead>
      <SearchForm
        fields={[
          { param: 'q', label: t('name'), type: 'text' },
          { param: 'f_template_id', label: t('tool'), type: 'select', options: templates.filter((x) => x.applies_to !== 'volunteer').map((x) => ({ value: x.id, label: `${x.name} (v${x.version})` })) },
          { param: 'f_for', label: t('appliesTo'), type: 'select', options: (['beneficiary', 'batch'] as const).map((k) => ({ value: k, label: t(`for.${k}`) })) },
          { param: 'f_on_from', label: t('fromDate'), type: 'date', advanced: true },
          { param: 'f_on_to', label: t('toDate'), type: 'date', advanced: true },
        ]}
      />
      <AssessmentList {...list} page={q.page} pageSize={q.size} sort={q.sort} canAdd={canAdd} />
    </>
  );
}
