import { describe, expect, it } from 'vitest';
import { TARGET_MAX, fitWithin, searchQuality } from '@/lib/media/compress';
import { readExif } from '@/lib/media/exif';
import { memoryStore, processQueue, retryDelay, RefusedError, type QueueSteps, type QueuedReport } from '@/lib/media/upload-queue';

describe('compression sizing', () => {
  it('fits the long edge without upscaling', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(() => fitWithin(0, 10, 100)).toThrow();
  });
  it('searches quality to land under 500 KB', async () => {
    // A fake encoder whose size grows with quality: 1.2 MB at q=0.9.
    const encode = async (q: number) => ({ size: Math.round(q * q * 1_500_000), q });
    const { out, quality } = await searchQuality(encode);
    expect(out.size).toBeLessThanOrEqual(TARGET_MAX);
    expect(quality).toBeGreaterThan(0.45);
    expect(out.size).toBeGreaterThan(TARGET_MAX * 0.75);
  });
  it('keeps high quality when the photo is already small', async () => {
    const { quality } = await searchQuality(async () => ({ size: 200_000 }));
    expect(quality).toBe(0.9);
  });
});

/** Build a tiny big-endian JPEG with an EXIF block holding DateTimeOriginal and GPS. */
function jpegWithExif(): ArrayBuffer {
  const tiff: number[] = [];
  const u16 = (n: number) => tiff.push((n >> 8) & 255, n & 255);
  const u32 = (n: number) => tiff.push((n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
  // Header
  tiff.push(0x4d, 0x4d); u16(42); u32(8);
  // IFD0 at 8: 2 entries (ExifIFD pointer, GPS pointer)
  u16(2);
  u16(0x8769); u16(4); u32(1); u32(38);
  u16(0x8825); u16(4); u32(1); u32(76);
  u32(0);
  // Exif IFD at 38: DateTimeOriginal ASCII 20 bytes at offset 56
  while (tiff.length < 38) tiff.push(0);
  u16(1); u16(0x9003); u16(2); u32(20); u32(56); u32(0);
  while (tiff.length < 56) tiff.push(0);
  for (const c of '2026:10:20 09:15:00\0') tiff.push(c.charCodeAt(0));
  // GPS IFD at 76: 4 entries; rationals at 130 (lat) and 154 (lng)
  while (tiff.length < 76) tiff.push(0);
  u16(4);
  u16(1); u16(2); u32(2); tiff.push(0x4e, 0, 0, 0); // 'N'
  u16(2); u16(5); u32(3); u32(130);
  u16(3); u16(2); u32(2); tiff.push(0x45, 0, 0, 0); // 'E'
  u16(4); u16(5); u32(3); u32(154);
  u32(0);
  while (tiff.length < 130) tiff.push(0);
  for (const [n, d] of [[24, 1], [45, 1], [0, 1], [84, 1], [59, 1], [3600, 100]] as const) { u32(n); u32(d); }
  const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  const bytes = [0xff, 0xd8, 0xff, 0xe1, ((app1.length + 2) >> 8) & 255, (app1.length + 2) & 255, ...app1, 0xff, 0xd9];
  return new Uint8Array(bytes).buffer;
}

describe('readExif', () => {
  it('reads capture time and GPS', () => {
    const e = readExif(jpegWithExif());
    expect(e.takenAt).toBe('2026-10-20T09:15:00+05:30');
    expect(e.latitude).toBeCloseTo(24.75, 4);
    expect(e.longitude).toBeCloseTo(84.993333, 4);
  });
  it('returns nothing for non-JPEG data', () => {
    expect(readExif(new Uint8Array([1, 2, 3, 4]).buffer)).toEqual({ takenAt: null, latitude: null, longitude: null, orientation: null });
  });
});

describe('upload queue', () => {
  const item = (): QueuedReport => ({
    id: 'r1',
    orgId: 'o',
    createdAt: 1,
    report: {},
    attempts: 0,
    photos: [1, 2].map((n) => ({
      clientKey: `p${n}`,
      full: new Blob(['x']),
      thumb: new Blob(['y']),
      name: `p${n}.jpg`,
      width: 10,
      height: 10,
      consent: 'yes' as const,
      hash: null,
      children: false,
      rating: null,
      note: '',
    })),
  });
  it('passes over what the server refuses for good', async () => {
    const store = memoryStore();
    await store.put({ ...item(), id: 'bad', createdAt: 0 });
    await store.put(item());
    const events: string[] = [];
    const steps: QueueSteps = {
      async createReport(i) {
        if (i.id === 'bad') throw new RefusedError('storageFull');
        return 'ok';
      },
      async slots() {
        return { fileId: 'f', thumbFileId: 't', url: 'u', thumbUrl: 'tu', headers: {} };
      },
      async put() {},
      async confirm() {},
      async addPhoto(_i, p) {
        if (p.clientKey === 'p1') throw new RefusedError('photoKnown');
      },
    };
    expect(await processQueue(store, steps, (e) => e.state === 'done' && events.push(`${e.sent}/${e.total} ${e.refused?.join()}`))).toBe(1);
    expect(events).toEqual(['1/2 photoKnown']);
    expect([...store.items.values()].map((i) => [i.id, i.stuck])).toEqual([['bad', true]]);
  });
  it('finishes after the connection comes back, without duplicates', async () => {
    const store = memoryStore();
    await store.put(item());
    let online = true;
    let puts = 0;
    const calls = { report: 0, photos: [] as string[] };
    const steps: QueueSteps = {
      async createReport() {
        calls.report++;
        return 'server-report';
      },
      async slots(_i, p) {
        return { fileId: `f-${p.clientKey}`, thumbFileId: `t-${p.clientKey}`, url: 'u', thumbUrl: 'tu', headers: {} };
      },
      async put() {
        puts++;
        // The connection drops after the first photo's two PUTs.
        if (puts === 3) online = false;
        if (!online) throw new Error('network');
      },
      async confirm() {},
      async addPhoto(_i, p) {
        calls.photos.push(p.clientKey);
      },
    };
    expect(await processQueue(store, steps)).toBe(0);
    expect(store.items.get('r1')?.attempts).toBe(1);
    expect(calls.photos).toEqual(['p1']);
    online = true;
    expect(await processQueue(store, steps)).toBe(1);
    expect(store.items.size).toBe(0);
    expect(calls.report).toBe(1);
    expect(calls.photos).toEqual(['p1', 'p2']);
  });
  it('backs off between retries', () => {
    expect(retryDelay(1)).toBe(5000);
    expect(retryDelay(3)).toBe(45000);
    expect(retryDelay(20)).toBe(300000);
  });
});
