import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Button } from '@/components/ui/button';
import { SessionList } from '@/features/service-work/components/SessionList';
import { listSessions, serviceChoices } from '@/features/service-work/queries';
import { WORK_FILTERS, workSearch } from '@/features/service-work/search';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.svc'))('sessionsTitle') };
}

export default async function SessionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/services/sessions');
  const me = await requirePermission('program.service.view');
  const q = parseListQuery(await searchParams, { filters: WORK_FILTERS, sorts: ['session_on'] });
  const choices = await serviceChoices(me, await getLocale());
  // "My sessions": the ones where this person is the provider.
  const myProvider = choices.providers.find((p) => p.member_id === me.memberId)?.id ?? null;
  const mine = q.filters.mine?.[0] === '1';
  const [list, canAdd, t, tc] = await Promise.all([listSessions(me, q, myProvider), can('program.service.add'), getTranslations('work.svc'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title') }]} title={mine ? t('mySessions') : t('sessionsTitle')}>
        <Button asChild variant="quiet"><Link href={mine ? '/program/services/sessions' : '/program/services/sessions?f_mine=1'} className="no-underline">{mine ? t('allSessions') : t('mySessions')}</Link></Button>
      </PageHead>
      <SearchForm fields={workSearch(t, choices, [
        { param: 'f_provider_id', label: t('sessionProvider'), type: 'select', options: choices.providers.map((x) => ({ value: x.id, label: x.name })) },
        { param: 'f_type_id', label: t('sessionType'), type: 'select', options: choices.lists.session_type.map((x) => ({ value: x.id, label: x.label })), advanced: true },
        { param: 'f_status_id', label: t('status'), type: 'select', options: choices.lists.session_status.map((x) => ({ value: x.id, label: x.label })), advanced: true },
      ]).filter((f) => f.param !== 'f_department_id' && f.param !== 'f_program_id' && f.param !== 'f_branch_id')} />
      <SessionList {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={choices} canAdd={canAdd} today={todayIST()} myProvider={myProvider} />
    </>
  );
}
