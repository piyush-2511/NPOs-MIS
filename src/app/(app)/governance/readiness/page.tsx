import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { KpiCards } from '@/components/patterns/KpiCards';
import { PageHead } from '@/components/patterns/PageHead';
import { ReadinessLists, ReadinessPdfButton } from '@/features/readiness/components/ReadinessViews';
import { readiness } from '@/features/readiness/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { readyPercent } from '@/lib/governance/status';
import { localName } from '@/lib/i18n/label';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.ready'))('title') };
}

export default async function ReadinessPage() {
  await requireUser('/governance/readiness');
  const me = await requirePermission('governance.view');
  const [items, locale, canEdit, t, tc] = await Promise.all([readiness(me.organization.id), getLocale(), can('governance.compliance.edit'), getTranslations('gov.ready'), getTranslations('admin')]);
  const active = items.filter((i) => i.active);
  const must = active.filter((i) => i.must_have && i.result !== 'not_needed');
  const missing = must.filter((i) => i.result !== 'yes');
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')}><ReadinessPdfButton /></PageHead>
      <KpiCards items={[
        { label: t('overall'), value: t('percent', { n: readyPercent(active.map((i) => i.result)) }), note: t('halfNote') },
        { label: t('must'), value: t('mustOf', { n: must.length - missing.length, all: must.length }), tone: missing.length ? 'warn' : 'ok', note: missing.length ? t('missing', { names: missing.slice(0, 3).map((i) => localName(locale, i.label, i.label_hi)).join(', '), n: Math.max(0, missing.length - 3) }) : t('allThere') },
      ]} />
      <ReadinessLists items={items} canEdit={canEdit} />
    </>
  );
}
