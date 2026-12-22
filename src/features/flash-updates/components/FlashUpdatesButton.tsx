'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { MegaphoneIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { formatDate } from '@/lib/i18n/format';
import type { Locale } from '@/lib/i18n/config';
import { readFlashUpdatesAction } from '../actions';
import type { BoardUpdate } from '../queries';

/** The updates icon in the top bar. The red number counts the updates this person has not opened yet. */
export function FlashUpdatesButton({ updates, canManage }: { updates: BoardUpdate[]; canManage: boolean }) {
  const t = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const waiting = updates.filter((u) => u.isNew && !seen.includes(u.id));

  function change(o: boolean) {
    setOpen(o);
    if (!o || !waiting.length) return;
    setSeen(updates.map((u) => u.id));
    void readFlashUpdatesAction({});
  }
  return (
    <>
      <Button variant="ghost" size="icon" className="relative shrink-0" onClick={() => change(true)} aria-label={waiting.length ? t('flash.openNew', { n: waiting.length }) : t('flash.title')}>
        <MegaphoneIcon className="size-5" aria-hidden />
        {waiting.length > 0 && (
          <span aria-hidden className="absolute right-0.5 top-0.5 min-w-[18px] rounded-full bg-danger px-1 text-center text-[11px] font-bold leading-[18px] text-white">
            {waiting.length > 9 ? '9+' : waiting.length}
          </span>
        )}
      </Button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent closeLabel={t('close')}>
          <DialogHeader>
            <DialogTitle>{t('flash.title')}</DialogTitle>
            <DialogDescription className="sr-only">{t('flash.boardIntro')}</DialogDescription>
          </DialogHeader>
          {updates.length ? (
            <ul className="flex flex-col divide-y divide-border">
              {updates.map((u) => (
                <li key={u.id} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-2 font-semibold">{u.name} {u.isNew && <Badge tone="bad">{t('flash.new')}</Badge>}</div>
                  <p className="whitespace-pre-line break-words text-sm">{u.description}</p>
                  <p className="text-xs text-muted-foreground">{t('flash.dates', { from: formatDate(u.startsOn, locale), to: formatDate(u.endsOn, locale) })}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-center text-muted-foreground">{t('flash.none')}</p>
          )}
          {canManage && (
            <DialogFooter>
              <Button asChild variant="quiet"><Link href="/admin/flash-updates" className="no-underline" onClick={() => setOpen(false)}>{t('flash.all')}</Link></Button>
              <Button asChild><Link href="/admin/flash-updates?add=1" className="no-underline" onClick={() => setOpen(false)}>{t('flash.add')}</Link></Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
