import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { publicEnv } from '@/config/env';
import { PageHead } from '@/components/patterns/PageHead';
import { InviteDialog, UsernameDialog } from '@/features/staff/components/StaffDialogs';
import { StaffList } from '@/features/staff/components/StaffList';
import { staffPage } from '@/features/staff/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { formatDate } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.staff'))('title') };
}

export default async function UsersPage() {
  await requireUser('/admin/users');
  const me = await requirePermission('admin.users');
  const [{ staff, invitations, options }, t, locale] = await Promise.all([staffPage(me), getTranslations('admin'), getLocale()]);
  const loginUrl = `${publicEnv.NEXT_PUBLIC_APP_URL}/login`;
  return (
    <>
      <PageHead home={t('home')} trail={[{ label: t('crumb') }]} title={t('staff.title')} intro={t('staff.intro')}>
        <UsernameDialog options={options} loginUrl={loginUrl} />
        <InviteDialog options={options} />
      </PageHead>
      <StaffList
        staff={staff} invitations={invitations} options={options} loginUrl={loginUrl}
        expiry={Object.fromEntries(invitations.map((i) => [i.id, formatDate(i.expiresAt, locale === 'hi' ? 'hi' : 'en')]))}
      />
    </>
  );
}
