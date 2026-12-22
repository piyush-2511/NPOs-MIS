'use client';

import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { PlaceLevelKey } from '@/lib/places/normalize';
import { suggestPlaceAction } from '../actions';
import { NameWarning } from './NameWarning';

/** A place missing from the directory: staff suggest it under its parent; an admin approves or merges it later. */
export function SuggestPlace({
  parent,
  level,
  siblings,
  onPick,
}: {
  parent: { id: string; path: string };
  level: Exclude<PlaceLevelKey, 'state'>;
  siblings: { id: string; name: string; name_hi?: string | null; path?: string }[];
  onPick: (p: { id: string; name: string }) => void;
}) {
  const t = useTranslations('places');
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="link" className="h-auto min-h-11 px-0">
          {t('suggest.open', { level: t(`levels.${level}`) })}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={t('close')}>
        <DialogHeader>
          <DialogTitle>{t('suggest.title', { level: t(`levels.${level}`) })}</DialogTitle>
          <DialogDescription>{t('suggest.intro', { parent: parent.path })}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              const res = await suggestPlaceAction({ parentId: parent.id, level, name, nameHi: fd.get('nameHi'), note: fd.get('note') });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('suggest.sent'));
              setOpen(false);
              setName('');
            })
          }
        >
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t(`errors.${error}`)}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sg-name">{t('suggest.name')}</Label>
            <Input id="sg-name" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} />
          </div>
          <NameWarning
            typed={name}
            siblings={siblings}
            onUse={(p) => {
              onPick({ id: p.id, name: p.name });
              setOpen(false);
            }}
          />
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sg-hi">{t('suggest.nameHi')}</Label>
            <Input id="sg-hi" name="nameHi" lang="hi" maxLength={120} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sg-note">{t('suggest.note')}</Label>
            <Input id="sg-note" name="note" maxLength={300} />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={pending || name.trim().length < 2}>
              {t('suggest.send')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
