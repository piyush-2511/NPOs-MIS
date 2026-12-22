import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { RegistrationList } from '@/features/registrations/components/RegistrationViews';
import { listRegistrations } from '@/features/registrations/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { listValues } from '@/lib/org/lists';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.reg'))('title') };
}

export default async function RegistrationsPage() {
  await requireUser('/governance/registrations');
  const me = await requirePermission('governance.view');
  const org = me.organization.id;
  const [rows, { registration_type: types }, canEdit, t, tc] = await Promise.all([listRegistrations(org), listValues(org, ['registration_type'], await getLocale()), can('governance.compliance.edit'), getTranslations('gov.reg'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')} />
      <RegistrationList rows={rows} types={types} today={todayIST()} canEdit={canEdit} />
    </>
  );
}
