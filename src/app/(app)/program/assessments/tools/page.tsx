import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ToolList } from '@/features/assessment-forms/components/Tools';
import { listTemplates } from '@/features/assessment-forms/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.assess'))('tools') };
}

export default async function ToolsPage() {
  await requireUser('/program/assessments/tools');
  const me = await requirePermission('program.assessment.tools');
  const [templates, t, tc] = await Promise.all([listTemplates(me.organization.id), getTranslations('work.assess'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/assessments' }]} title={t('tools')} intro={t('toolsIntro')} />
      <ToolList templates={templates} />
    </>
  );
}
