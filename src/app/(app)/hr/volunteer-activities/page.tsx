import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Button } from '@/components/ui/button';
import { ActivityTable } from '@/features/volunteers/components/ActivityViews';
import { activityChoices, listActivities } from '@/features/volunteers/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { activeOptions } from '@/lib/forms/options';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.act'))('title') };
}

const UUID = /^[0-9a-f-]{36}$/i;

export default async function VolunteerActivitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/hr/volunteer-activities');
  const me = await requirePermission('hr.volunteer.view');
  const sp = await searchParams;
  const pick = (k: string) => { const v = sp[k]; return typeof v === 'string' && UUID.test(v) ? v : undefined; };
  const mine = sp.f_mine === '1';
  const org = me.organization.id;
  const [choices, rows, canEdit, t, tc] = await Promise.all([
    activityChoices(org, await getLocale()), listActivities(org, { contactId: mine ? me.memberId : undefined, name: pick('f_name'), stage: pick('f_stage'), branch: pick('f_branch') }), can('hr.volunteer.edit'), getTranslations('hr.act'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm fields={[
        { param: 'f_name', label: t('name'), type: 'select', options: activeOptions(choices.lists.volunteer_activity, (x) => x.label) }, { param: 'f_stage', label: t('stage'), type: 'select', options: activeOptions(choices.lists.activity_stage, (x) => x.label) },
        { param: 'f_branch', label: t('branch'), type: 'select', options: activeOptions(choices.branches, (x) => x.name) }, { param: 'f_mine', label: t('contact'), type: 'select', options: [{ value: '1', label: t('mine') }] },
      ]} />
      <ActivityTable rows={rows} choices={choices} title={mine ? t('mine') : t('title')} action={canEdit && <Button asChild size="sm" variant="quiet"><Link href="/hr/volunteer-activities/new" className="no-underline">{t('add')}</Link></Button>} />
    </>
  );
}
