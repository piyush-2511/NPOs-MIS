import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { DonorForm } from '@/features/donors/components/DonorForm';
import { donorChoices } from '@/features/donors/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('fund.donor'))('add') };
}

export default async function NewDonorPage() {
  await requireUser('/fundraising/donors/new');
  const me = await requirePermission('fundraising.donor.add');
  const [{ form, statuses, taxStatuses }, t, tc] = await Promise.all([donorChoices(me.organization.id, await getLocale()), getTranslations('fund.donor'), getTranslations('admin')]);
  const country = form.sections.flatMap((s) => s.fields).find((f) => f.key === 'country')?.options.find((o) => o.active)?.value;
  const defaults = {
    registered_on: todayIST(), status_id: statuses.find((s) => s.active && s.behaviour === 'open')?.id, tax_status_id: taxStatuses.find((s) => s.active && s.behaviour === 'local')?.id, country,
  };
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/fundraising/donors' }]} title={t('add')} />
      <DonorForm form={form} defaults={defaults} />
    </>
  );
}
