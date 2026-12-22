'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { LockIcon, UnlinkIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCan } from '@/hooks/useCan';
import { formatDate } from '@/lib/i18n/format';
import type { PhotoConsent } from '@/lib/legacy/database.types';
import { unlinkActivityAction, updatePhotoAction } from '../actions';
import type { ListItem, PhotoDetail as Photo } from '../queries';
import { AiReportPanel } from './AiReportPanel';
import { AttachToActivity } from './AttachToActivity';
import { ConsentToggle } from './ConsentToggle';
import { DownloadDialog } from './DownloadDialog';

/** Photo detail: the image, everything staff entered, consent controls, links, and the report with its AI draft. */
export function PhotoDetail({ photo, types, themes, uploader, canEditOwn }: { photo: Photo; types: ListItem[]; themes: ListItem[]; uploader: string; canEditOwn: boolean }) {
  const t = useTranslations('media');
  const hi = useLocale() === 'hi';
  const lc = hi ? 'hi' : 'en';
  const router = useRouter();
  const canReview = useCan('media.review');
  const canDownload = useCan('media.download');
  const canEdit = canReview || canEditOwn;
  const [consent, setConsent] = useState<{ consent: PhotoConsent; childrenPresent: boolean }>({ consent: photo.consent, childrenPresent: photo.childrenPresent });
  const [caption, setCaption] = useState(photo.caption ?? '');
  const [pending, start] = useTransition();
  const type = types.find((x) => x.key === photo.report.activityType);
  const label = (x?: ListItem, key?: string) => (x ? (hi && x.nameHi) || x.nameEn : (key ?? '—'));
  const r = photo.report;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="flex flex-col gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL via /api/files */}
          <img src={`/api/files/${photo.fileId}`} alt={photo.caption ?? photo.aiDescription ?? t('detail.photo')} className="max-h-[70vh] w-full rounded-xl bg-secondary object-contain" />
          {photo.siblings.length > 1 && (
            <ul className="flex gap-2 overflow-x-auto" aria-label={t('detail.others')}>
              {photo.siblings.map((s) => (
                <li key={s.id}>
                  <Link href={`/media/photos/${s.id}`} aria-current={s.id === photo.id ? 'page' : undefined} className="block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/api/files/${s.thumbFileId}`} alt="" className={`size-20 rounded-lg object-cover ${s.id === photo.id ? 'ring-4 ring-primary' : ''}`} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {photo.aiDescription && (
            <p className="text-sm text-muted-foreground">
              {t('detail.aiDescription')}: {photo.aiDescription}
            </p>
          )}
        </div>
        <aside className="flex flex-col gap-4">
          <section className="rounded-xl bg-card p-5 shadow-sm">
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div className="col-span-2">
                <dt className="text-muted-foreground">{t('upload.place')}</dt>
                <dd>{r.placePath}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('upload.program')}</dt>
                <dd>{r.programName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('upload.date')}</dt>
                <dd>{formatDate(r.reportDate, lc)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('upload.activityType')}</dt>
                <dd className="flex items-center gap-1.5">
                  {type && <span className="size-2.5 rounded-full" style={{ background: type.color }} aria-hidden />}
                  {label(type, r.activityType)}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('detail.uploadedBy')}</dt>
                <dd>{uploader}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-muted-foreground">{t('upload.themes')}</dt>
                <dd>{r.themeKeys.map((k) => label(themes.find((x) => x.key === k), k)).join(', ')}</dd>
              </div>
              {photo.takenAt && (
                <div className="col-span-2">
                  <dt className="text-muted-foreground">{t('detail.taken')}</dt>
                  <dd>{new Date(photo.takenAt).toLocaleString(hi ? 'hi-IN' : 'en-IN', { timeZone: 'Asia/Kolkata' })}</dd>
                </div>
              )}
            </dl>
          </section>
          <section className="flex flex-col gap-3 rounded-xl bg-card p-5 shadow-sm" aria-labelledby="consent-title">
            <h2 id="consent-title" className="font-semibold">
              {t('consent.label')}
            </h2>
            <ConsentToggle id="pd" consent={consent.consent} childrenPresent={consent.childrenPresent} locked={!canEdit || photo.consentSource === 'beneficiary'} onChange={setConsent} />
            {photo.beneficiary && (
              <p className="text-sm">
                {t('detail.tagged')}: <Link href={`/program/beneficiaries/${photo.beneficiary.id}`}>{photo.beneficiary.name}</Link>
              </p>
            )}
            <div className="flex flex-col gap-1">
              <Label htmlFor="pd-caption">{t('upload.caption')}</Label>
              <Input id="pd-caption" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} disabled={!canEdit} />
            </div>
            {canEdit && (
              <Button
                className="self-start"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await updatePhotoAction({ photoId: photo.id, consent: consent.consent, childrenPresent: consent.childrenPresent, caption, beneficiaryId: photo.beneficiary?.id ?? null });
                    if (!res.ok) return void toast.error(t(`errors.${res.error}`));
                    toast.success(t('detail.saved'));
                    router.refresh();
                  })
                }
              >
                {t('detail.save')}
              </Button>
            )}
            {photo.protected && (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <LockIcon className="size-4" aria-hidden /> {t('detail.protected')}
              </p>
            )}
          </section>
          <section className="flex flex-col gap-2 rounded-xl bg-card p-5 shadow-sm" aria-labelledby="links-title">
            <h2 id="links-title" className="font-semibold">
              {t('detail.usedIn')}
            </h2>
            {photo.links.length === 0 && <p className="text-sm text-muted-foreground">{t('detail.notUsed')}</p>}
            <ul className="flex flex-col gap-1 text-sm">
              {photo.links.map((l) => (
                <li key={`${l.kind}-${l.refId}`} className="flex items-center gap-2">
                  <span className="flex-1">
                    {t(`detail.linkKinds.${l.kind}`)}
                    {l.kind === 'activity' && l.name && (
                      <>
                        {': '}
                        <Link href={`/program/activities/${l.refId}`}>{l.name}</Link>
                      </>
                    )}
                  </span>
                  {l.kind === 'activity' && canReview && (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={t('detail.unlink')}
                      onClick={() =>
                        start(async () => {
                          const res = await unlinkActivityAction({ photoId: photo.id, activityId: l.refId });
                          if (res.ok) router.refresh();
                        })
                      }
                    >
                      <UnlinkIcon aria-hidden />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <AttachToActivity photoIds={[photo.id]} programId={r.programId} />
              {canDownload && <DownloadDialog photoIds={[photo.id]} />}
            </div>
          </section>
        </aside>
      </div>
      <AiReportPanel
        reportId={r.id}
        status={r.aiStatus}
        aiReport={r.aiReport}
        acceptedReport={r.acceptedReport}
        written={{ what_happened: r.whatHappened, problem_seen: r.problemSeen ?? '', who_affected: r.whoAffected ?? '', result: r.result ?? '' }}
      />
    </div>
  );
}
