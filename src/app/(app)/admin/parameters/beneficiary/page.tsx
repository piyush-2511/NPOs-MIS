import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { FormParameters } from '@/features/parameters/components/FormParameters';
import { formSetup } from '@/features/parameters/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.params'))('beneficiary') };
}

export default async function BeneficiaryParametersPage() {
  await requireUser('/admin/parameters/beneficiary');
  const me = await requirePermission('admin.parameters');
  const [setup, t] = await Promise.all([formSetup(me, 'beneficiary'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }, { label: t('params.title') }]} title={t('params.beneficiary')} />
      <FormParameters entity="beneficiary" setup={setup} />
    </>
  );
}
