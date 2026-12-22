'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { HomePhoto } from '@/features/photos/queries';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';
import villageDark from '../art/village-dark.svg';
import village from '../art/village.svg';

/** The first picture: what the whole NGO has done so far, over a drawing of a village. */
type Totals = { ngo: string; numbers: { value: string; label: string }[] };

/**
 * First the totals of the NGO, then the pictures that Marketing chose for Home. Those are approved, with consent and without
 * children: the database refuses any other. They move by themselves, unless the person prefers less movement.
 */
export function ImpactCarousel({ totals, photos, programLinks }: { totals: Totals | null; photos: HomePhoto[]; programLinks: boolean }) {
  const t = useTranslations('mkt.home');
  const slides = [...(totals ? [{ id: 'totals', title: t('together'), photo: null }] : []), ...photos.map((p) => ({ id: p.id, title: p.title, photo: p }))];
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(false);
  // The pictures wait while the person looks at one or uses the buttons.
  const [resting, setResting] = useState(false);
  useEffect(() => { queueMicrotask(() => setPlaying(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)); }, []);
  useEffect(() => {
    if (!playing || resting || slides.length < 2) return;
    const timer = setInterval(() => setAt((i) => (i + 1) % slides.length), 7000);
    return () => clearInterval(timer);
  }, [playing, resting, slides.length]);
  const show = slides[at % slides.length];
  if (!show) return null;
  const go = (i: number) => { setPlaying(false); setAt((i + slides.length) % slides.length); };
  return (
    <section aria-roledescription="carousel" aria-label={t('title')} className="relative overflow-hidden rounded-lg bg-bar text-white shadow-sm" onMouseEnter={() => setResting(true)} onMouseLeave={() => setResting(false)} onFocus={() => setResting(true)} onBlur={() => setResting(false)}>
      <div className="relative h-72 sm:h-96" role="group" aria-roledescription="slide" aria-label={t('slide', { n: (at % slides.length) + 1, total: slides.length })}>
        {show.photo ? <PhotoSlide photo={show.photo} link={programLinks} low={slides.length > 1} /> : totals && <TotalsSlide {...totals} title={show.title} />}
      </div>
      {slides.length > 1 && (
        <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1 p-2">
          <Control label={t('previous')} onClick={() => go(at - 1)}><ChevronLeftIcon className="size-5" aria-hidden /></Control>
          {slides.map((p, i) => <button key={p.id} type="button" aria-label={t('open', { n: i + 1, title: p.title })} aria-current={i === at % slides.length || undefined} onClick={() => go(i)} className="grid size-7 place-items-center"><span className={cn('size-2.5 rounded-full border border-white', i === at % slides.length && 'bg-white')} /></button>)}
          <Control label={t('next')} onClick={() => go(at + 1)}><ChevronRightIcon className="size-5" aria-hidden /></Control>
          <Control label={playing ? t('pause') : t('play')} onClick={() => setPlaying(!playing)}>{playing ? <PauseIcon className="size-4" aria-hidden /> : <PlayIcon className="size-4" aria-hidden />}</Control>
        </div>
      )}
    </section>
  );
}

function TotalsSlide({ ngo, numbers, title }: Totals & { title: string }) {
  return (
    <>
      <Image src={village} alt="" fill unoptimized priority className="object-cover object-bottom dark:hidden" />
      <Image src={villageDark} alt="" fill unoptimized className="hidden object-cover object-bottom dark:block" />
      <div className="absolute inset-x-0 top-0 flex flex-col gap-1 p-5 text-[#062746] sm:p-7 dark:text-white">
        <h2 className="text-2xl leading-tight font-bold sm:text-4xl">{title}</h2>
        <p className="text-sm sm:text-base">{ngo}</p>
        <dl className="mt-2 flex flex-wrap gap-x-7 gap-y-2">
          {numbers.map((n) => <div key={n.label} className="flex flex-col-reverse"><dt className="text-xs sm:text-sm">{n.label}</dt><dd className="text-2xl font-bold sm:text-3xl">{n.value}</dd></div>)}
        </dl>
      </div>
    </>
  );
}

function PhotoSlide({ photo, link, low }: { photo: HomePhoto; link: boolean; low: boolean }) {
  const t = useTranslations('mkt.home');
  const locale = useLocale() as Locale;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- a private picture with a short address of its own */}
      <img key={photo.id} src={photo.src} alt={photo.title} className="absolute inset-0 size-full object-cover" />
      <div className="absolute inset-0 bg-linear-to-t from-black/85 via-black/40 to-transparent" />
      <div className={cn('absolute inset-x-0 bottom-0 flex flex-col gap-1 p-5 sm:p-7', low && 'pb-16 sm:pb-16')}>
        <h2 className="text-xl font-bold sm:text-2xl">{photo.title}</h2>
        <p className="line-clamp-2 max-w-2xl text-sm sm:text-base">{photo.text}</p>
        <p className="text-xs text-white/80">{[photo.place, formatDate(photo.on, locale)].filter(Boolean).join(', ')}</p>
        {link && <div className="mt-1"><Button asChild size="sm" variant="quiet"><Link href={`/program/programs/${photo.program_id}`} className="no-underline">{t('program')}</Link></Button></div>}
      </div>
    </>
  );
}

function Control({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-label={label} onClick={onClick} className="grid size-10 place-items-center rounded-full hover:bg-white/20">{children}</button>;
}
