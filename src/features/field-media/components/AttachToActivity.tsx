'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { LinkIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { formatDate } from '@/lib/i18n/format';
import { linkToActivityAction, searchActivitiesAction } from '../actions';

/** Attach photos to an activity as evidence; the activity page then shows them. */
export function AttachToActivity({ photoIds, programId, trigger }: { photoIds: string[]; programId?: string; trigger?: React.ReactNode }) {
  const t = useTranslations('media');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<{ id: string; name: string; date: string; program: string }[]>([]);
  const [pending, start] = useTransition();
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(async () => {
      const res = await searchActivitiesAction({ q, programId });
      setRows(res.ok ? res.data : []);
    }, 250);
    return () => clearTimeout(id);
  }, [q, open, programId]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" disabled={!photoIds.length}>
            <LinkIcon aria-hidden /> {t('attach.button')}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent closeLabel={t('close')}>
        <DialogHeader>
          <DialogTitle>{t('attach.title')}</DialogTitle>
          <DialogDescription>{t('attach.intro', { n: photoIds.length })}</DialogDescription>
        </DialogHeader>
        <Input aria-label={t('attach.search')} placeholder={t('attach.search')} value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="flex max-h-80 flex-col divide-y divide-border overflow-y-auto">
          {rows.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                disabled={pending}
                className="flex min-h-12 w-full flex-col px-2 py-2 text-left text-sm hover:bg-secondary"
                onClick={() =>
                  start(async () => {
                    const res = await linkToActivityAction({ photoIds, activityId: a.id });
                    if (!res.ok) return void toast.error(t(`errors.${res.error}`));
                    toast.success(t('attach.done', { name: a.name }));
                    setOpen(false);
                    router.refresh();
                  })
                }
              >
                <span className="font-medium">{a.name}</span>
                <span className="text-xs text-muted-foreground">
                  {formatDate(a.date, lc)} · {a.program}
                </span>
              </button>
            </li>
          ))}
          {rows.length === 0 && <li className="py-3 text-sm text-muted-foreground">{t('attach.none')}</li>}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
