import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { ClaimForm } from '@/features/claims/components/ClaimForm';
import { claimChoices } from '@/features/claims/queries';
import { requireUser } from '@/lib/auth/user';
import { requireOrgModule } from '@/lib/authz/can';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { todayInIndia } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.claims'))('new') };
}

export default async function NewClaimPage() {
  await requireUser('/claims/new');
  const { organization } = await requireOrgModule('finance');
  const locale = (await getLocale()) as Locale;
  const [choices, t, tc] = await Promise.all([claimChoices(organization.id, locale), getTranslations('finance.claims'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('mine'), href: '/claims' }]} title={t('new')} />
      <ClaimForm choices={choices} today={todayInIndia()} billAbove={rupees(choices.billAbove, locale)} />
    </>
  );
}
