'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ArchiveIcon, BabyIcon, CalendarPlusIcon, CheckSquareIcon, ImageIcon, NotebookPenIcon, SparklesIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/patterns/EmptyState';
import { useCan } from '@/hooks/useCan';
import { formatDate } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';
import { archivePhotosAction } from '../actions';
import type { GalleryPhoto, ListItem } from '../queries';
import { AttachToActivity } from './AttachToActivity';
import { DownloadDialog } from './DownloadDialog';

/** Thumbnail grid with multi-select and actions: download, attach to activity, (calendar, story with Marketing), archive. */
export function PhotoGrid({ photos, types, page, hasMore }: { photos: GalleryPhoto[]; types: ListItem[]; page: number; hasMore: boolean }) {
  const t = useTranslations('media');
  const hi = useLocale() === 'hi';
  const lc = hi ? 'hi' : 'en';
  const router = useRouter();
  const canDownload = useCan('media.download');
  const canReview = useCan('media.review');
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [pending, start] = useTransition();
  const type = new Map(types.map((x) => [x.key, x]));
  const ids = [...picked];
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  if (!photos.length) return <EmptyState icon={ImageIcon} title={t('gallery.emptyTitle')} body={t('gallery.emptyBody')} />;
  return (
    <div className="flex flex-col gap-3">
      <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 rounded-xl bg-card p-2 shadow-sm">
        <Button variant="ghost" onClick={() => setPicked(picked.size === photos.length ? new Set() : new Set(photos.map((p) => p.id)))}>
          <CheckSquareIcon aria-hidden /> {picked.size === photos.length ? t('gallery.clear') : t('gallery.selectAll')}
        </Button>
        <span className="text-sm text-muted-foreground" aria-live="polite">
          {t('gallery.selected', { n: picked.size })}
        </span>
        <span className="flex-1" />
        {canDownload && <DownloadDialog photoIds={ids} />}
        <AttachToActivity photoIds={ids} />
        <Button variant="outline" disabled title={t('gallery.marketingSoon')}>
          <CalendarPlusIcon aria-hidden /> {t('gallery.toCalendar')}
        </Button>
        <Button variant="outline" disabled title={t('gallery.marketingSoon')}>
          <NotebookPenIcon aria-hidden /> {t('gallery.toStory')}
        </Button>
        {canReview && (
          <Button
            variant="ghost"
            disabled={!picked.size || pending}
            onClick={() =>
              start(async () => {
                if (!window.confirm(t('gallery.archiveConfirm', { n: picked.size }))) return;
                const res = await archivePhotosAction({ photoIds: ids });
                if (!res.ok) return void toast.error(t(`errors.${res.error}`));
                setPicked(new Set());
                router.refresh();
              })
            }
          >
            <ArchiveIcon aria-hidden /> {t('gallery.archive')}
          </Button>
        )}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
        {photos.map((p) => {
          const ty = type.get(p.activityType);
          const on = picked.has(p.id);
          return (
            <li key={p.id} className={cn('group relative overflow-hidden rounded-xl bg-card shadow-sm', on && 'ring-4 ring-primary')}>
              <label className="absolute left-2 top-2 z-10 grid size-9 place-items-center rounded-lg bg-card/90">
                <input type="checkbox" className="size-5" checked={on} onChange={() => toggle(p.id)} aria-label={t('gallery.select', { date: formatDate(p.reportDate, lc) })} />
              </label>
              <Link href={`/media/photos/${p.id}`} className="block no-underline">
                {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL via /api/files */}
                <img src={`/api/files/${p.thumbFileId}`} alt={p.caption ?? p.headline ?? t('gallery.photoOf', { place: p.placePath.split(' › ').pop() ?? '' })} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                <div className="flex flex-col gap-1 p-2 text-xs text-foreground">
                  <span className="line-clamp-2 font-medium">{p.headline ?? p.caption ?? p.placePath.split(' › ').slice(-2).join(' › ')}</span>
                  <span className="flex flex-wrap items-center gap-1 text-muted-foreground">
                    {ty && <span className="size-2 rounded-full" style={{ background: ty.color }} aria-hidden />}
                    {ty ? (hi && ty.nameHi) || ty.nameEn : p.activityType} · {formatDate(p.reportDate, lc)}
                  </span>
                  <span className="flex flex-wrap gap-1">
                    <span className={cn('rounded px-1.5 py-0.5', p.consent === 'yes' ? 'bg-ok-bg text-ok-fg' : p.consent === 'no' ? 'bg-bad-bg text-bad-fg' : 'bg-warn-bg text-warn-fg')}>
                      {t(`consent.short.${p.consent}`)}
                    </span>
                    {p.childrenPresent && (
                      <span className="inline-flex items-center gap-1 rounded bg-info-bg px-1.5 py-0.5 text-info-fg">
                        <BabyIcon className="size-3" aria-hidden /> {t('consent.childrenShort')}
                      </span>
                    )}
                    {p.aiStatus === 'accepted' && (
                      <span className="inline-flex items-center gap-1 rounded bg-secondary px-1.5 py-0.5">
                        <SparklesIcon className="size-3" aria-hidden /> {t('gallery.improved')}
                      </span>
                    )}
                    {!p.used && <span className="rounded bg-secondary px-1.5 py-0.5">{t('gallery.unusedShort')}</span>}
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      <nav className="flex justify-between" aria-label={t('gallery.pages')}>
        {page > 1 ? <Link href={`?page=${page - 1}`}>{t('gallery.prev')}</Link> : <span />}
        {hasMore && <Link href={`?page=${page + 1}`}>{t('gallery.next')}</Link>}
      </nav>
    </div>
  );
}
