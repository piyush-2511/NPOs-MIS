import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { RegisterTable } from '@/features/attendance/components/AttendanceViews';
import { register } from '@/features/attendance/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { isMonth } from '@/lib/hr/calendar';
import { supabaseServer } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.att'))('register') };
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ month?: string; branch?: string }> }) {
  await requireUser('/hr/attendance/register');
  const me = await requirePermission('hr.attendance');
  const sp = await searchParams;
  const today = todayIST();
  const month = isMonth(sp.month) ? sp.month : today.slice(0, 7);
  const branches = await (await supabaseServer()).from('branches').select('id, name').eq('organization_id', me.organization.id).order('name');
  if (branches.error) throw branches.error;
  const branch = branches.data.find((b) => b.id === sp.branch)?.id;
  const [r, t, tc] = await Promise.all([register(me.organization.id, month, today, branch), getTranslations('hr.att'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/hr/attendance' }]} title={t('register')} />
      <RegisterTable {...r} month={month} title={t('register')} branches={branches.data} branch={branch} />
    </>
  );
}
