import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Button } from '@/components/ui/button';
import { BudgetsList } from '@/features/budgets/components/BudgetsList';
import { programMoney } from '@/features/budgets/queries';
import { listPrograms } from '@/features/program-list/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { listValues } from '@/lib/org/lists';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.budgets'))('title') };
}

export default async function BudgetsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/finance/budgets');
  const me = await requirePermission('finance.view');
  const q = parseListQuery(await searchParams, { filters: ['status_id'], sorts: [] });
  const [{ rows, total }, money, lists, canEdit, t, tf, tc] = await Promise.all([
    listPrograms(me, q), programMoney(me.organization.id), getLocale().then((l) => listValues(me.organization.id, ['program_status'] as const, l)), can('finance.budget'), getTranslations('finance.budgets'), getTranslations('finance'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }]} title={t('title')}>
        {canEdit && <Button asChild><Link href="/program/programs/new?from=budgets" className="no-underline">{tf('programs.add')}</Link></Button>}
      </PageHead>
      <SearchForm fields={[{ param: 'q', label: t('program'), type: 'text' }, { param: 'f_status_id', label: t('status'), type: 'select', options: lists.program_status.map((s) => ({ value: s.id, label: s.label })) }]} />
      <BudgetsList
        total={total} page={q.page} pageSize={q.size}
        rows={rows.map((p) => ({ id: p.id, name: p.name, funder: p.funder, budget: p.sanctioned_amount, ...(money.get(p.id) ?? { received: 0, spent: 0, unpaid: 0 }) }))}
      />
    </>
  );
}
