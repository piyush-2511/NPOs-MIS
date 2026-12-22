import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { NumberingList } from '@/features/parameters/components/NumberingList';
import { numberSetup } from '@/features/parameters/queries';
import { financialYear } from '@/features/parameters/rules';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayInIndia } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.params'))('numbering') };
}

export default async function NumberingPage() {
  await requireUser('/admin/parameters/numbering');
  const me = await requirePermission('admin.parameters');
  const [{ series, startMonth, branchCode }, t] = await Promise.all([numberSetup(me), getTranslations('admin')]);
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }, { label: t('params.title') }]} title={t('params.numbering')} intro={t('params.numberingIntro')} />
      <NumberingList series={series} fy={financialYear(todayInIndia(), startMonth)} branchCode={branchCode} />
    </>
  );
}
