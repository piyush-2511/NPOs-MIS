'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { FileField, type StoredFile } from '@/components/patterns/FileField';
import { PlacePicker, type PickedPlace } from '@/features/places/components/PlacePicker';
import { activityPhotosAction } from '@/features/field-media/actions';
import { saveActivityAction } from '../actions';
import type { ActivityDetail } from '../queries';
import { ACTIVITY_STATUSES } from '../schema';

const selectCls = 'min-h-11 w-full rounded-lg border border-input bg-card px-3';

type Opt = { id: string; name: string };

/** Activity: what was done, where, by whom, for which program and donor, with documents and unregistered counts. */
export function ActivityForm({
  activity,
  placeChain,
  programs,
  branches,
  providers,
  types,
  departments,
  today,
}: {
  activity?: ActivityDetail;
  placeChain?: { id: string; name: string; nameHi: string | null; level: string; path: string }[];
  programs: Opt[];
  branches: Opt[];
  providers: Opt[];
  types: { key: string; label: string }[];
  departments: { key: string; label: string }[];
  today: string;
}) {
  const t = useTranslations('program');
  const router = useRouter();
  const [place, setPlace] = useState<PickedPlace | null>(
    activity?.placeId && activity.placePath ? { id: activity.placeId, path: activity.placePath, level: 'village' } : null,
  );
  const [docs, setDocs] = useState<StoredFile[]>(activity?.documents ?? []);
  const [next, setNext] = useState<StoredFile | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const err = (k: string) =>
    errors[k] ? (
      <p className="text-sm text-destructive" role="alert">
        {t(`errors.${errors[k]}`)}
      </p>
    ) : null;
  return (
    <form
      className="grid gap-4 rounded-xl bg-card p-5 shadow-sm sm:grid-cols-2"
      action={(fd) =>
        start(async () => {
          setErrors({});
          setError(undefined);
          const res = await saveActivityAction({
            activityId: activity?.id,
            name: fd.get('name'),
            programId: fd.get('programId'),
            branchId: fd.get('branchId') ?? '',
            providerId: fd.get('providerId') ?? '',
            departmentKey: fd.get('departmentKey') ?? '',
            activityType: fd.get('activityType'),
            startDate: fd.get('startDate'),
            endDate: fd.get('endDate'),
            placeId: place?.id ?? '',
            donorRef: fd.get('donorRef'),
            description: fd.get('description'),
            status: fd.get('status'),
            maleCount: fd.get('maleCount') || undefined,
            femaleCount: fd.get('femaleCount') || undefined,
            otherCount: fd.get('otherCount') || undefined,
            documentIds: docs.map((d) => d.id),
          });
          if (!res.ok) {
            setErrors(res.fieldErrors ?? {});
            return void setError(res.error);
          }
          toast.success(t('activities.saved'));
          router.push(`/program/activities/${res.data.id}`);
          router.refresh();
        })
      }
    >
      {error && error !== 'invalid' && (
        <p role="alert" className="text-sm text-destructive sm:col-span-2">
          {t(`errors.${error}`)}
        </p>
      )}
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor="ac-name">{t('activities.name')}</Label>
        <Input id="ac-name" name="name" defaultValue={activity?.name} required maxLength={160} />
        {err('name')}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ac-program">{t('beneficiaries.program')}</Label>
        <select id="ac-program" name="programId" defaultValue={activity?.programId ?? programs[0]?.id} className={selectCls} required>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ac-type">{t('activities.type')}</Label>
        <select id="ac-type" name="activityType" defaultValue={activity?.activityType ?? types[0]?.key ?? 'other'} className={selectCls}>
          {types.map((x) => (
            <option key={x.key} value={x.key}>
              {x.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ac-start">{t('activities.startDate')}</Label>
        <Input id="ac-start" name="startDate" type="date" defaultValue={activity?.startDate ?? today} required />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ac-end">{t('activities.endDate')}</Label>
        <Input id="ac-end" name="endDate" type="date" defaultValue={activity?.endDate ?? ''} />
        {err('endDate')}
      </div>
      {branches.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="ac-branch">{t('beneficiaries.branch')}</Label>
          <select id="ac-branch" name="branchId" defaultValue={activity?.branchId ?? ''} className={selectCls}>
            <option value="">—</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ac-provider">{t('services.provider')}</Label>
        <select id="ac-provider" name="providerId" defaultValue={activity?.providerId ?? ''} className={selectCls}>
          <option value="">—</option>
          {providers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ac-dept">{t('activities.department')}</Label>
        <select id="ac-dept" name="departmentKey" defaultValue={activity?.departmentKey ?? ''} className={selectCls}>
          <option value="">—</option>
          {departments.map((d) => (
            <option key={d.key} value={d.key}>
              {d.label}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ac-status">{t('activities.status')}</Label>
        <select id="ac-status" name="status" defaultValue={activity?.status ?? 'planned'} className={selectCls}>
          {ACTIVITY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {t(`activityStatuses.${s}`)}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <PlacePicker id="ac-place" label={t('activities.place')} value={place} onChange={setPlace} initialChain={placeChain} minLevel="district" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="ac-donor">{t('activities.donor')}</Label>
        <Input id="ac-donor" name="donorRef" defaultValue={activity?.donorRef ?? ''} maxLength={160} />
      </div>
      <fieldset className="grid grid-cols-3 gap-2">
        <legend className="mb-1 text-sm font-medium">{t('activities.unregisteredCounts')}</legend>
        {(['maleCount', 'femaleCount', 'otherCount'] as const).map((k) => (
          <div key={k} className="flex flex-col gap-1">
            <Label htmlFor={`ac-${k}`} className="text-xs">
              {t(`activities.${k}`)}
            </Label>
            <Input id={`ac-${k}`} name={k} inputMode="numeric" defaultValue={activity?.[k] ?? ''} />
          </div>
        ))}
      </fieldset>
      <div className="flex flex-col gap-1.5 sm:col-span-2">
        <Label htmlFor="ac-desc">{t('activities.description')}</Label>
        <Textarea id="ac-desc" name="description" defaultValue={activity?.description ?? ''} maxLength={4000} className="min-h-24" />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor="ac-doc">{t('activities.documents')}</Label>
        <ul className="flex flex-col gap-1">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center gap-2 rounded-lg bg-secondary px-3 py-1.5 text-sm">
              <a href={`/api/files/${d.id}`} className="flex-1 truncate">
                {d.name}
              </a>
              <Button type="button" variant="ghost" size="icon" aria-label={t('activities.removeDoc', { name: d.name })} onClick={() => setDocs((x) => x.filter((y) => y.id !== d.id))}>
                <XIcon aria-hidden />
              </Button>
            </li>
          ))}
        </ul>
        {docs.length < 20 && (
          <FileField
            id="ac-doc"
            purpose="attachment"
            entity="activities"
            entityId={activity?.id}
            value={next}
            onChange={(f) => {
              if (f) setDocs((x) => [...x, f]);
              setNext(null);
            }}
          />
        )}
      </div>
      {activity && <ActivityPhotos activityId={activity.id} />}
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {t('activities.save')}
        </Button>
      </div>
    </form>
  );
}

/** Field photos attached to this activity as evidence (attached from the gallery or uploaded for it). */
function ActivityPhotos({ activityId }: { activityId: string }) {
  const t = useTranslations('program');
  const [photos, setPhotos] = useState<{ id: string; thumbFileId: string }[] | null>(null);
  useEffect(() => {
    let live = true;
    void activityPhotosAction({ id: activityId }).then((res) => live && setPhotos(res.ok ? res.data : []));
    return () => {
      live = false;
    };
  }, [activityId]);
  return (
    <section className="flex flex-col gap-2 sm:col-span-2" aria-labelledby="ac-photos">
      <h2 id="ac-photos" className="text-sm font-medium">
        {t('activities.mediaTitle')}
      </h2>
      {photos === null ? null : photos.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t('activities.mediaBody')} <Link href="/marketing/gallery">{t('activities.openGallery')}</Link>
        </p>
      ) : (
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {photos.map((p) => (
            <li key={p.id}>
              <Link href={`/media/photos/${p.id}`} className="block">
                {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL via /api/files */}
                <img src={`/api/files/${p.thumbFileId}`} alt={t('programs.fieldPhoto')} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
