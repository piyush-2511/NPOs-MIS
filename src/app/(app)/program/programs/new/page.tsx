import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ProgramForm } from '@/features/program-list/components/ProgramForm';
import { programChoices } from '@/features/program-list/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.programs'))('add') };
}

export default async function NewProgramPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  await requireUser('/program/programs/new');
  const me = await requirePermission('program.program.edit', 'finance.budget');
  const budgets = (await searchParams).from === 'budgets';
  const [choices, t, tc] = await Promise.all([getLocale().then((l) => programChoices(me, l)), getTranslations('finance'), getTranslations('admin')]);
  const trail = budgets
    ? [{ label: t('crumb') }, { label: t('budgets.title'), href: '/finance/budgets' }]
    : [{ label: t('programs.crumb') }, { label: t('programs.title'), href: '/program/programs' }];
  return (
    <>
      <PageHead home={tc('home')} trail={trail} title={t('programs.add')} />
      <ProgramForm choices={choices} back={budgets ? '/finance/budgets' : '/program/programs'} />
    </>
  );
}
