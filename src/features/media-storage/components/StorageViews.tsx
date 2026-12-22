'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { RotateCcwIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { Form, FormGrid, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { trashPhotosAction } from '@/features/photos/actions';
import { PhotoGrid } from '@/features/photos/components/PhotoGrid';
import type { PhotoView } from '@/features/photos/queries';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { deleteForeverAction, saveStorageSettingsAction } from '../actions';

export function TrashCard({ photos, activities, days, canRestore }: { photos: PhotoView[]; activities: { id: string; label: string }[]; days: number; canRestore: boolean }) {
  const t = useTranslations('mkt.storage');
  const locale = useLocale() as Locale;
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const { pending, run } = useQuickSave();
  const ids = photos.filter((p) => picked.has(p.id)).map((p) => p.id);
  const clear = () => setPicked(new Set());
  const oldest = photos[0]?.trashed_at;
  return (
    <Card>
      <CardBar>{t('trash', { n: days })}</CardBar>
      {photos.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="mr-auto text-sm text-muted-foreground">{t('selected', { n: ids.length })} {oldest && t('nextGone', { date: formatDate(new Date(new Date(oldest).getTime() + days * 86_400_000), locale) })}</p>
          <Button variant="quiet" onClick={() => (ids.length < photos.length ? setPicked(new Set(photos.map((p) => p.id))) : clear())}>{ids.length < photos.length ? t('all') : t('none')}</Button>
          {canRestore && <Button variant="quiet" disabled={!ids.length || pending} onClick={() => run(() => trashPhotosAction({ ids, trash: false }), (n) => { toast.success(t('restored', { n })); clear(); })}><RotateCcwIcon aria-hidden /> {t('restore')}</Button>}
          <Button variant="destructive" disabled={!ids.length || pending} onClick={() => window.confirm(t('foreverAsk', { n: ids.length })) && run(() => deleteForeverAction({ ids }), (n) => { toast.success(t('deleted', { n })); clear(); })}><Trash2Icon aria-hidden /> {t('forever')}</Button>
        </div>
      )}
      <PhotoGrid photos={photos} activities={activities} picked={picked} onPick={(id) => setPicked((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; })} empty={t('trashEmpty')} showStatus />
    </Card>
  );
}

export function StorageSettings({ warn, days }: { warn: number; days: number }) {
  const t = useTranslations('mkt.storage');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <Card>
      <CardBar>{t('settings')}</CardBar>
      <Form error={error} onSubmit={(v) => save(() => saveStorageSettingsAction(v), () => toast.success(tc('savedShort')))}>
        <FormGrid>
          <TextField name="trash_days" inputMode="numeric" label={t('days')} required hint={t('daysHint')} defaultValue={days} error={fields.trash_days} />
          <TextField name="warn_percent" inputMode="numeric" label={t('warnAt')} required defaultValue={warn} error={fields.warn_percent} />
        </FormGrid>
        <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('save')}</Button></div>
      </Form>
    </Card>
  );
}
