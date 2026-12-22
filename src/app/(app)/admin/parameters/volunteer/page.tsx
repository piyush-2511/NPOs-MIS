import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { FormParameters } from '@/features/parameters/components/FormParameters';
import { formSetup } from '@/features/parameters/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.params'))('volunteer') };
}

export default async function VolunteerParametersPage() {
  await requireUser('/admin/parameters/volunteer');
  const me = await requirePermission('admin.parameters');
  const [setup, t] = await Promise.all([formSetup(me, 'volunteer'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }, { label: t('params.title') }]} title={t('params.volunteer')} />
      <FormParameters entity="volunteer" setup={setup} />
    </>
  );
}
