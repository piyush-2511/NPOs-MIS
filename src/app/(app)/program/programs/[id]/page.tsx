import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Details } from '@/components/patterns/SidePanel';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { BudgetBars } from '@/features/budgets/components/BudgetBars';
import { programMoney } from '@/features/budgets/queries';
import { getProgram, programChoices } from '@/features/program-list/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.programs'))('program') };
}

export default async function ProgramPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/program/programs/${id}`);
  const me = await requirePermission('program.program.view');
  const locale = (await getLocale()) as Locale;
  const [program, choices, canEdit, seesMoney, t, tc] = await Promise.all([
    getProgram(me, id), programChoices(me, locale), can('program.program.edit'), can('finance.view'), getTranslations('finance.programs'), getTranslations('admin'),
  ]);
  if (!program) notFound();
  const money = seesMoney ? (await programMoney(me.organization.id)).get(id) : undefined;
  const label = (list: { id: string; label?: string; name?: string }[], x: string) => { const v = list.find((i) => i.id === x); return v?.label ?? v?.name; };
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/programs' }]} title={program.name}>
        {canEdit && <Button asChild><Link href={`/program/programs/${id}/edit`} className="no-underline">{tc('edit')}</Link></Button>}
      </PageHead>
      <Card>
        <CardBar>{program.name}</CardBar>
        <Details
          items={[
            [t('theme'), label(choices.themes, program.theme_id)], [t('funder'), program.funder], [t('manager'), label(choices.people, program.manager_id)],
            [t('branch'), label(choices.branches, program.branch_id)], [t('status'), label(choices.statuses, program.status_id)],
            [t('dates'), program.ends_on ? t('fromTo', { from: formatDate(program.starts_on, locale), to: formatDate(program.ends_on, locale) }) : t('fromOn', { from: formatDate(program.starts_on, locale) })],
            [t('target'), program.target_beneficiaries === null ? null : formatNumber(program.target_beneficiaries, locale)], [t('description'), program.description && <span className="whitespace-pre-line">{program.description}</span>],
          ]}
        />
      </Card>
      {money && (
        <Card>
          <CardBar>{t('moneyUsed')} <Button asChild size="sm" variant="quiet"><Link href={`/finance/budgets/${id}`} className="text-white no-underline">{t('utilisation')}</Link></Button></CardBar>
          <BudgetBars items={[{ id, name: program.name, spent: money.spent, budget: program.sanctioned_amount }]} />
        </Card>
      )}
    </>
  );
}
