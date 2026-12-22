import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { employeeChoices } from '@/features/employees/queries';
import { InductionList } from '@/features/inductions/components/InductionViews';
import { listInductions } from '@/features/inductions/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.ind'))('title') };
}

export default async function InductionsPage({ searchParams }: { searchParams: Promise<{ start?: string }> }) {
  await requireUser('/hr/inductions');
  const me = await requirePermission('hr.employee.view');
  const [rows, choices, canEdit, { start }, t, tc] = await Promise.all([
    listInductions(me.organization.id), employeeChoices(me.organization.id, await getLocale()), can('hr.employee.edit'), searchParams, getTranslations('hr.ind'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')} />
      <InductionList rows={rows} types={choices.form.types} branches={choices.branches} canEdit={canEdit} today={todayIST()} start={start === '1'} />
    </>
  );
}
