'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { FormDialog, FormGrid, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { localName } from '@/lib/i18n/label';
import { saveTypeAction } from '../actions';
import type { RecordType } from '../queries';
import { COUNTS_AS } from '../schema';
import { HiddenBadge, RowButtons } from './parts';

/** What kinds of record there are: Individual, School, Village, or anything the NGO works with. */
export function TypesPanel({ entity, types }: { entity: string; types: RecordType[] }) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const [editing, setEditing] = useState<RecordType | 'new' | null>(null);
  const { pending, error, fields, save, clear } = useSave();
  const current = editing === 'new' ? null : editing;
  const ids = types.map((x) => x.id);
  const close = () => {
    clear();
    setEditing(null);
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">{t('params.typesIntro')}</p>
        <Button onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('params.addType')}</Button>
      </div>
      <Table>
        <TableHeader>
          <TableRow><TableHead>{t('params.type')}</TableHead><TableHead>{t('params.countsAs')}</TableHead><TableHead>{t('actions')}</TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {types.map((x, i) => {
            const name = localName(locale, x.name, x.name_hi);
            return (
              <TableRow key={x.id}>
                <TableCell className="font-medium"><span className="flex flex-wrap items-center gap-2">{name} <HiddenBadge active={x.active} /></span></TableCell>
                <TableCell>{t(`params.counts.${x.counts_as}`)}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(x)} aria-label={t('editNamed', { name })}><PencilIcon aria-hidden /> {t('edit')}</Button>
                    <RowButtons table="record_types" ids={ids} index={i} name={name} active={x.active} />
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {editing && (
        <FormDialog
          title={current ? t('params.editType') : t('params.addType')} onClose={close} error={error} pending={pending} submitLabel={t('submit')}
          onSubmit={(v) => save(() => saveTypeAction({ ...v, entity, id: current?.id }), () => { toast.success(t('saved', { name: String(v.name) })); close(); })}
        >
          <FormGrid narrow>
            <TextField name="name" label={t('params.type')} required maxLength={80} defaultValue={current?.name} error={fields.name} />
            <TextField name="name_hi" label={t('params.inHindi')} lang="hi" maxLength={80} defaultValue={current?.name_hi ?? ''} error={fields.name_hi} />
            <SelectField name="counts_as" label={t('params.countsAs')} hint={t('params.countsAsHint')} required options={COUNTS_AS.map((c) => ({ value: c, label: t(`params.counts.${c}`) }))} defaultValue={current?.counts_as ?? 'person'} error={fields.counts_as} wide />
          </FormGrid>
        </FormDialog>
      )}
    </div>
  );
}
