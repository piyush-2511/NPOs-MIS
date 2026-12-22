import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ProgramForm } from '@/features/program-list/components/ProgramForm';
import { getProgram, programChoices } from '@/features/program-list/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.programs'))('edit') };
}

export default async function EditProgramPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> }) {
  const { id } = await params;
  await requireUser(`/program/programs/${id}/edit`);
  const me = await requirePermission('program.program.edit', 'finance.budget');
  const budgets = (await searchParams).from === 'budgets';
  const [program, choices, t, tc] = await Promise.all([getProgram(me, id), getLocale().then((l) => programChoices(me, l)), getTranslations('finance'), getTranslations('admin')]);
  if (!program) notFound();
  const trail = budgets
    ? [{ label: t('crumb') }, { label: t('budgets.title'), href: '/finance/budgets' }, { label: program.name, href: `/finance/budgets/${id}` }]
    : [{ label: t('programs.crumb') }, { label: t('programs.title'), href: '/program/programs' }, { label: program.name, href: `/program/programs/${id}` }];
  return (
    <>
      <PageHead home={tc('home')} trail={trail} title={t('programs.edit')} />
      <ProgramForm program={program} choices={choices} back={budgets ? '/finance/budgets' : '/program/programs'} />
    </>
  );
}
