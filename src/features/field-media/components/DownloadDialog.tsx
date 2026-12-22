'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { DownloadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Progress } from '@/components/ui/progress';
import { downloadManifestAction } from '../actions';

// ───────────────────────────── minimal zip writer (store only; JPEGs do not compress further) ─────────────────────────────

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
export function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]!) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Build a .zip (no compression, UTF-8 names) from files already in memory. */
export function buildZip(files: { path: string; data: Uint8Array }[]): Blob {
  const enc = new TextEncoder();
  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const now = new Date();
  const dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | Math.floor(now.getSeconds() / 2);
  const dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
  for (const f of files) {
    const name = enc.encode(f.path);
    const crc = crc32(f.data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true);
    local.setUint16(10, dosTime, true);
    local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, f.data.length, true);
    local.setUint32(22, f.data.length, true);
    local.setUint16(26, name.length, true);
    parts.push(local.buffer, name, f.data as BlobPart);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true);
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(12, dosTime, true);
    c.setUint16(14, dosDate, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, f.data.length, true);
    c.setUint32(24, f.data.length, true);
    c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    const entry = new Uint8Array(46 + name.length);
    entry.set(new Uint8Array(c.buffer), 0);
    entry.set(name, 46);
    central.push(entry);
    offset += 30 + name.length + f.data.length;
  }
  const size = central.reduce((a, c) => a + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...(central as BlobPart[]), end.buffer], { type: 'application/zip' });
}

/**
 * Structured download for donor reports: a zip with folders Program/District/Panchayat/Village and a metadata CSV.
 * Images are fetched by the browser straight from storage; consent and children flags are in the CSV.
 */
export function DownloadDialog({ photoIds, trigger }: { photoIds: string[]; trigger?: React.ReactNode }) {
  const t = useTranslations('media');
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const run = async () => {
    setProgress(0);
    const res = await downloadManifestAction({ photoIds });
    if (!res.ok) {
      setProgress(null);
      return void toast.error(t(`errors.${res.error}`));
    }
    const files: { path: string; data: Uint8Array }[] = [{ path: 'photos.csv', data: new TextEncoder().encode(res.data.csv) }];
    let done = 0;
    let failed = 0;
    for (const f of res.data.files) {
      try {
        const r = await fetch(`/api/files/${f.fileId}`);
        if (!r.ok) throw new Error();
        files.push({ path: f.path, data: new Uint8Array(await r.arrayBuffer()) });
      } catch {
        failed++;
      }
      setProgress(Math.round((++done / res.data.files.length) * 100));
    }
    const url = URL.createObjectURL(buildZip(files));
    const a = Object.assign(document.createElement('a'), { href: url, download: `field-photos-${new Date().toISOString().slice(0, 10)}.zip` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    if (failed) toast.warning(t('download.someFailed', { n: failed }));
    setProgress(null);
    setOpen(false);
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="outline" disabled={!photoIds.length}>
            <DownloadIcon aria-hidden /> {t('download.button', { n: photoIds.length })}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent closeLabel={t('close')}>
        <DialogHeader>
          <DialogTitle>{t('download.title')}</DialogTitle>
          <DialogDescription>{t('download.intro', { n: photoIds.length })}</DialogDescription>
        </DialogHeader>
        {progress !== null && <Progress value={progress} aria-label={t('download.progress', { pct: progress })} />}
        <DialogFooter>
          <Button onClick={() => void run()} disabled={progress !== null}>
            <DownloadIcon aria-hidden /> {t('download.start')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
