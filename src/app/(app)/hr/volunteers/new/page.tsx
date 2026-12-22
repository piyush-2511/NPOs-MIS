import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { VolunteerForm } from '@/features/volunteers/components/VolunteerViews';
import { volunteerChoices } from '@/features/volunteers/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.vol'))('add') };
}

export default async function NewVolunteerPage() {
  await requireUser('/hr/volunteers/new');
  const me = await requirePermission('hr.volunteer.edit');
  const [choices, t, tc] = await Promise.all([volunteerChoices(me.organization.id, await getLocale()), getTranslations('hr.vol'), getTranslations('admin')]);
  const branches = choices.branches.filter((b) => b.active);
  const known: Record<string, string | undefined> = { registered_on: todayIST(), status_id: choices.statuses.find((s) => s.active)?.id, branch_id: branches.length === 1 ? branches[0]!.id : undefined };
  // The keys of the form are the admin's; only the columns behind them are fixed.
  const values = Object.fromEntries(choices.form.sections.flatMap((s) => s.fields).filter((f) => f.core).map((f) => [f.key, known[f.core!]]));
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/hr/volunteers' }]} title={t('add')} />
      <VolunteerForm choices={choices} defaults={values} />
    </>
  );
}
