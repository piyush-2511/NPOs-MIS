import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { EntryForm } from '@/features/finance-entries/components/EntryForm';
import { entryChoices } from '@/features/finance-entries/queries';
import { financeSettings } from '@/features/finance-setup/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { todayInIndia } from '@/lib/i18n/format';

type Props = { searchParams: Promise<{ kind?: string }> };
const kindOf = async (p: Props['searchParams']) => ((await p).kind === 'income' ? 'income' : 'expense');

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return { title: (await getTranslations('finance.entries'))(`record.${await kindOf(searchParams)}`) };
}

export default async function NewEntryPage({ searchParams }: Props) {
  await requireUser('/finance/entries/new');
  const { organization } = await requirePermission('finance.entry.add');
  const kind = await kindOf(searchParams);
  const [choices, settings, locale, t, tf, tc] = await Promise.all([
    entryChoices(organization.id), financeSettings(organization.id), getLocale(), getTranslations('finance.entries'), getTranslations('finance'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }, { label: t('title'), href: '/finance/entries' }]} title={t(`record.${kind}`)} />
      <EntryForm key={kind} kind={kind} choices={choices} today={todayInIndia()} billAbove={rupees(settings.bill_needed_above, locale as Locale)} />
    </>
  );
}
