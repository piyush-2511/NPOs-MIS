import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { HolidayList } from '@/features/leave/components/SetupViews';
import { holidaysBetween } from '@/features/leave/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { supabaseServer } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.holiday'))('title') };
}

export default async function HolidaysPage() {
  await requireUser('/hr/holidays');
  const me = await requirePermission('hr.employee.view');
  const today = todayIST();
  const year = Number(today.slice(0, 4));
  const [rows, branches, canEdit, t, tc] = await Promise.all([
    holidaysBetween(me.organization.id, `${year - 1}-01-01`, `${year + 2}-12-31`), (await supabaseServer()).from('branches').select('id, name, active').eq('organization_id', me.organization.id).order('name'), can('hr.setup'), getTranslations('hr.holiday'), getTranslations('admin')]);
  if (branches.error) throw branches.error;
  const past = rows.filter((h) => h.day < today).reverse();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')} />
      <HolidayList rows={rows.filter((h) => h.day >= today)} branches={branches.data} canEdit={canEdit} today={today} title={t('coming')} />
      {past.length > 0 && <HolidayList rows={past} branches={branches.data} canEdit={false} today={today} title={t('past')} />}
    </>
  );
}
