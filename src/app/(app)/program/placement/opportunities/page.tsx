import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { OpportunityList } from '@/features/placement/components/Opportunities';
import { listOpportunities, placementChoices } from '@/features/placement/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.place'))('opportunities') };
}

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/placement/opportunities');
  const me = await requirePermission('program.placement.view');
  const q = parseListQuery(await searchParams, { filters: ['recruiter_id', 'status_id', 'sector_id', 'coordinator_id', 'valid'], sorts: ['code', 'name', 'valid_till'] });
  const [choices, list, canEdit, t, tc] = await Promise.all([placementChoices(me, await getLocale()), listOpportunities(me.organization.id, q), can('program.placement.edit'), getTranslations('work.place'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('placement') }]} title={t('opportunities')} />
      <SearchForm
        fields={[
          { param: 'q', label: t('searchOpportunity'), type: 'text' },
          { param: 'f_recruiter_id', label: t('recruiter'), type: 'select', options: choices.recruiters.map((x) => ({ value: x.id, label: x.name })) },
          { param: 'f_status_id', label: t('status'), type: 'select', options: choices.lists.opportunity_status.map((x) => ({ value: x.id, label: x.label })) },
          { param: 'f_sector_id', label: t('sector'), type: 'select', options: choices.lists.job_sector.map((x) => ({ value: x.id, label: x.label })), advanced: true },
          { param: 'f_coordinator_id', label: t('coordinator'), type: 'select', options: choices.people.map((p) => ({ value: p.memberId, label: p.name })), advanced: true },
          { param: 'f_valid_from', label: t('validFrom'), type: 'date', advanced: true },
          { param: 'f_valid_to', label: t('validTo'), type: 'date', advanced: true },
        ]}
      />
      <OpportunityList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={choices} canEdit={canEdit} />
    </>
  );
}
