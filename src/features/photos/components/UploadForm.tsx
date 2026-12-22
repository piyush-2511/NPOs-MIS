'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CloudOffIcon, CloudUploadIcon, RefreshCwIcon, Trash2Icon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { CheckField, FieldError, Form, FormGrid, FormSection, SelectField, TextField } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { compressPhoto } from '@/lib/media/compress';
import type { QueuedPhoto } from '@/lib/media/upload-queue';
import { knownPhotosAction } from '../actions';
import type { PhotoChoices } from '../queries';
import { CONSENT, MAX_PHOTOS, reportSchema } from '../schema';
import { ReportFields } from './ReportFields';
import { useUploadQueue } from './useUploadQueue';

type Pick = { key: string; file: File; url: string };

async function sha256(file: File): Promise<string | null> {
  if (!crypto.subtle) return null;
  const sum = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * One report for all photos of the same activity. The photos are made smaller on the phone, which also takes out the
 * hidden location and device details, and then wait in a queue until they are sent.
 */
export function UploadForm({ orgId, choices, today, takenBy }: { orgId: string; choices: PhotoChoices; today: string; takenBy: string }) {
  const t = useTranslations('mkt.upload');
  const queue = useUploadQueue(orgId);
  const [round, setRound] = useState(0);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [ready, setReady] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  function choose(list: FileList | null) {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name));
    const next = [...picks, ...files.map((file) => { const url = URL.createObjectURL(file); urls.current.push(url); return { key: crypto.randomUUID(), file, url }; })];
    if (next.length > MAX_PHOTOS) toast.warning(t('tooMany', { n: MAX_PHOTOS }));
    setPicks(next.slice(0, MAX_PHOTOS));
    if (input.current) input.current.value = '';
  }

  async function submit(v: Record<string, FormDataEntryValue>, fd: FormData) {
    const report = { ...v, client_key: crypto.randomUUID(), themes: fd.getAll('themes').map(String) };
    const checked = reportSchema.safeParse(report);
    const errors: Record<string, string> = {};
    if (!checked.success) for (const i of checked.error.issues) errors[String(i.path[0])] ??= i.message;
    if (!checked.success || checked.data.event_on > today) errors.event_on ??= String(v.event_on) > today ? 'dateFuture' : '';
    if (!errors.event_on) delete errors.event_on;
    if (!v.consent) errors.consent = 'required';
    if (!picks.length) errors.photos = 'photosNeeded';
    setFields(errors);
    if (Object.keys(errors).length) return void toast.error(t('check'));

    setReady(0);
    const photos: QueuedPhoto[] = [];
    const unreadable: string[] = [];
    let twice = 0;
    try {
      const hashes = await Promise.all(picks.map((p) => sha256(p.file)));
      const asked = navigator.onLine ? await knownPhotosAction({ hashes: hashes.filter((h) => h !== null) }).catch(() => null) : null;
      const seen = new Set<string>(asked?.ok ? asked.data : []);
      for (const [i, p] of picks.entries()) {
        const hash = hashes[i]!;
        if (hash && seen.has(hash)) twice++;
        else {
          if (hash) seen.add(hash);
          try {
            const small = await compressPhoto(p.file);
            photos.push({ clientKey: p.key, full: small.full, thumb: small.thumb, name: `${p.file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'photo'}.jpg`, width: small.width, height: small.height, hash,
              consent: String(v.consent) as QueuedPhoto['consent'], children: v.children === 'on', rating: v.rating ? Number(v.rating) : null, note: String(v.note ?? '') });
          } catch {
            unreadable.push(p.file.name);
          }
        }
        setReady(i + 1);
      }
      if (twice) toast.warning(t('known', { n: twice }));
      if (unreadable.length) toast.error(t('unreadable', { names: unreadable.slice(0, 3).join(', ') }));
      if (!photos.length) return;
      await queue.add({ id: report.client_key, orgId, createdAt: Date.now(), report, photos, attempts: 0 });
      setPicks([]);
      setRound((r) => r + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setReady(null);
    }
  }

  return (
    <>
      <QueueCard queue={queue} />
      <Card>
        <CardBar>{t('new')}</CardBar>
        <p className="text-sm text-muted-foreground">{t('intro')}</p>
        <Form key={round} onSubmit={(v, fd) => void submit(v, fd)}>
          <ReportFields choices={choices} fields={fields} today={today} takenBy={takenBy} />
          <FormSection title={t('photos')}>
            <div className="flex flex-col gap-2">
              <label className="flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-border p-4 text-center text-sm hover:bg-muted has-focus-visible:outline-2 has-focus-visible:outline-ring">
                <CloudUploadIcon className="size-6" aria-hidden />
                <span className="font-medium">{t('choose')}</span>
                <span className="text-muted-foreground">{t('chooseHint', { n: MAX_PHOTOS })}</span>
                <input ref={input} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => choose(e.target.files)} />
              </label>
              <FieldError code={fields.photos} />
              {picks.length > 0 && (
                <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-8">
                  {picks.map((p) => (
                    <li key={p.key} className="relative">
                      {/* eslint-disable-next-line @next/next/no-img-element -- a picture that is still only on this phone */}
                      <img src={p.url} alt={p.file.name} className="aspect-square w-full rounded-md bg-muted object-cover" />
                      <button type="button" aria-label={t('remove', { name: p.file.name })} onClick={() => setPicks(picks.filter((x) => x.key !== p.key))} className="absolute top-1 right-1 grid size-8 place-items-center rounded-full bg-black/70 text-white"><XIcon className="size-4" aria-hidden /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <FormGrid>
              <SelectField name="consent" label={t('consent')} required options={CONSENT.map((k) => ({ value: k, label: t(`consents.${k}`) }))} empty={t('pick')} hint={t('consentHint')} error={fields.consent} />
              <SelectField name="rating" label={t('rating')} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: t('stars', { n }) }))} empty={t('noRating')} error={fields.rating} />
              <TextField name="note" label={t('note')} maxLength={500} error={fields.note} />
              <CheckField name="children" label={t('children')} hint={t('childrenHint')} />
            </FormGrid>
          </FormSection>
          {ready !== null && <Progress value={(ready / Math.max(1, picks.length)) * 100} aria-label={t('preparing')} />}
          <div className="flex justify-end"><Button type="submit" disabled={ready !== null}>{ready !== null ? t('preparing') : t('send')}</Button></div>
        </Form>
      </Card>
    </>
  );
}

