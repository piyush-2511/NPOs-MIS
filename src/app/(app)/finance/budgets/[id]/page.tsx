import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Details } from '@/components/patterns/SidePanel';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { HeadsTable } from '@/features/budgets/components/HeadsTable';
import { ProgramExpenses, UtilisationFiles } from '@/features/budgets/components/ProgramExpenses';
import { programExpenses, programHeads, programMoney } from '@/features/budgets/queries';
import { categories } from '@/features/finance-setup/queries';
import { getProgram } from '@/features/program-list/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { rupees } from '@/lib/finance/money';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';

const SHOWN = 200;

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.budgets'))('utilisation') };
}

export default async function UtilisationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/finance/budgets/${id}`);
  const me = await requirePermission('finance.view');
  const org = me.organization.id;
  const program = await getProgram(me, id);
  if (!program) notFound();
  const locale = (await getLocale()) as Locale;
  const [money, heads, expenses, cats, canEdit, t, tf, tc] = await Promise.all([
    programMoney(org), programHeads(id), programExpenses(org, id), categories(org), can('finance.budget'), getTranslations('finance.budgets'), getTranslations('finance'), getTranslations('admin'),
  ]);
  const m = money.get(id) ?? { received: 0, spent: 0, unpaid: 0 };
  const day = (d: string) => formatDate(d, locale);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }, { label: t('title'), href: '/finance/budgets' }]} title={t('utilisation')}>
        <UtilisationFiles programId={id} />
        {canEdit && <Button asChild><Link href={`/program/programs/${id}/edit?from=budgets`} className="no-underline">{tf('programs.edit')}</Link></Button>}
      </PageHead>
      <Card>
        <CardBar>{program.name}</CardBar>
        <Details
          items={[
            [t('funder'), program.funder], [t('period'), program.ends_on ? t('fromTo', { from: day(program.starts_on), to: day(program.ends_on) }) : t('fromOn', { from: day(program.starts_on) })],
            [t('sanctioned'), rupees(program.sanctioned_amount, locale)], [t('received'), rupees(m.received, locale)], [t('spent'), rupees(m.spent, locale)],
            [t('left'), rupees(m.received - m.spent, locale)], [t('unpaid'), rupees(m.unpaid, locale)],
          ]}
        />
      </Card>
      <Card>
        <CardBar>{t('byHead')}</CardBar>
        <HeadsTable programId={id} heads={heads} sanctioned={program.sanctioned_amount} canEdit={canEdit} categories={activeOptions(cats.filter((c) => c.kind === 'expense'), (c) => c.label)} />
      </Card>
      <Card>
        <CardBar>{t('expenses')}</CardBar>
        <ProgramExpenses rows={expenses.slice(-SHOWN)} all={expenses.length} />
      </Card>
    </>
  );
}
