import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import Link from 'next/link';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Button } from '@/components/ui/button';
import { Gallery } from '@/features/photos/components/Gallery';
import { gallery, GALLERY_FILTERS, photoChoices } from '@/features/photos/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.gallery'))('title') };
}

export default async function GalleryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/marketing/gallery');
  const me = await requirePermission('marketing.photo.view');
  const q = { ...parseListQuery(await searchParams, { filters: GALLERY_FILTERS, sorts: [] }), size: 48 };
  const [choices, list, upload, download, edit, t, tc] = await Promise.all([
    photoChoices(me.organization.id, await getLocale()), gallery(me, q), can('marketing.photo.upload'), can('marketing.photo.download'), can('marketing.photo.edit'), getTranslations('mkt.gallery'), getTranslations('admin')]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')}>
        {upload && <Button asChild><Link href="/marketing/upload" className="no-underline">{t('upload')}</Link></Button>}
      </PageHead>
      <SearchForm
        fields={[
          { param: 'q', label: t('village'), type: 'text' }, { param: 'f_program_id', label: t('program'), type: 'select', options: choices.programs.map((p) => ({ value: p.id, label: p.name })) },
          { param: 'f_activity', label: t('activity'), type: 'select', options: choices.activities.map((a) => ({ value: a.id, label: a.label })) },
          { param: 'f_use', label: t('use'), type: 'select', options: [{ value: 'ready', label: t('ready') }, { value: 'not', label: t('notReady') }] },
          { param: 'f_on_from', label: t('from'), type: 'date', advanced: true }, { param: 'f_on_to', label: t('to'), type: 'date', advanced: true },
          { param: 'f_rating', label: t('rating'), type: 'select', options: [5, 4, 3, 2].map((n) => ({ value: String(n), label: t('atLeast', { n }) })), advanced: true },
        ]}
      />
      <Gallery photos={list.rows} total={list.total} page={q.page} pageSize={q.size} programs={choices.programs} activities={choices.activities} can={{ download, edit }} />
    </>
  );
}
