import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ToolEditor } from '@/features/assessment-forms/components/Tools';
import { choiceLists, getTemplate } from '@/features/assessment-forms/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { supabaseServer } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.assess'))('tools') };
}

export default async function ToolPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/program/assessments/tools/${id}`);
  const me = await requirePermission('program.assessment.tools');
  const locale = await getLocale();
  const supabase = await supabaseServer();
  const [form, lists, used, t, tc] = await Promise.all([
    getTemplate(me.organization.id, id, locale), choiceLists(me.organization.id, locale),
    supabase.from('assessments').select('id', { count: 'exact', head: true }).eq('template_id', id), getTranslations('work.assess'), getTranslations('admin'),
  ]);
  if (!form) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('tools'), href: '/program/assessments/tools' }]} title={form.template.name} />
      <ToolEditor template={form.template} questions={form.questions} lists={lists} used={(used.count ?? 0) > 0} />
    </>
  );
}
