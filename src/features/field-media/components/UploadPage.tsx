'use client';

import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CameraIcon, Trash2Icon, UserIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { compressPhoto } from '@/lib/media/compress';
import { readExif } from '@/lib/media/exif';
import type { QueuedPhoto } from '@/lib/media/upload-queue';
import type { PhotoConsent } from '@/lib/legacy/database.types';
import { PlacePicker, type PickedPlace } from '@/features/places/components/PlacePicker';
import { searchPeopleAction } from '@/features/services/actions';
import type { ListItem } from '../queries';
import { MAX_PHOTOS_PER_REPORT, reportSchema } from '../schema';
import { ConsentToggle } from './ConsentToggle';
import { ReportBoxes, type Boxes } from './ReportBoxes';
import { ThemePicker } from './ThemePicker';
import { UploadQueue, useUploadQueue } from './UploadQueue';

type Picked = QueuedPhoto & { preview: string };
const selectCls = 'min-h-12 w-full rounded-lg border border-[#A3B3C2] bg-card px-3 text-base';

function BeneficiaryTag({ programId, value, onChange }: { programId: string; value: { id: string; name: string } | null; onChange: (v: { id: string; name: string } | null) => void }) {
  const t = useTranslations('media');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ id: string; name: string; code: string }[]>([]);
  if (value)
    return (
      <p className="flex items-center gap-2 text-sm">
        <UserIcon className="size-4" aria-hidden /> {value.name}
        <Button type="button" variant="link" className="h-auto p-0" onClick={() => onChange(null)}>
          {t('upload.untag')}
        </Button>
      </p>
    );
  return (
    <div className="flex flex-col gap-1">
      <Input
        aria-label={t('upload.tagPerson')}
        placeholder={t('upload.tagPerson')}
        value={q}
        onChange={async (e) => {
          setQ(e.target.value);
          if (e.target.value.trim().length >= 2) {
            const res = await searchPeopleAction({ q: e.target.value, programId: programId || undefined });
            setFound(res.ok ? res.data.slice(0, 6) : []);
          } else setFound([]);
        }}
      />
      {found.map((p) => (
        <button key={p.id} type="button" className="min-h-11 rounded-lg border border-border px-3 text-left text-sm" onClick={() => (onChange({ id: p.id, name: p.name }), setQ(''), setFound([]))}>
          {p.name} <span className="font-mono text-xs text-muted-foreground">{p.code}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Field upload, phone first: program, place, activity type, date, 1–3 themes, the four-box report, then photos with
 * consent and a children flag each. Photos are compressed on the phone and the whole report goes into the upload
 * queue, which keeps trying until it is sent.
 */
export function UploadPage({
  orgId,
  programs,
  types,
  themes,
  homeState,
  today,
  quota,
}: {
  orgId: string;
  programs: { id: string; name: string }[];
  types: ListItem[];
  themes: ListItem[];
  homeState: { id: string; name: string; level: string; path: string } | null;
  today: string;
  quota: { share: number; usedGb: number; limitGb: number | null };
}) {
  const t = useTranslations('media');
  const hi = useLocale() === 'hi';
  const queue = useUploadQueue(orgId);
  const [programId, setProgramId] = useState(programs.length === 1 ? programs[0]!.id : '');
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [type, setType] = useState<string[]>([]);
  const [date, setDate] = useState(today);
  const [themeKeys, setThemeKeys] = useState<string[]>([]);
  const [boxes, setBoxes] = useState<Boxes>({ whatHappened: '', problemSeen: '', whoAffected: '', result: '' });
  const [photos, setPhotos] = useState<(Picked & { person: { id: string; name: string } | null })[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [working, start] = useTransition();
  const blocked = quota.share >= 0.95;

  const pick = (files: FileList | null) =>
    start(async () => {
      const list = [...(files ?? [])].slice(0, MAX_PHOTOS_PER_REPORT - photos.length);
      const out: typeof photos = [];
      for (const f of list) {
        try {
          const exif = f.type === 'image/jpeg' ? readExif(await f.slice(0, 256 * 1024).arrayBuffer()) : null;
          const c = await compressPhoto(f);
          out.push({
            clientKey: crypto.randomUUID(),
            full: c.full,
            thumb: c.thumb,
            name: f.name,
            width: c.width,
            height: c.height,
            consent: 'not_asked',
            childrenPresent: false,
            beneficiaryId: null,
            caption: '',
            takenAt: exif?.takenAt ?? null,
            latitude: exif?.latitude ?? null,
            longitude: exif?.longitude ?? null,
            preview: URL.createObjectURL(c.thumb),
            person: null,
          });
        } catch {
          toast.error(t('upload.cannotRead', { name: f.name }));
        }
      }
      setPhotos((p) => [...p, ...out]);
    });

  const submit = async () => {
    setErrors({});
    const report = {
      clientKey: crypto.randomUUID(),
      programId,
      placeId: place?.id ?? '',
      activityType: type[0] ?? '',
      reportDate: date,
      themeKeys,
      ...boxes,
      language: hi ? 'hi' : 'en',
    };
    const parsed = reportSchema.safeParse(report);
    if (!parsed.success) {
      const e: Record<string, string> = {};
      for (const i of parsed.error.issues) e[String(i.path[0])] = i.message;
      setErrors(e);
      toast.error(t('upload.fixErrors'));
      return;
    }
    if (!photos.length) return void toast.error(t('upload.noPhotos'));
    await queue.add({
      id: report.clientKey,
      orgId,
      createdAt: Date.now(),
      report,
      attempts: 0,
      photos: photos.map(({ preview, person, ...p }) => {
        URL.revokeObjectURL(preview);
        return { ...p, beneficiaryId: person?.id ?? null };
      }),
    });
    toast.success(queue.online ? t('upload.queued') : t('upload.queuedOffline'));
    setPhotos([]);
    setBoxes({ whatHappened: '', problemSeen: '', whoAffected: '', result: '' });
    setThemeKeys([]);
  };

  const err = (k: string) =>
    errors[k] ? (
      <p role="alert" className="text-sm text-destructive">
        {t(`errors.${errors[k]}`)}
      </p>
    ) : null;

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5 pb-28">
      <UploadQueue queue={queue} />
      {quota.share >= 0.7 && (
        <p role="status" className={`rounded-xl px-4 py-3 text-sm ${quota.share >= 0.85 ? 'bg-bad-bg text-bad-fg' : 'bg-warn-bg text-warn-fg'}`}>
          {blocked
            ? t('quota.blocked')
            : t('quota.warn', { pct: Math.round(quota.share * 100), used: quota.usedGb.toFixed(1), limit: String(quota.limitGb ?? '') })}
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="up-program">{t('upload.program')}</Label>
        <select id="up-program" className={selectCls} value={programId} onChange={(e) => setProgramId(e.target.value)}>
          <option value="">—</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        {err('programId')}
      </div>
      <PlacePicker id="up-place" label={t('upload.place')} value={place} onChange={setPlace} initialChain={homeState ? [homeState] : []} minLevel="panchayat" required />
      {err('placeId')}
      <ThemePicker label={t('upload.activityType')} items={types} value={type} onChange={setType} single />
      {err('activityType')}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="up-date">{t('upload.date')}</Label>
        <Input id="up-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className="min-h-12 text-base" />
      </div>
      <ThemePicker label={t('upload.themes')} items={themes} value={themeKeys} onChange={setThemeKeys} />
      {err('themeKeys')}
      <ReportBoxes value={boxes} onChange={setBoxes} error={errors.whatHappened} />

      <section className="flex flex-col gap-3" aria-labelledby="up-photos">
        <h2 id="up-photos" className="text-sm font-semibold">
          {t('upload.photos', { n: photos.length, max: MAX_PHOTOS_PER_REPORT })}
        </h2>
        <label className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#A3B3C2] bg-card text-base">
          <CameraIcon className="size-5" aria-hidden />
          {working ? t('upload.preparing') : t('upload.addPhotos')}
          <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => pick(e.target.files)} disabled={working || photos.length >= MAX_PHOTOS_PER_REPORT || blocked} />
        </label>
        <ul className="flex flex-col gap-3">
          {photos.map((p, i) => (
            <li key={p.clientKey} className="grid grid-cols-[96px_1fr] gap-3 rounded-xl bg-card p-3 shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element -- local object URL preview */}
              <img src={p.preview} alt={t('upload.photoN', { n: i + 1 })} className="size-24 rounded-lg object-cover" />
              <div className="flex min-w-0 flex-col gap-2">
                <ConsentToggle
                  id={`ph-${i}`}
                  consent={p.consent}
                  childrenPresent={p.childrenPresent}
                  locked={!!p.person}
                  onChange={(v) => setPhotos((x) => x.map((y, j) => (j === i ? { ...y, consent: v.consent as PhotoConsent, childrenPresent: v.childrenPresent } : y)))}
                />
                <BeneficiaryTag programId={programId} value={p.person} onChange={(v) => setPhotos((x) => x.map((y, j) => (j === i ? { ...y, person: v } : y)))} />
                <Input
                  aria-label={t('upload.caption')}
                  placeholder={t('upload.caption')}
                  value={p.caption}
                  maxLength={300}
                  onChange={(e) => setPhotos((x) => x.map((y, j) => (j === i ? { ...y, caption: e.target.value } : y)))}
                />
                <Button
                  type="button"
                  variant="ghost"
                  className="self-start"
                  onClick={() => {
                    URL.revokeObjectURL(p.preview);
                    setPhotos((x) => x.filter((_, j) => j !== i));
                  }}
                >
                  <Trash2Icon aria-hidden /> {t('upload.remove')}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:static md:border-0 md:bg-transparent md:p-0">
        <Button className="min-h-14 w-full text-base" disabled={working || blocked || !photos.length} onClick={() => void submit()}>
          {t('upload.send', { n: photos.length })}
        </Button>
      </div>
    </div>
  );
}
