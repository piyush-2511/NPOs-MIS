import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { AssessmentForm } from '@/features/assessment-forms/components/Fill';
import { getTemplate, listTemplates } from '@/features/assessment-forms/queries';
import { serviceChoices, whoIs } from '@/features/service-work/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.assess'))('fill') };
}

const UUID = /^[0-9a-f-]{36}$/i;

/** Opened from the search, from a beneficiary (`?beneficiary=`) or a batch (`?batch=`). The form is chosen with `?template=`. */
export default async function NewAssessmentPage({ searchParams }: { searchParams: Promise<{ beneficiary?: string; batch?: string; template?: string }> }) {
  await requireUser('/program/assessments/new');
  const me = await requirePermission('program.assessment.add');
  const sp = await searchParams;
  const org = me.organization.id;
  const locale = await getLocale();
  const kind = sp.batch ? 'batch' : 'beneficiary';
  const whoId = sp.batch ?? sp.beneficiary;
  const [templates, chosen, fixed, choices, t, tc] = await Promise.all([
    listTemplates(org), sp.template && UUID.test(sp.template) ? getTemplate(org, sp.template, locale) : null,
    whoId && UUID.test(whoId) ? whoIs(org, kind, whoId) : null, serviceChoices(me, locale), getTranslations('work.assess'), getTranslations('admin'),
  ]);
  // A form for the other kind, or one switched off, is not offered.
  const template = chosen && chosen.template.active && chosen.template.applies_to !== 'volunteer' && (!fixed || chosen.template.applies_to === fixed.kind) ? chosen : null;
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/assessments' }]} title={t('fill')} />
      <AssessmentForm templates={templates.filter((x) => x.applies_to !== 'volunteer')} template={template?.template ?? null} questions={template?.questions ?? []} fixed={fixed} batches={choices.batches} today={todayIST()} />
    </>
  );
}
