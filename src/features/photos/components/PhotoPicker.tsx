'use client';

import { useEffect, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { ImagePlusIcon, TriangleAlertIcon, XIcon } from 'lucide-react';
import { FieldError, SelectField, TextField } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { pickPhotosAction } from '../actions';
import type { PickPhoto } from '../queries';

const MAX = 20;

/** Chooses photos for a post or story. Offers only photos that may be used; the database checks this again. */
export function PhotoPicker({ start, programs, error, readOnly, onChange }: { start: PickPhoto[]; programs: { id: string; name: string }[]; error?: string; readOnly?: boolean; onChange: (ids: string[]) => void }) {
  const t = useTranslations('mkt.pick');
  const [list, setList] = useState(start);
  const [open, setOpen] = useState(false);
  const change = (next: PickPhoto[]) => { setList(next); onChange(next.map((p) => p.id)); };
  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{t('rule')}</p>
      {list.some((p) => !p.usable) && <p role="alert" className="flex items-start gap-2 rounded-md bg-bad-bg px-3 py-2 text-sm text-bad-fg"><TriangleAlertIcon className="mt-0.5 size-4 shrink-0" aria-hidden /> {t('notUsable')}</p>}
      {list.length > 0 && (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
          {list.map((p) => (
            <li key={p.id} className={cn('relative overflow-hidden rounded-md border border-border', !p.usable && 'outline-3 outline-destructive')}>
              <Picture photo={p} />
              {!readOnly && <button type="button" aria-label={t('remove', { name: p.label })} onClick={() => change(list.filter((x) => x.id !== p.id))} className="absolute top-1 right-1 grid size-8 place-items-center rounded-full bg-black/70 text-white"><XIcon className="size-4" aria-hidden /></button>}
            </li>
          ))}
        </ul>
      )}
      {!readOnly && <div><Button type="button" variant="quiet" onClick={() => setOpen(true)}><ImagePlusIcon aria-hidden /> {t('choose')}</Button></div>}
      <FieldError code={error} />
      {open && <PickDialog chosen={list} programs={programs} onClose={() => setOpen(false)} onDone={(l) => { change(l); setOpen(false); }} />}
    </div>
  );
}

function Picture({ photo }: { photo: PickPhoto }) {
  return (
    <>
      {photo.thumb
        // eslint-disable-next-line @next/next/no-img-element -- a private picture with a short address of its own
        ? <img src={photo.thumb} alt="" loading="lazy" className="aspect-square w-full bg-muted object-cover" />
        : <span className="block aspect-square w-full bg-muted" />}
      <span className="block truncate px-1.5 py-1 text-xs">{photo.label}</span>
    </>
  );
}

function PickDialog({ chosen, programs, onClose, onDone }: { chosen: PickPhoto[]; programs: { id: string; name: string }[]; onClose: () => void; onDone: (l: PickPhoto[]) => void }) {
  const t = useTranslations('mkt.pick');
  const tc = useTranslations('admin');
  const [picked, setPicked] = useState(chosen);
  const [q, setQ] = useState('');
  const [program, setProgram] = useState('');
  const [page, setPage] = useState(1);
  const [found, setFound] = useState<{ photos: PickPhoto[]; more: boolean }>({ photos: [], more: false });
  const [failed, setFailed] = useState(false);
  const [pending, go] = useTransition();
  useEffect(() => {
    let live = true;
    const timer = setTimeout(() => go(async () => {
      const res = await pickPhotosAction({ q, program_id: program, page });
      if (!live) return;
      setFailed(!res.ok);
      if (res.ok) setFound((f) => ({ photos: page === 1 ? res.data.photos : [...f.photos, ...res.data.photos.filter((p) => !f.photos.some((x) => x.id === p.id))], more: res.data.more }));
    }), q ? 300 : 0);
    return () => { live = false; clearTimeout(timer); };
  }, [q, program, page]);
  const flip = (p: PickPhoto) => setPicked((l) => (l.some((x) => x.id === p.id) ? l.filter((x) => x.id !== p.id) : l.length < MAX ? [...l, p] : l));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent closeLabel={tc('close')} className="sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{t('choose')}</DialogTitle>
          <DialogDescription>{t('rule')}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField name="pick_q" label={t('village')} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <SelectField name="pick_program" label={t('program')} options={programs.map((p) => ({ value: p.id, label: p.name }))} empty={t('allPrograms')} value={program} onChange={(e) => { setProgram(e.target.value); setPage(1); }} />
        </div>
        <div className="max-h-[50vh] overflow-y-auto" aria-busy={pending}>
          {!found.photos.length && <p className="py-4 text-sm text-muted-foreground">{pending ? t('loading') : failed ? t('failed') : t('none')}</p>}
          <ul className="grid grid-cols-3 gap-2 p-1 sm:grid-cols-5">
            {found.photos.map((p) => {
              const on = picked.some((x) => x.id === p.id);
              return <li key={p.id}><button type="button" aria-pressed={on} onClick={() => flip(p)} aria-label={p.label} className={cn('block w-full overflow-hidden rounded-md border border-border text-left', on && 'outline-3 outline-green')}><Picture photo={p} /></button></li>;
            })}
          </ul>
          {found.more && <Button type="button" variant="quiet" disabled={pending} onClick={() => setPage(page + 1)}>{t('more')}</Button>}
        </div>
        <DialogFooter>
          <Button type="button" variant="destructive" onClick={onClose}>{tc('cancel')}</Button>
          <Button type="button" onClick={() => onDone(picked)}>{t('use', { n: picked.length })}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
