import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { EntryForm } from '@/features/finance-entries/components/EntryForm';
import { entryChoices, getEntry } from '@/features/finance-entries/queries';
import { financeSettings } from '@/features/finance-setup/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { todayInIndia } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.entries'))('editTitle') };
}

export default async function EditEntryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/finance/entries/${id}/edit`);
  const me = await requirePermission('finance.entry.add');
  const [entry, choices, settings, locale, t, tf, tc] = await Promise.all([
    getEntry(me, id), entryChoices(me.organization.id), financeSettings(me.organization.id), getLocale(), getTranslations('finance.entries'), getTranslations('finance'), getTranslations('admin'),
  ]);
  if (!entry) notFound();
  // The entry page says why it is locked.
  if (entry.origin !== 'typed' || entry.status === 'exported') redirect(`/finance/entries/${id}`);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }, { label: t('title'), href: '/finance/entries' }]} title={t('editTitle')} />
      <EntryForm kind={entry.kind as 'expense' | 'income'} entry={entry} choices={choices} today={todayInIndia()} billAbove={rupees(settings.bill_needed_above, locale as Locale)} />
    </>
  );
}
