import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { HBars } from '@/components/patterns/HBars';
import { KpiCards } from '@/components/patterns/KpiCards';
import { Card, CardBar } from '@/components/ui/card';
import { StorageNotice } from '@/features/media-storage/components/StorageNotice';
import { StorageSettings, TrashCard } from '@/features/media-storage/components/StorageViews';
import { storageByProgram, storageState } from '@/features/media-storage/queries';
import { photoChoices, trashedPhotos } from '@/features/photos/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { fileSize } from '@/lib/files/size';
import type { Locale } from '@/lib/i18n/config';
import { formatNumber } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.storage'))('title') };
}

export default async function StoragePage() {
  await requireUser('/marketing/storage');
  const me = await requirePermission('marketing.storage');
  const org = me.organization.id;
  const locale = (await getLocale()) as Locale;
  const [state, detail, trash, choices, edit, t, tc] = await Promise.all([storageState(org), storageByProgram(org), trashedPhotos(org), photoChoices(org, locale), can('marketing.photo.edit'), getTranslations('mkt.storage'), getTranslations('admin')]);
  const max = Math.max(1, ...detail.programs.map((p) => p.bytes));
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <StorageNotice state={state} />
      <KpiCards items={[{ label: t('used'), value: fileSize(state.used) }, { label: t('limit'), value: fileSize(state.limit) }, { label: t('photos'), value: formatNumber(detail.photos, locale) }, { label: t('inTrash'), value: formatNumber(trash.length, locale) }]} />
      <Card>
        <CardBar>{t('space')}</CardBar>
        <HBars items={[{ id: 'all', label: t('allFiles'), value: t('ofLimit', { used: fileSize(state.used), limit: fileSize(state.limit) }), percent: state.percent, over: state.full }]} />
        <p className="text-sm text-muted-foreground">{t('rule', { warn: state.warnAt, stop: state.stopAt })}</p>
      </Card>
      <Card>
        <CardBar>{t('byProgram')}</CardBar>
        {detail.programs.length ? <HBars items={detail.programs.map((p) => ({ id: p.program_id, label: p.name, value: fileSize(p.bytes), note: t('nPhotos', { n: p.photos }), percent: (p.bytes / max) * 100 }))} /> : <p className="text-sm text-muted-foreground">{t('noPhotos')}</p>}
      </Card>
      <TrashCard photos={trash} activities={choices.activities} days={detail.settings.trash_days} canRestore={edit} />
      <StorageSettings warn={detail.settings.warn_percent} days={detail.settings.trash_days} />
    </>
  );
}
