'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CheckIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { FormDialog, TextAreaField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { reviewPhotosAction } from '../actions';
import type { PhotoView } from '../queries';
import { PhotoGrid } from './PhotoGrid';

/** Waiting photos, one card for each report. Approve or reject one, many or all. */
export function ReviewBoard({ photos, total, activities, programs }: { photos: (PhotoView & { sentBy: string | null })[]; total: number; activities: { id: string; label: string }[]; programs: { id: string; name: string }[] }) {
  const t = useTranslations('mkt.review');
  const locale = useLocale() as Locale;
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [rejecting, setRejecting] = useState(false);
  const { pending, run } = useQuickSave();
  const { pending: saving, error, fields, save } = useSave();
  const ids = photos.filter((p) => picked.has(p.id)).map((p) => p.id);
  const flip = (list: string[], on: boolean) => setPicked((s) => { const n = new Set(s); list.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; });
  if (!photos.length) return <Card><CardBar>{t('allDone')}</CardBar><p>{t('none')}</p></Card>;
  const reports = [...new Map(photos.map((p) => [p.report_id, photos.filter((x) => x.report_id === p.report_id)])).values()];
  return (
    <>
      <Card className="sticky top-22 z-10">
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto text-sm" aria-live="polite"><b>{t('waiting', { n: total })}</b> {t('selected', { n: ids.length })}{total > photos.length && ` ${t('firstOnly', { n: photos.length })}`}</p>
          <Button variant="quiet" onClick={() => flip(photos.map((p) => p.id), ids.length < photos.length)}>{ids.length < photos.length ? t('all') : t('noneTicked')}</Button>
          <Button variant="destructive" disabled={!ids.length || pending} onClick={() => setRejecting(true)}><XIcon aria-hidden /> {t('reject')}</Button>
          <Button disabled={!ids.length || pending} onClick={() => run(() => reviewPhotosAction({ decision: 'approve', ids }), (n) => { toast.success(t('approved', { n })); setPicked(new Set()); })}><CheckIcon aria-hidden /> {t('approve')}</Button>
        </div>
      </Card>
      {reports.map((list) => {
        const r = list[0]!;
        const own = list.map((p) => p.id);
        const all = own.every((i) => picked.has(i));
        return (
          <Card key={r.report_id}>
            <CardBar>
              {[r.place.split(',')[0], activities.find((a) => a.id === r.report.activity_type_id)?.label, formatDate(r.report.event_on, locale)].filter(Boolean).join(' · ')}
              <Button size="sm" variant="quiet" onClick={() => flip(own, !all)}>{all ? t('untickThese') : t('tickThese')}</Button>
            </CardBar>
            <p className="text-sm">{r.report.what_happened}</p>
            <p className="text-sm text-muted-foreground">{t('by', { program: programs.find((p) => p.id === r.report.program_id)?.name ?? '', name: r.sentBy ?? '' })}</p>
            <PhotoGrid photos={list} activities={activities} picked={picked} onPick={(i) => flip([i], !picked.has(i))} empty="" />
          </Card>
        );
      })}
      {rejecting && (
        <FormDialog title={t('rejectTitle', { n: ids.length })} intro={t('rejectIntro')} onClose={() => setRejecting(false)} pending={saving} error={error} submitLabel={t('reject')}
          onSubmit={(v) => save(() => reviewPhotosAction({ decision: 'reject', ids, reason: v.reason }), (n) => { toast.success(t('rejected', { n })); setPicked(new Set()); setRejecting(false); })}>
          <TextAreaField name="reason" label={t('reason')} required rows={2} maxLength={500} error={fields.reason} />
        </FormDialog>
      )}
    </>
  );
}
