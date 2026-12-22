import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Button } from '@/components/ui/button';
import { BatchList } from '@/features/batch-work/components/BatchViews';
import { batchNames } from '@/features/batch-work/names';
import { listBatches } from '@/features/batch-work/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.batch'))('title') };
}

export default async function BatchesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/program/batches');
  const me = await requirePermission('program.batch.view');
  const q = parseListQuery(await searchParams, { filters: ['closed', 'coordinator', 'branch_id', 'program_id', 'formed'], sorts: ['name', 'formed_on'] });
  const closed = q.filters.closed?.[0] === '1';
  const [names, list, canEdit, t, tc] = await Promise.all([
    batchNames(me.organization.id), listBatches(me, q), can('program.batch.edit'), getTranslations('work.batch'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={closed ? t('closedTitle') : t('title')}>
        <Button asChild variant="quiet"><Link href={closed ? '/program/batches' : '/program/batches?f_closed=1'} className="no-underline">{closed ? t('viewOpen') : t('viewClosed')}</Link></Button>
      </PageHead>
      <SearchForm
        fields={[
          { param: 'q', label: t('name'), type: 'text' },
          { param: 'f_formed_from', label: t('formedFrom'), type: 'date' },
          { param: 'f_formed_to', label: t('formedTo'), type: 'date' },
          { param: 'f_coordinator', label: t('coordinator'), type: 'select', options: names.people.map((p) => ({ value: p.memberId, label: p.name })) },
          { param: 'f_branch_id', label: t('branch'), type: 'select', options: names.branches.map((b) => ({ value: b.id, label: b.name })), advanced: true },
          { param: 'f_program_id', label: t('program'), type: 'select', options: names.programs.map((p) => ({ value: p.id, label: p.name })), advanced: true },
        ]}
      />
      <BatchList {...list} page={q.page} pageSize={q.size} sort={q.sort} names={names} canEdit={canEdit && !closed} />
    </>
  );
}
