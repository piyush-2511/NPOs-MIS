import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Details } from '@/components/patterns/SidePanel';
import { Card, CardBar } from '@/components/ui/card';
import { AssessmentForm } from '@/features/assessment-forms/components/Fill';
import { getAssessment, getTemplate } from '@/features/assessment-forms/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { localName } from '@/lib/i18n/label';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.assess'))('assessment') };
}

export default async function AssessmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/program/assessments/${id}`);
  const me = await requirePermission('program.assessment.view');
  const locale = (await getLocale()) as Locale;
  const [saved, canEdit, t, tc] = await Promise.all([getAssessment(me.organization.id, id), can('program.assessment.add'), getTranslations('work.assess'), getTranslations('admin')]);
  if (!saved || saved.assessment.volunteer) notFound();
  const form = await getTemplate(me.organization.id, saved.assessment.template_id, locale);
  if (!form) notFound();
  const a = saved.assessment;
  const fixed = a.beneficiary
    ? { kind: 'beneficiary' as const, id: a.beneficiary.id, name: `${a.beneficiary.name} (${a.beneficiary.file_no})`, branch_id: '' }
    : { kind: 'batch' as const, id: a.batch!.id, name: a.batch!.name, branch_id: '' };
  const show = (qid: string) => {
    const q = form.questions.find((x) => x.id === qid)!;
    const v = saved.answers[qid];
    if (v === undefined || v === null) return '';
    if (q.kind === 'yes_no') return v ? t('yes') : t('no');
    if (q.kind === 'date') return formatDate(String(v), locale);
    if (q.kind === 'choice') return q.options.find((o) => o.value === v)?.label ?? String(v);
    return String(v);
  };
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/assessments' }]} title={`${a.template?.name} · ${fixed.name}`} />
      {canEdit ? (
        <AssessmentForm templates={[]} template={form.template} questions={form.questions} fixed={fixed} batches={[]} saved={saved} today={todayIST()} />
      ) : (
        <Card>
          <CardBar>{t('versionOf', { name: a.template?.name ?? '', version: a.template?.version ?? 1 })}</CardBar>
          <Details items={[[t('assessedOn'), formatDate(a.assessed_on, locale)], ...form.questions.filter((q) => saved.answers[q.id] !== undefined).map((q) => [localName(locale, q.label, q.label_hi), show(q.id)] as [string, string]), [t('note'), a.note]]} />
        </Card>
      )}
    </>
  );
}
