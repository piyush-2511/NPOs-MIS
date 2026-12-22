import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Button } from '@/components/ui/button';
import { EntriesList } from '@/features/finance-entries/components/EntriesList';
import { entryChoices, listEntries, readEntryQuery } from '@/features/finance-entries/queries';
import { STATUSES } from '@/features/finance-entries/schema';
import { KINDS } from '@/features/finance-setup/schema';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.entries'))('title') };
}

export default async function EntriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/finance/entries');
  const me = await requirePermission('finance.view');
  const q = readEntryQuery(await searchParams);
  const [list, choices, canAdd, t, tf, tc] = await Promise.all([
    listEntries(me, q), entryChoices(me.organization.id), can('finance.entry.add'), getTranslations('finance.entries'), getTranslations('finance'), getTranslations('admin'),
  ]);
  const options = (a: { id: string; name: string }[]) => a.map((x) => ({ value: x.id, label: x.name }));
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }]} title={t('title')}>
        {canAdd && KINDS.map((k) => <Button key={k} asChild variant={k === 'expense' ? 'default' : 'quiet'}><Link href={`/finance/entries/new?kind=${k}`} className="no-underline">{t(`record.${k}`)}</Link></Button>)}
      </PageHead>
      <SearchForm
        fields={[
          { param: 'f_kind', label: t('type'), type: 'select', options: KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) })) },
          { param: 'f_category_id', label: t('category'), type: 'select', options: options(choices.categories) },
          { param: 'f_status', label: t('status'), type: 'select', options: STATUSES.map((s) => ({ value: s, label: t(`statuses.${s}`) })) },
          { param: 'f_program_id', label: t('program'), type: 'select', options: options(choices.programs) },
          { param: 'f_source_id', label: t('account'), type: 'select', options: options(choices.sources), advanced: true },
          { param: 'q', label: t('party'), type: 'text', advanced: true },
          { param: 'f_date_from', label: t('fromDate'), type: 'date', advanced: true },
          { param: 'f_date_to', label: t('toDate'), type: 'date', advanced: true },
        ]}
      />
      <EntriesList {...list} page={q.page} pageSize={q.size} sort={q.sort} canAdd={canAdd} />
    </>
  );
}
