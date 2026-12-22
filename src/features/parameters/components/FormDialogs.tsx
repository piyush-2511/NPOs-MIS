'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CheckField, FormDialog, FormGrid, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { localName } from '@/lib/i18n/label';
import { saveFieldAction, saveSectionAction } from '../actions';
import type { Field, FormSetup, RecordType, Section } from '../queries';
import { FIELD_TYPES, isChoice, isNumber, STORAGE } from '../schema';
import { TypePicker } from './parts';

const useTypeOptions = (types: RecordType[], chosen: string[]) => {
  const locale = useLocale();
  return types.filter((x) => x.active || chosen.includes(x.id)).map((x) => ({ id: x.id, name: localName(locale, x.name, x.name_hi) }));
};

export function SectionDialog({ entity, section, types, onClose }: { entity: string; section?: Section; types: RecordType[]; onClose: () => void }) {
  const t = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [storage, setStorage] = useState<string>(section?.storage ?? 'single');
  const [picked, setPicked] = useState(section?.types ?? []);
  const options = useTypeOptions(types, picked);
  const needed = section?.fields.some((f) => f.locked);
  return (
    <FormDialog
      title={section ? t('params.editSection') : t('params.addSection')} onClose={onClose} error={error} pending={pending} submitLabel={t('submit')}
      onSubmit={(v) => save(() => saveSectionAction({ ...v, entity, storage, id: section?.id, types: picked }), () => { toast.success(t('saved', { name: String(v.name) })); onClose(); })}
    >
      <FormGrid narrow>
        <TextField name="name" label={t('params.sectionName')} required maxLength={80} defaultValue={section?.name} error={fields.name} />
        <TextField name="name_hi" label={t('params.inHindi')} lang="hi" maxLength={80} defaultValue={section?.name_hi ?? ''} error={fields.name_hi} />
        {!section && (
          <SelectField name="storage" label={t('params.storageLabel')} hint={t(`params.storageHint.${storage}`)} required options={STORAGE.map((s) => ({ value: s, label: t(`params.storage.${s}`) }))} value={storage} onChange={(e) => setStorage(e.target.value)} wide />
        )}
      </FormGrid>
      {storage !== 'main' && <CheckField name="is_private" label={t('params.private')} hint={t('params.privateHint')} defaultChecked={section?.is_private} />}
      {!needed && <TypePicker types={options} value={picked} onChange={setPicked} />}
    </FormDialog>
  );
}

export function FieldDialog({ entity, section, field, setup, onClose }: { entity: string; section: Section; field?: Field; setup: FormSetup; onClose: () => void }) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const { pending, error, fields, save } = useSave();
  const [type, setType] = useState<string>(field?.type ?? 'text');
  const [list, setList] = useState(field?.list_id ?? '');
  const [picked, setPicked] = useState(field?.types ?? []);
  const options = useTypeOptions(setup.types, picked);
  const onFirstForm = section.storage === 'main';
  const places = setup.sections.filter((s) => s.storage === 'main');
  return (
    <FormDialog
      title={field ? t('params.editField') : t('params.addField')} intro={localName(locale, section.name, section.name_hi)} onClose={onClose} error={error} pending={pending} submitLabel={t('submit')}
      onSubmit={(v) =>
        save(() => saveFieldAction({ section_id: section.id, ...v, entity, id: field?.id, types: picked }), () => { toast.success(t('saved', { name: String(v.label) })); onClose(); })
      }
    >
      <FormGrid narrow>
        <TextField name="label" label={t('params.field')} required maxLength={120} defaultValue={field?.label} error={fields.label} />
        <TextField name="label_hi" label={t('params.inHindi')} lang="hi" maxLength={120} defaultValue={field?.label_hi ?? ''} error={fields.label_hi} />
        {!field && (
          <SelectField name="type" label={t('params.fieldType')} hint={t('params.typeFixed')} required options={FIELD_TYPES.map((x) => ({ value: x, label: t(`params.types.${x}`) }))} value={type} onChange={(e) => setType(e.target.value)} error={fields.type} />
        )}
        {!field && isChoice(type) && (
          <SelectField
            name="list_id" label={t('params.list')} required empty={t('choose')} value={list} onChange={(e) => setList(e.target.value)} error={fields.list_id}
            options={[{ value: 'new', label: t('params.newList') }, ...setup.lists.map((l) => ({ value: l.id, label: localName(locale, l.name, l.name_hi) }))]}
          />
        )}
        {!field && isChoice(type) && list === 'new' && <TextField name="list_name" label={t('params.listName')} hint={t('params.newListHint')} required maxLength={80} error={fields.list_name} />}
        {isNumber(type) && (
          <>
            <TextField name="min_value" type="number" step="any" label={t('params.min')} defaultValue={field?.min_value ?? ''} error={fields.min_value} />
            <TextField name="max_value" type="number" step="any" label={t('params.max')} defaultValue={field?.max_value ?? ''} error={fields.max_value} />
          </>
        )}
        {field && onFirstForm && places.length > 1 && (
          <SelectField name="section_id" label={t('params.place')} options={places.map((s) => ({ value: s.id, label: localName(locale, s.name, s.name_hi) }))} defaultValue={field.section_id} error={fields.section_id} />
        )}
        <TextField name="help" label={t('params.help')} maxLength={300} defaultValue={field?.help ?? ''} error={fields.help} wide />
      </FormGrid>
      <div className="grid sm:grid-cols-2">
        {/* A locked box is not sent by the browser, so the server keeps such a field required. */}
        <CheckField name="required" label={t('params.required')} hint={field?.locked ? t('params.lockedHint') : undefined} defaultChecked={field?.required} disabled={field?.locked} />
        {onFirstForm && <CheckField name="searchable" label={t('params.searchable')} defaultChecked={field?.searchable} />}
        {onFirstForm && <CheckField name="show_in_list" label={t('params.inList')} defaultChecked={field?.show_in_list} />}
      </div>
      {!field?.locked && <TypePicker types={options} value={picked} onChange={setPicked} />}
    </FormDialog>
  );
}