function QueueCard({ queue }: { queue: ReturnType<typeof useUploadQueue> }) {
  const t = useTranslations('mkt.upload');
  const tError = useTranslations('admin.errors');
  if (!queue.items.length) return null;
  const Icon = queue.online ? CloudUploadIcon : CloudOffIcon;
  return (
    <Card aria-live="polite">
      <CardBar>
        <span className="flex items-center gap-2"><Icon className="size-4" aria-hidden /> {queue.online ? t('sending') : t('offline')}</span>
        <Button size="sm" variant="quiet" disabled={queue.busy || !queue.online} onClick={() => void queue.retry()}><RefreshCwIcon aria-hidden /> {t('retry')}</Button>
      </CardBar>
      <ul className="flex flex-col gap-3">
        {queue.items.map((i) => {
          const sent = i.photos.filter((p) => p.done).length;
          return (
            <li key={i.id} className="flex flex-col gap-1.5 text-sm">
              <span className="flex items-center justify-between gap-3">
                <span className="truncate">{String(i.report.what_happened ?? '')}</span>
                <span className="flex shrink-0 items-center gap-1 text-muted-foreground">
                  {t('progress', { sent, total: i.photos.length })}
                  {(i.stuck || i.lastError) && <Button size="sm" variant="ghost" aria-label={t('discard')} onClick={() => window.confirm(t('discardAsk')) && void queue.discard(i.id)}><Trash2Icon aria-hidden /></Button>}
                </span>
              </span>
              <Progress value={(sent / Math.max(1, i.photos.length)) * 100} aria-label={t('sending')} />
              {i.stuck ? <span className="text-bad-fg">{tError(i.lastError ?? 'generic')}</span> : i.lastError ? <span className="text-muted-foreground">{t('willRetry')}</span> : null}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
