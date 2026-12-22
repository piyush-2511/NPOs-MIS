'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { DownloadIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { useQuickSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { buildZip } from '@/lib/media/zip';
import { withParams } from '@/lib/views/filters';
import { downloadListAction, trashPhotosAction } from '../actions';
import type { PhotoView } from '../queries';
import { PhotoGrid } from './PhotoGrid';

type Props = { photos: PhotoView[]; total: number; page: number; pageSize: number; programs: { id: string; name: string }[]; activities: { id: string; label: string }[]; can: { download: boolean; edit: boolean } };

/** Approved photos, grouped by program. Ticked photos can be downloaded in folders or moved to the trash. */
export function Gallery({ photos, total, page, pageSize, programs, activities, can }: Props) {
  const t = useTranslations('mkt.gallery');
  const tError = useTranslations('admin.errors');
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<number | null>(null);
  const { pending, run } = useQuickSave();
  const ids = photos.filter((p) => picked.has(p.id)).map((p) => p.id);
  const flip = (id: string) => setPicked((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const tick = can.download || can.edit;

  async function download() {
    setProgress(0);
    try {
      const res = await downloadListAction({ ids });
      if (!res.ok) return void toast.error(tError(res.error));
      const files: { path: string; data: Uint8Array }[] = [{ path: 'photos.csv', data: new TextEncoder().encode(res.data.csv) }];
      let missed = 0;
      for (const [i, f] of res.data.files.entries()) {
        try {
          const r = await fetch(f.url);
          if (!r.ok) throw new Error(String(r.status));
          files.push({ path: f.path, data: new Uint8Array(await r.arrayBuffer()) });
        } catch {
          missed++;
        }
        setProgress(((i + 1) / res.data.files.length) * 100);
      }
      const url = URL.createObjectURL(buildZip(files));
      Object.assign(document.createElement('a'), { href: url, download: `photos-${new Date().toISOString().slice(0, 10)}.zip` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      if (missed) toast.warning(t('missed', { n: missed }));
    } finally {
      setProgress(null);
    }
  }

  const groups = [...new Set(photos.map((p) => p.report.program_id))];
  return (
    <>
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto text-sm" aria-live="polite"><b>{t('count', { n: total })}</b> {tick && t('selected', { n: ids.length })}</p>
          {tick && photos.length > 0 && <Button variant="quiet" onClick={() => setPicked(ids.length < photos.length ? new Set(photos.map((p) => p.id)) : new Set())}>{ids.length < photos.length ? t('all') : t('none')}</Button>}
          {can.edit && <Button variant="destructive" disabled={!ids.length || pending} onClick={() => window.confirm(t('trashAsk', { n: ids.length })) && run(() => trashPhotosAction({ ids, trash: true }), (n) => { toast.success(t('trashed', { n })); setPicked(new Set()); })}><Trash2Icon aria-hidden /> {t('trash')}</Button>}
          {can.download && <Button disabled={!ids.length || progress !== null} onClick={() => void download()}><DownloadIcon aria-hidden /> {progress === null ? t('download') : t('packing')}</Button>}
        </div>
        {progress !== null && <Progress value={progress} aria-label={t('packing')} />}
      </Card>
      {!photos.length && <Card><p className="text-sm text-muted-foreground">{t('empty')}</p></Card>}
      {groups.map((g) => (
        <Card key={g}>
          <CardBar>{programs.find((p) => p.id === g)?.name}</CardBar>
          <PhotoGrid photos={photos.filter((p) => p.report.program_id === g)} activities={activities} picked={tick ? picked : undefined} onPick={flip} empty="" />
        </Card>
      ))}
      {pages > 1 && (
        <nav aria-label={t('pages')} className="flex items-center justify-end gap-2 text-sm">
          <Button variant="quiet" disabled={page <= 1} onClick={() => router.push(`${path}${withParams(sp.toString(), { page: String(page - 1) })}`)}>{t('previous')}</Button>
          <span>{t('page', { page, pages })}</span>
          <Button variant="quiet" disabled={page >= pages} onClick={() => router.push(`${path}${withParams(sp.toString(), { page: String(page + 1) })}`)}>{t('next')}</Button>
        </nav>
      )}
    </>
  );
}
