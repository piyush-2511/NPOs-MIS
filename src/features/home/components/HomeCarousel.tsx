'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { HomePhoto } from '@/features/photos/queries';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';

/** The pictures that Marketing chose for Home. They move by themselves, unless the person prefers less movement. */
export function HomeCarousel({ photos, programLinks }: { photos: HomePhoto[]; programLinks: boolean }) {
  const t = useTranslations('mkt.home');
  const locale = useLocale() as Locale;
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  // The pictures wait while the person looks at one or uses the buttons.
  const [resting, setResting] = useState(false);
  useEffect(() => { queueMicrotask(() => setPlaying(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)); }, []);
  useEffect(() => {
    if (!playing || resting || photos.length < 2) return;
    const timer = setInterval(() => setAt((i) => (i + 1) % photos.length), 7000);
    return () => clearInterval(timer);
  }, [playing, resting, photos.length]);
  const show = photos[at % photos.length];
  if (!show) return null;
  const go = (i: number) => { setPlaying(false); setAt((i + photos.length) % photos.length); };
  return (
    <section aria-roledescription="carousel" aria-label={t('title')} className="relative overflow-hidden rounded-lg bg-bar text-white shadow-sm" onMouseEnter={() => setResting(true)} onMouseLeave={() => setResting(false)} onFocus={() => setResting(true)} onBlur={() => setResting(false)}>
      <div className="relative h-72 sm:h-96" role="group" aria-roledescription="slide" aria-label={t('slide', { n: (at % photos.length) + 1, total: photos.length })}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a private picture with a short address of its own */}
        <img key={show.id} src={show.src} alt={show.title} className="absolute inset-0 size-full object-cover" />
        <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/40 to-transparent" />
        <div className={cn('absolute inset-x-0 bottom-0 flex flex-col gap-1 p-5 sm:p-7', photos.length > 1 && 'pb-16 sm:pb-16')}>
          <h2 className="text-xl font-bold sm:text-2xl">{show.title}</h2>
          <p className="line-clamp-2 max-w-2xl text-sm sm:text-base">{show.text}</p>
          <p className="text-xs text-white/80">{[show.place, formatDate(show.on, locale)].filter(Boolean).join(', ')}</p>
          {programLinks && <div className="mt-1"><Button asChild size="sm" variant="quiet"><Link href={`/program/programs/${show.program_id}`} className="no-underline">{t('program')}</Link></Button></div>}
        </div>
      </div>
      {photos.length > 1 && (
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 p-2">
          <Control label={t('previous')} onClick={() => go(at - 1)}><ChevronLeftIcon className="size-5" aria-hidden /></Control>
          {photos.map((p, i) => <button key={p.id} type="button" aria-label={t('open', { n: i + 1, title: p.title })} aria-current={i === at % photos.length || undefined} onClick={() => go(i)} className="grid size-7 place-items-center"><span className={cn('size-2.5 rounded-full border border-white', i === at % photos.length && 'bg-white')} /></button>)}
          <Control label={t('next')} onClick={() => go(at + 1)}><ChevronRightIcon className="size-5" aria-hidden /></Control>
          <Control label={playing ? t('pause') : t('play')} onClick={() => setPlaying(!playing)}>{playing ? <PauseIcon className="size-4" aria-hidden /> : <PlayIcon className="size-4" aria-hidden />}</Control>
        </div>
      )}
    </section>
  );
}

function Control({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} onClick={onClick} className="grid size-10 place-items-center rounded-full hover:bg-white/20">{children}</button>;
}
