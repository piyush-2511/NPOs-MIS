import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { RecruiterList } from '@/features/placement/components/RecruiterList';
import { listRecruiters, placementChoices } from '@/features/placement/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.place'))('recruiters') };
}

export default async function RecruitersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/placement/recruiters');
  const me = await requirePermission('program.placement.view');
  const q = parseListQuery(await searchParams, { filters: ['sector_id', 'stage_id', 'active'], sorts: ['code', 'name', 'last_contact_on'] });
  const [choices, list, canEdit, t, tc] = await Promise.all([placementChoices(me, await getLocale()), listRecruiters(me.organization.id, q), can('program.placement.edit'), getTranslations('work.place'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('placement') }]} title={t('recruiters')} />
      <SearchForm
        fields={[
          { param: 'q', label: t('searchRecruiter'), type: 'text' },
          { param: 'f_stage_id', label: t('stage'), type: 'select', options: choices.lists.partnership_stage.map((x) => ({ value: x.id, label: x.label })) },
          { param: 'f_sector_id', label: t('sector'), type: 'select', options: choices.lists.job_sector.map((x) => ({ value: x.id, label: x.label })), advanced: true },
          { param: 'f_active', label: tc('status'), type: 'select', options: [{ value: '1', label: tc('active') }, { value: '0', label: tc('inactive') }], advanced: true },
        ]}
      />
      <RecruiterList {...list} page={q.page} pageSize={q.size} sort={q.sort} lists={choices.lists} canEdit={canEdit} />
    </>
  );
}
