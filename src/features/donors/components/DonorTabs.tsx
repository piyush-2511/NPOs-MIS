'use client';

import { useTranslations } from 'next-intl';
import { Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { FlexListTab, FlexSingleTab, type FlexEntry } from '@/components/patterns/FlexTabs';
import { Form, FormGrid, SelectField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import type { FlexSection } from '@/lib/forms/flex-values';
import { deleteDonorEntryAction, saveDonorEntryAction, saveDonorIdsAction, trashDonorAction } from '../actions';
import type { DonorIds } from '../queries';
import { OTHER_IDS } from '../schema';

/** One of the admin's own tabs of the donor file. */
export function DonorTab({ donorId, section, entries, canEdit }: { donorId: string; section: FlexSection; entries: FlexEntry[]; canEdit: boolean }) {
  const onSave = (entry_id: string | undefined, values: Parameters<Parameters<typeof FlexListTab>[0]['onSave']>[1]) => saveDonorEntryAction({ donor_id: donorId, section_id: section.id, entry_id, values });
  return section.storage === 'single'
    ? <FlexSingleTab section={section} entry={entries[0]} canEdit={canEdit} onSave={onSave} />
    : <FlexListTab section={section} entries={entries} canEdit={canEdit} onSave={onSave} onDelete={(id) => deleteDonorEntryAction({ id })} />;
}

/** PAN and one other ID. Only the last 4 characters are ever shown again. */
export function DonorIdTab({ donorId, ids, canEdit }: { donorId: string; ids: DonorIds; canEdit: boolean }) {
  const t = useTranslations('fund.ids');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <Card>
      <CardBar>{t('title')}</CardBar>
      <p className="text-sm text-muted-foreground">{t('intro')}</p>
      {/* A new key empties the boxes once the numbers are saved. */}
      <Form key={`${ids?.pan_last4}${ids?.other_id_last4}`} error={error} onSubmit={(v) => save(() => saveDonorIdsAction({ donor_id: donorId, ...v }), () => toast.success(tc('saved', { name: t('title') })))}>
        <fieldset disabled={!canEdit} className="contents">
          <FormGrid>
            <TextField name="pan" label={t('pan')} maxLength={12} autoCapitalize="characters" placeholder={ids?.pan_last4 ? `XXXXXX${ids.pan_last4}` : 'ABCDE1234F'} hint={ids?.pan_last4 ? t('keep') : undefined} error={fields.pan} />
            <SelectField name="other_id_type" label={t('other')} options={OTHER_IDS.map((k) => ({ value: k, label: t(`types.${k}`) }))} empty={t('none')} defaultValue={ids?.other_id_type ?? ''} hint={t('otherHint')} error={fields.other_id_type} />
            <TextField name="other_id" label={t('number')} maxLength={40} placeholder={ids?.other_id_last4 ? `XXXX${ids.other_id_last4}` : undefined} hint={ids?.other_id_last4 ? t('keep') : undefined} error={fields.other_id} />
          </FormGrid>
        </fieldset>
        {canEdit && <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('save')}</Button></div>}
      </Form>
    </Card>
  );
}

export function DonorTrashButton({ id, name, trashed }: { id: string; name: string; trashed: boolean }) {
  const t = useTranslations('fund.donor');
  const { pending, run } = useQuickSave();
  return (
    <Button variant={trashed ? 'quiet' : 'destructive'} size="sm" disabled={pending}
      onClick={() => (trashed || window.confirm(t('trashAsk', { name }))) && run(() => trashDonorAction({ id, trash: !trashed }), () => toast.success(trashed ? t('restored', { name }) : t('trashed', { name })))}>
      <Trash2Icon aria-hidden /> {trashed ? t('restore') : t('toTrash')}
    </Button>
  );
}
