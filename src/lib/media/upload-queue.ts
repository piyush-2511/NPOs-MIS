/**
 * Upload queue that survives dropped connections and closed tabs. Each field report and its photos are saved in
 * IndexedDB on the phone first; a processor sends them step by step (report → for each photo: slots, bytes,
 * confirm, record) and resumes where it stopped. Every step is idempotent (client keys), so retries never duplicate.
 */
export type QueuedPhoto = {
  clientKey: string;
  full: Blob;
  thumb: Blob;
  name: string;
  width: number;
  height: number;
  /** Of the original file, so the server can notice a photo it already has. */
  hash: string | null;
  consent: 'yes' | 'no' | 'unknown';
  children: boolean;
  rating: number | null;
  note: string;
  fileId?: string;
  thumbFileId?: string;
  uploaded?: boolean;
  done?: boolean;
  /** The server said no for good, such as a photo that is already there. */
  refused?: string;
};
export type QueuedReport = {
  id: string; // = report client key
  orgId: string;
  createdAt: number;
  report: Record<string, unknown>;
  reportId?: string;
  photos: QueuedPhoto[];
  attempts: number;
  lastError?: string;
  /** The server said no for good. It waits for the person, not for the network. */
  stuck?: boolean;
};

/** The server understood and said no. Sending the same again cannot help. */
export class RefusedError extends Error {}

export interface QueueStore {
  all(): Promise<QueuedReport[]>;
  put(item: QueuedReport): Promise<void>;
  remove(id: string): Promise<void>;
}

/** What the processor needs from the app (server actions and fetch), injected so tests can simulate a bad network. */
export type QueueSteps = {
  createReport(item: QueuedReport): Promise<string>;
  slots(item: QueuedReport, photo: QueuedPhoto): Promise<{ fileId: string; thumbFileId: string; url: string; thumbUrl: string; headers: Record<string, string> }>;
  put(url: string, body: Blob, headers: Record<string, string>): Promise<void>;
  confirm(fileId: string): Promise<void>;
  addPhoto(item: QueuedReport, photo: QueuedPhoto): Promise<void>;
};

export type QueueEvent = { id: string; sent: number; total: number; state: 'sending' | 'done' | 'waiting' | 'stuck'; refused?: string[] };

/** Send one queued report; throws on the first failing step (progress so far is saved). */
export async function sendOne(store: QueueStore, item: QueuedReport, steps: QueueSteps, onEvent?: (e: QueueEvent) => void): Promise<void> {
  const total = item.photos.length;
  const emit = (state: QueueEvent['state']) => onEvent?.({ id: item.id, sent: item.photos.filter((p) => p.done && !p.refused).length, total, state, refused: item.photos.flatMap((p) => (p.refused ? [p.refused] : [])) });
  emit('sending');
  if (!item.reportId) {
    item.reportId = await steps.createReport(item);
    await store.put(item);
  }
  for (const p of item.photos) {
    if (p.done) continue;
    if (!p.fileId || !p.thumbFileId || !p.uploaded) {
      const s = await steps.slots(item, p);
      await steps.put(s.url, p.full, s.headers);
      await steps.put(s.thumbUrl, p.thumb, s.headers);
      await steps.confirm(s.fileId);
      await steps.confirm(s.thumbFileId);
      p.fileId = s.fileId;
      p.thumbFileId = s.thumbFileId;
      p.uploaded = true;
      await store.put(item);
    }
    try {
      await steps.addPhoto(item, p);
    } catch (e) {
      if (!(e instanceof RefusedError)) throw e;
      p.refused = e.message;
    }
    p.done = true;
    // Drop the bytes once a photo is safely stored, so the phone frees space as it goes.
    p.full = new Blob([]);
    p.thumb = new Blob([]);
    await store.put(item);
    emit('sending');
  }
  await store.remove(item.id);
  emit('done');
}

/** Send everything waiting, oldest first. Failures stay queued with a backoff hint; returns how many finished. */
export async function processQueue(store: QueueStore, steps: QueueSteps, onEvent?: (e: QueueEvent) => void): Promise<number> {
  const items = (await store.all()).sort((a, b) => a.createdAt - b.createdAt);
  let done = 0;
  for (const item of items) {
    if (item.stuck) continue;
    try {
      await sendOne(store, item, steps, onEvent);
      done++;
    } catch (e) {
      item.attempts += 1;
      item.lastError = (e as Error).message.slice(0, 120);
      item.stuck = e instanceof RefusedError;
      await store.put(item);
      onEvent?.({ id: item.id, sent: item.photos.filter((p) => p.done).length, total: item.photos.length, state: item.stuck ? 'stuck' : 'waiting' });
      // A report the server refuses must not hold up the others.
      if (item.stuck) continue;
      // Network down: stop here and try again on the next 'online' event or timer.
      break;
    }
  }
  return done;
}

/** Wait before the next automatic retry: 5 s, 15 s, 45 s… capped at 5 minutes. */
export const retryDelay = (attempts: number) => Math.min(300_000, 5_000 * 3 ** Math.max(0, attempts - 1));

// ───────────────────────────── IndexedDB store (browser) ─────────────────────────────

const DB = 'impactos-media';
const STORE = 'queue';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve, reject) => {
        const t = db.transaction(STORE, mode);
        const r = run(t.objectStore(STORE));
        t.oncomplete = () => resolve(r ? (r.result as T) : undefined);
        t.onerror = () => reject(t.error);
      }),
  );
}

/** Items are per organisation so a shared phone never sends one NGO's photos into another's account. */
export function indexedDbStore(orgId: string): QueueStore {
  return {
    async all() {
      const rows = ((await tx<QueuedReport[]>('readonly', (s) => s.getAll() as IDBRequest<QueuedReport[]>)) ?? []) as QueuedReport[];
      return rows.filter((r) => r.orgId === orgId);
    },
    async put(item) {
      await tx('readwrite', (s) => s.put(item));
    },
    async remove(id) {
      await tx('readwrite', (s) => s.delete(id));
    },
  };
}

/** In-memory store for tests and browsers without IndexedDB. */
export function memoryStore(): QueueStore & { items: Map<string, QueuedReport> } {
  const items = new Map<string, QueuedReport>();
  return {
    items,
    async all() {
      return [...items.values()];
    },
    async put(item) {
      items.set(item.id, item);
    },
    async remove(id) {
      items.delete(id);
    },
  };
}
