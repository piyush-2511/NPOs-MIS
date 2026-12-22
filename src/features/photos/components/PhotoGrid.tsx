'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { HouseIcon, ImageOffIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';
import type { PhotoView } from '../queries';

/** Says whether a photo may be used outside, and if not, why. */
export function UseBadge({ photo }: { photo: Pick<PhotoView, 'status' | 'consent' | 'children' | 'usable'> }) {
  const t = useTranslations('mkt.photo');
  if (photo.usable) return <Badge tone="ok">{t('ready')}</Badge>;
  if (photo.children) return <Badge tone="bad">{t('hasChildren')}</Badge>;
  if (photo.consent !== 'yes') return <Badge tone={photo.consent === 'no' ? 'bad' : 'warn'}>{t(`consent.${photo.consent}`)}</Badge>;
  return <Badge tone="info">{t(`statuses.${photo.status}`)}</Badge>;
}

/** Photos as cards. With `picked`, each has a tick box. */
export function PhotoGrid({ photos, activities, picked, onPick, empty, showStatus }: {
  photos: PhotoView[]; activities: { id: string; label: string }[]; picked?: Set<string>; onPick?: (id: string) => void; empty: string; showStatus?: boolean;
}) {
  const t = useTranslations('mkt.photo');
  const locale = useLocale() as Locale;
  if (!photos.length) return <p className="py-2 text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
      {photos.map((p) => {
        const place = p.place.split(',')[0]!;
        const activity = activities.find((a) => a.id === p.report.activity_type_id)?.label ?? '';
        const on = picked?.has(p.id);
        return (
          <li key={p.id} className={cn('relative overflow-hidden rounded-lg border border-border bg-card', on && 'outline-3 outline-green')}>
            {picked && onPick && (
              <label className="absolute top-1.5 left-1.5 z-10 grid size-10 cursor-pointer place-items-center rounded-md bg-black/60">
                <input type="checkbox" checked={on} onChange={() => onPick(p.id)} className="size-5 accent-primary" aria-label={t('tick', { place, date: formatDate(p.report.event_on, locale) })} />
              </label>
            )}
            {p.home_since && <span className="absolute top-1.5 right-1.5 z-10 grid size-8 place-items-center rounded-full bg-black/60 text-white" title={t('onHome')}><HouseIcon className="size-4" aria-hidden /><span className="sr-only">{t('onHome')}</span></span>}
            <Link href={`/marketing/photos/${p.id}`} className="block text-foreground no-underline hover:underline">
              {p.thumb
                // eslint-disable-next-line @next/next/no-img-element -- a private picture with a short address of its own
                ? <img src={p.thumb} alt={t('alt', { activity, place })} loading="lazy" className="aspect-[4/3] w-full bg-muted object-cover" />
                : <span className="grid aspect-[4/3] w-full place-items-center bg-muted text-muted-foreground"><ImageOffIcon className="size-6" aria-hidden /></span>}
              <span className="flex flex-col gap-1 p-2.5 text-sm">
                <b className="truncate">{place}</b>
                <span className="truncate text-xs text-muted-foreground">{[activity, formatDate(p.report.event_on, locale)].filter(Boolean).join(', ')}</span>
                <span>{showStatus && p.status !== 'approved' ? <Badge tone={p.status === 'rejected' ? 'bad' : p.status === 'waiting' ? 'warn' : 'neutral'}>{t(`statuses.${p.status}`)}</Badge> : <UseBadge photo={p} />}</span>
                {showStatus && p.reject_reason && <span className="text-xs text-bad-fg">{p.reject_reason}</span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
