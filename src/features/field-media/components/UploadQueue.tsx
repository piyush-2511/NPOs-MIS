'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CloudOffIcon, CloudUploadIcon, CheckCircle2Icon, RefreshCwIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { indexedDbStore, processQueue, retryDelay, type QueueSteps, type QueuedReport, type QueueStore } from '@/lib/media/upload-queue';
import { addPhotoAction, createReportAction } from '../actions';
import type { ReportInput } from '../schema';

const steps: QueueSteps = {
  async createReport(item) {
    const res = await createReportAction(item.report as ReportInput);
    if (!res.ok) throw new Error(res.error);
    return res.data.id;
  },
  async slots(_item, p) {
    const res = await fetch('/api/media/presign', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ clientKey: p.clientKey, name: p.name, fullSize: p.full.size, thumbSize: p.thumb.size }),
    });
    const j = (await res.json().catch(() => ({}))) as { fileId?: string; thumbFileId?: string; url?: string; thumbUrl?: string; headers?: Record<string, string>; error?: string };
    if (!res.ok || !j.fileId || !j.thumbFileId || !j.url || !j.thumbUrl) throw new Error(j.error ?? 'presign');
    return { fileId: j.fileId, thumbFileId: j.thumbFileId, url: j.url, thumbUrl: j.thumbUrl, headers: j.headers ?? { 'Content-Type': 'image/jpeg' } };
  },
  async put(url, body, headers) {
    const res = await fetch(url, { method: 'PUT', headers, body });
    if (!res.ok) throw new Error('upload');
  },
  async confirm(fileId) {
    const res = await fetch(`/api/files/${fileId}`, { method: 'POST' });
    if (!res.ok) throw new Error('confirm');
  },
  async addPhoto(item, p) {
    const res = await addPhotoAction({
      reportId: item.reportId!,
      clientKey: p.clientKey,
      fileId: p.fileId!,
      thumbFileId: p.thumbFileId!,
      consent: p.consent,
      childrenPresent: p.childrenPresent,
      beneficiaryId: p.beneficiaryId,
      caption: p.caption,
      takenAt: p.takenAt,
      latitude: p.latitude,
      longitude: p.longitude,
      width: p.width,
      height: p.height,
    });
    if (!res.ok) throw new Error(res.error);
  },
};

/**
 * Upload queue on the phone (IndexedDB). Reports wait here until sent; sending resumes when the network returns
 * ('online' event), when the page is opened again, or on a backoff timer. Nothing is lost if the tab is closed.
 */
export function useUploadQueue(orgId: string) {
  const store = useRef<QueueStore | null>(null);
  const [items, setItems] = useState<QueuedReport[]>([]);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(true);
  const running = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    if (store.current) setItems(await store.current.all());
  }, []);

  const run = useCallback(async () => {
    if (!store.current || running.current) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return;
    running.current = true;
    setBusy(true);
    try {
      await processQueue(store.current, steps, () => void refresh());
    } finally {
      running.current = false;
      setBusy(false);
      const left = await store.current.all();
      setItems(left);
      if (left.length) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void run(), retryDelay(Math.max(...left.map((i) => i.attempts), 1)));
      }
    }
  }, [refresh]);

  useEffect(() => {
    store.current = indexedDbStore(orgId);
    const on = () => {
      setOnline(true);
      void run();
    };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    queueMicrotask(() => {
      setOnline(navigator.onLine);
      void refresh().then(run);
    });
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [orgId, refresh, run]);

  const add = useCallback(
    async (item: QueuedReport) => {
      await store.current!.put(item);
      await refresh();
      void run();
    },
    [refresh, run],
  );

  return { items, busy, online, add, retry: run };
}

/** What is waiting to be sent, with per-report progress. */
export function UploadQueue({ queue }: { queue: ReturnType<typeof useUploadQueue> }) {
  const t = useTranslations('media');
  if (!queue.items.length)
    return (
      <p className="flex items-center gap-2 text-sm text-ok-fg" role="status">
        <CheckCircle2Icon className="size-4" aria-hidden /> {t('queue.allSent')}
      </p>
    );
  return (
    <section className="flex flex-col gap-2 rounded-xl bg-card p-4 shadow-sm" aria-live="polite" aria-labelledby="q-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="q-title" className="flex items-center gap-2 font-semibold">
          {queue.online ? <CloudUploadIcon className="size-4" aria-hidden /> : <CloudOffIcon className="size-4" aria-hidden />}
          {queue.online ? t('queue.sending', { n: queue.items.length }) : t('queue.offline', { n: queue.items.length })}
        </h2>
        <Button size="sm" variant="outline" disabled={queue.busy || !queue.online} onClick={() => void queue.retry()}>
          <RefreshCwIcon aria-hidden /> {t('queue.retry')}
        </Button>
      </div>
      <ul className="flex flex-col gap-2">
        {queue.items.map((i) => {
          const sent = i.photos.filter((p) => p.done).length;
          return (
            <li key={i.id} className="flex flex-col gap-1 text-sm">
              <span className="flex justify-between gap-2">
                <span className="truncate">{String((i.report as { whatHappened?: string }).whatHappened ?? '').slice(0, 60)}</span>
                <span className="font-mono text-xs">{t('queue.progress', { sent, total: i.photos.length })}</span>
              </span>
              <span className="h-1.5 rounded-full bg-secondary" aria-hidden>
                <span className="block h-1.5 rounded-full bg-primary" style={{ width: `${i.photos.length ? (sent / i.photos.length) * 100 : 0}%` }} />
              </span>
              {i.lastError && <span className="text-xs text-muted-foreground">{t('queue.willRetry')}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
