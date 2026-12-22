import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Button } from '@/components/ui/button';
import { DaySheet } from '@/features/attendance/components/AttendanceViews';
import { attendanceDay } from '@/features/attendance/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { dayOff, isDay } from '@/lib/hr/calendar';
import { localName } from '@/lib/i18n/label';
import { listValues } from '@/lib/org/lists';
import { supabaseServer } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.att'))('title') };
}

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  await requireUser('/hr/attendance');
  const me = await requirePermission('hr.attendance');
  const today = todayIST();
  const sp = await searchParams;
  const day = isDay(sp.day) && sp.day <= today ? sp.day : today;
  const locale = await getLocale();
  const [d, { designation }, branches, t, tc] = await Promise.all([
    attendanceDay(me.organization.id, day), listValues(me.organization.id, ['designation'], locale), (await supabaseServer()).from('branches').select('id, name').eq('organization_id', me.organization.id), getTranslations('hr.att'), getTranslations('admin')]);
  if (branches.error) throw branches.error;
  const people = d.people.map((p) => {
    const off = dayOff(day, p.branch_id, d.holidays, d.weeklyOff);
    const leave = d.leave.find((l) => l.employee_id === p.id && (l.every_day || !off));
    return { id: p.id, name: p.name, code: p.code, job: designation.find((x) => x.id === p.designation_id)?.label ?? '', branch: branches.data.find((b) => b.id === p.branch_id)?.name ?? '', off, leave: leave ? (leave.half_day ? 'half' as const : 'leave' as const) : null };
  });
  const note = d.holidays.length ? t('holidayNote', { name: d.holidays.map((h) => localName(locale, h.name, h.name_hi)).join(', ') }) : people.length > 0 && people.every((p) => p.off === 'weekly') ? t('weeklyNote') : null;
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} intro={t('intro')}><Button asChild variant="quiet"><Link href={`/hr/attendance/register?month=${day.slice(0, 7)}`} className="no-underline">{t('register')}</Link></Button></PageHead>
      {/* A new key after a save starts from the saved marks again. */}
      <DaySheet key={`${day}${JSON.stringify(d.marks)}`} day={day} today={today} people={people} saved={d.marks} note={note} />
    </>
  );
}
