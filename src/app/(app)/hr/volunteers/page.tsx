import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { VolunteerList } from '@/features/volunteers/components/VolunteerViews';
import { listVolunteers, VOLUNTEER_FILTERS, VOLUNTEER_SORTS, volunteerChoices } from '@/features/volunteers/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { activeOptions } from '@/lib/forms/options';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.vol'))('title') };
}

export default async function VolunteersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/hr/volunteers');
  const me = await requirePermission('hr.volunteer.view');
  const q = parseListQuery(await searchParams, { filters: VOLUNTEER_FILTERS, sorts: VOLUNTEER_SORTS });
  const [choices, list, canEdit, t, tc] = await Promise.all([volunteerChoices(me.organization.id, await getLocale()), listVolunteers(me, q), can('hr.volunteer.edit'), getTranslations('hr.vol'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm fields={[
        { param: 'q', label: t('search'), type: 'text' }, { param: 'f_status_id', label: t('status'), type: 'select', options: activeOptions(choices.statuses, (x) => x.label) },
        { param: 'f_type_id', label: t('type'), type: 'select', options: activeOptions(choices.form.types, (x) => x.name) }, { param: 'f_branch_id', label: t('branch'), type: 'select', options: activeOptions(choices.branches, (x) => x.name) },
        { param: 'f_registered_from', label: t('registeredFrom'), type: 'date', advanced: true }, { param: 'f_registered_to', label: t('registeredTo'), type: 'date', advanced: true },
      ]} />
      <VolunteerList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={choices} canEdit={canEdit} />
    </>
  );
}
