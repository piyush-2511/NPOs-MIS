'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { HouseIcon, PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { CheckField, Form, FormDialog, FormGrid, SelectField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { WhoPicker } from '@/features/service-work/components/WhoPicker';
import { addPersonAction, photoOnHomeAction, removePersonAction, savePhotoAction, saveReportAction, trashPhotosAction } from '../actions';
import type { PhotoChoices, PhotoDetail } from '../queries';
import { CONSENT } from '../schema';
import { ReportFields } from './ReportFields';

/** Consent, children and rating of one photo. When it can no longer be used, it leaves planned posts, stories and Home. */
export function PhotoEdit({ photo, canTrash }: { photo: PhotoDetail; canTrash: boolean }) {
  const t = useTranslations('mkt.photo');
  const tu = useTranslations('mkt.upload');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const { pending: trashing, run } = useQuickSave();
  return (
    <Card>
      <CardBar>{t('edit')}</CardBar>
      <Form error={error} onSubmit={(v) => save(() => savePhotoAction({ ...v, id: photo.id }), ({ left }) => { toast.success(tc('savedShort')); if (left) toast.warning(t('left', { n: left })); })}>
        <FormGrid>
          <SelectField name="consent" label={tu('consent')} required options={CONSENT.map((k) => ({ value: k, label: tu(`consents.${k}`) }))} defaultValue={photo.consent} error={fields.consent} />
          <SelectField name="rating" label={tu('rating')} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: tu('stars', { n }) }))} empty={tu('noRating')} defaultValue={photo.rating ?? ''} error={fields.rating} />
          <TextField name="note" label={tu('note')} maxLength={500} defaultValue={photo.note ?? ''} error={fields.note} />
          <CheckField name="children" label={tu('children')} hint={tu('childrenHint')} defaultChecked={photo.children} />
        </FormGrid>
        <div className="flex flex-wrap justify-end gap-2">
          {canTrash && photo.status === 'approved' && (
            <Button type="button" variant="destructive" disabled={trashing} onClick={() => window.confirm(t('trashAsk')) && run(() => trashPhotosAction({ ids: [photo.id], trash: true }), () => { toast.success(t('trashed')); router.push('/marketing/gallery'); })}><Trash2Icon aria-hidden /> {t('toTrash')}</Button>
          )}
          <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('save')}</Button>
        </div>
      </Form>
    </Card>
  );
}

export function HomeButton({ photo, suggest }: { photo: PhotoDetail; suggest: string }) {
  const t = useTranslations('mkt.photo');
  const [open, setOpen] = useState(false);
  const { pending: removing, run } = useQuickSave();
  const { pending, error, fields, save } = useSave();
  if (!photo.usable) return null;
  if (photo.home_since) return <Button variant="quiet" disabled={removing} onClick={() => run(() => photoOnHomeAction({ id: photo.id, title: '' }), () => toast.success(t('offHome')))}><HouseIcon aria-hidden /> {t('removeHome')}</Button>;
  return (
    <>
      <Button variant="quiet" onClick={() => setOpen(true)}><HouseIcon aria-hidden /> {t('showHome')}</Button>
      {open && (
        <FormDialog title={t('showHome')} intro={t('homeIntro')} onClose={() => setOpen(false)} pending={pending} error={error} submitLabel={t('showHome')}
          onSubmit={(v) => save(() => photoOnHomeAction({ id: photo.id, title: v.title }), () => { toast.success(t('nowHome')); setOpen(false); })}>
          <TextField name="title" label={t('homeTitle')} required minLength={2} maxLength={120} defaultValue={suggest} error={fields.title} />
        </FormDialog>
      )}
    </>
  );
}

export function PeopleCard({ photo, canEdit, canFind }: { photo: PhotoDetail; canEdit: boolean; canFind: boolean }) {
  const t = useTranslations('mkt.photo');
  const tc = useTranslations('admin');
  const [open, setOpen] = useState(false);
  const { pending: removing, run } = useQuickSave();
  const { pending, error, fields, save } = useSave();
  return (
    <Card>
      <CardBar>{t('people')}{canEdit && canFind && <Button size="sm" variant="quiet" onClick={() => setOpen(true)}><PlusIcon aria-hidden /> {t('addPerson')}</Button>}</CardBar>
      <p className="text-sm text-muted-foreground">{t('peopleHint')}</p>
      {photo.people.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {photo.people.map((p) => (
            <li key={p.id} className="flex min-h-10 items-center gap-1 rounded-md bg-muted px-3 text-sm">
              <Link href={`/program/beneficiaries/${p.id}?tab=consents`}>{p.name}</Link>
              {canEdit && <Button size="sm" variant="ghost" disabled={removing} aria-label={t('removePerson', { name: p.name })} onClick={() => run(() => removePersonAction({ photo_id: photo.id, who: p.id }), () => toast.success(tc('savedShort')))}><Trash2Icon aria-hidden /></Button>}
            </li>
          ))}
        </ul>
      )}
      {open && (
        <FormDialog title={t('addPerson')} onClose={() => setOpen(false)} pending={pending} error={error} submitLabel={tc('save')}
          onSubmit={(v) => save(() => addPersonAction({ photo_id: photo.id, who: v.who }), () => { toast.success(tc('savedShort')); setOpen(false); })}>
          <WhoPicker batches={[]} allowBatch={false} error={fields.who} />
        </FormDialog>
      )}
    </Card>
  );
}

export function ReportCard({ photo, choices, chain, today, canEdit, children }: { photo: PhotoDetail; choices: PhotoChoices; chain: NonNullable<Parameters<typeof ReportFields>[0]['report']>['chain']; today: string; canEdit: boolean; children: React.ReactNode }) {
  const t = useTranslations('mkt.report');
  const tc = useTranslations('admin');
  const [editing, setEditing] = useState(false);
  const { pending, error, fields, save } = useSave();
  return (
    <Card>
      <CardBar>{t('title')}{canEdit && !editing && <Button size="sm" variant="quiet" onClick={() => setEditing(true)}><PencilIcon aria-hidden /> {tc('edit')}</Button>}</CardBar>
      {!editing ? children : (
        <Form error={error} onSubmit={(v, fd) => save(() => saveReportAction({ ...v, id: photo.report_id, themes: fd.getAll('themes').map(String) }), () => { toast.success(tc('savedShort')); setEditing(false); })}>
          {photo.inReport > 1 && <p className="rounded-md bg-info-bg px-3 py-2 text-sm text-info-fg">{t('forAll', { n: photo.inReport })}</p>}
          <ReportFields report={{ ...photo.report, themes: photo.themes, chain }} choices={choices} fields={fields} today={today} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="destructive" onClick={() => setEditing(false)}>{tc('cancel')}</Button>
            <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('save')}</Button>
          </div>
        </Form>
      )}
    </Card>
  );
}
