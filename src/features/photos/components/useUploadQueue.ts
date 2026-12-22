'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { indexedDbStore, processQueue, RefusedError, retryDelay, type QueueSteps, type QueuedReport, type QueueStore } from '@/lib/media/upload-queue';
import { addPhotoAction, createReportAction, uploadDoneAction } from '../actions';

/** Problems that may be gone the next time. Everything else is a final answer of the server. */
const PASSING = ['generic', 'unauthenticated', 'failed', 'tooMany', 'network'];
const fail = (code: string) => (PASSING.includes(code) ? new Error(code) : new RefusedError(code));

async function slot(name: string, blob: Blob) {
  const res = await fetch('/api/files/presign', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, mime: 'image/jpeg', size: blob.size, purpose: 'gallery' }) });
  const j = (await res.json().catch(() => ({}))) as { fileId?: string; url?: string; headers?: Record<string, string>; error?: string };
  if (!res.ok || !j.fileId || !j.url) throw fail(j.error ?? 'failed');
  return { fileId: j.fileId, url: j.url, headers: j.headers ?? { 'Content-Type': 'image/jpeg' } };
}

const steps: QueueSteps = {
  async createReport(item) {
    const res = await createReportAction(item.report);
    if (!res.ok) throw fail(res.error);
    return res.data.id;
  },
  async slots(_item, p) {
    const [full, thumb] = [await slot(p.name, p.full), await slot(`small-${p.name}`, p.thumb)];
    return { fileId: full.fileId, thumbFileId: thumb.fileId, url: full.url, thumbUrl: thumb.url, headers: full.headers };
  },
  async put(url, body, headers) {
    const res = await fetch(url, { method: 'PUT', headers, body });
    if (!res.ok) throw new Error('network');
  },
  async confirm(fileId) {
    const res = await fetch(`/api/files/${fileId}`, { method: 'POST' });
    if (!res.ok) throw new Error('failed');
  },
  async addPhoto(item, p) {
    const res = await addPhotoAction({ client_key: p.clientKey, report_id: item.reportId, file_id: p.fileId, thumb_file_id: p.thumbFileId, hash: p.hash, consent: p.consent, children: p.children, rating: p.rating, note: p.note });
    if (!res.ok) throw fail(res.error);
  },
};

/**
 * Reports wait on the phone until they are sent. Sending goes on when the network is back, when the page is opened
 * again, or after a while. Nothing is lost when the page is closed.
 */
export function useUploadQueue(orgId: string) {
  const t = useTranslations('mkt.upload');
  const tError = useTranslations('admin.errors');
  const router = useRouter();
  const store = useRef<QueueStore | null>(null);
  const [items, setItems] = useState<QueuedReport[]>([]);
  const [busy, setBusy] = useState(false);
  const [online, setOnline] = useState(true);
  const running = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => { if (store.current) setItems(await store.current.all()); }, []);

  const run = useCallback(async () => {
    if (!store.current || running.current || !navigator.onLine) return;
    running.current = true;
    setBusy(true);
    const reports = new Map<string, string>();
    const known: QueueSteps = { ...steps, async createReport(item) { const id = await steps.createReport(item); reports.set(item.id, id); return id; } };
    try {
      for (const i of await store.current.all()) if (i.reportId) reports.set(i.id, i.reportId);
      const done = await processQueue(store.current, known, (e) => {
        void refresh();
        if (e.state !== 'done') return;
        if (e.sent) toast.success(t('sent', { n: e.sent }));
        for (const code of new Set(e.refused)) toast.warning(tError(code));
        if (e.sent && reports.has(e.id)) void uploadDoneAction({ id: reports.get(e.id)! });
      });
      if (done) router.refresh();
    } finally {
      running.current = false;
      setBusy(false);
      const left = await store.current.all();
      setItems(left);
      const waiting = left.filter((i) => !i.stuck);
      if (waiting.length) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => void run(), retryDelay(Math.max(...waiting.map((i) => i.attempts), 1)));
      }
    }
  }, [refresh, router, t, tError]);

  useEffect(() => {
    store.current = indexedDbStore(orgId);
    const on = () => { setOnline(true); void run(); };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    queueMicrotask(() => { setOnline(navigator.onLine); void refresh().then(run); });
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [orgId, refresh, run]);

  const add = useCallback(async (item: QueuedReport) => { await store.current!.put(item); await refresh(); void run(); }, [refresh, run]);
  /** Tries again at once, also what the server refused before (such as after making space). */
  const retry = useCallback(async () => {
    for (const i of await store.current!.all()) if (i.stuck) await store.current!.put({ ...i, stuck: false });
    await run();
  }, [run]);
  const discard = useCallback(async (id: string) => { await store.current!.remove(id); await refresh(); }, [refresh]);
  return { items, busy, online, add, retry, discard };
}
