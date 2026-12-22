'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { CheckField, FormDialog, FormGrid, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/i18n/config';
import { formatINR } from '@/lib/i18n/format';
import { activeOptions } from '@/lib/forms/options';
import { saveCatalogueAction } from '../actions';
import type { ServiceChoices, ServiceItem } from '../queries';

type Props = { rows: ServiceItem[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; choices: Pick<ServiceChoices, 'departments' | 'lists'> };

/** The NGO's list of services: what it can schedule and give. */
export function CatalogueList({ choices, ...table }: Props) {
  const t = useTranslations('work.svc');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [editing, setEditing] = useState<ServiceItem | 'new' | null>(null);
  const label = (list: { id: string; label?: string; name?: string }[], id: string) => { const x = list.find((i) => i.id === id); return x?.label ?? x?.name ?? ''; };
  const columns: Column<ServiceItem>[] = [
    { key: 'code', label: t('code'), cell: (s) => s.code, sortable: true },
    { key: 'name', label: t('name'), cell: (s) => <span className="font-medium">{s.name}</span>, sortable: true, locked: true },
    { key: 'description', label: t('description'), cell: (s) => <span className="line-clamp-2">{s.description}</span> },
    { key: 'type', label: t('type'), cell: (s) => label(choices.lists.service_type, s.type_id) },
    { key: 'department', label: t('department'), cell: (s) => label(choices.departments, s.department_id) },
    { key: 'charges', label: t('charges'), cell: (s) => formatINR(s.charges, locale) },
    { key: 'active', label: tc('status'), cell: (s) => <Badge tone={s.active ? 'ok' : 'neutral'}>{s.active ? tc('active') : tc('inactive')}</Badge> },
    { key: 'edit', label: tc('actions'), cell: (s) => <Button size="sm" variant="ghost" onClick={() => setEditing(s)} aria-label={tc('editNamed', { name: s.name })}><PencilIcon aria-hidden /></Button>, locked: true },
  ];
  return (
    <>
      <DataTable
        {...table} columns={columns} rowKey={(s) => s.id} viewKey="services-catalogue" empty={t('noServices')}
        mobileTitle={(s) => s.name} mobileSubtitle={(s) => `${s.code} · ${label(choices.departments, s.department_id)}`}
        toolbar={<Button onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('addService')}</Button>}
      />
      {editing && <CatalogueDialog item={editing === 'new' ? undefined : editing} choices={choices} onClose={() => setEditing(null)} />}
    </>
  );
}

function CatalogueDialog({ item, choices, onClose }: { item?: ServiceItem; choices: Props['choices']; onClose: () => void }) {
  const t = useTranslations('work.svc');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={item ? item.name : t('addService')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveCatalogueAction({ ...v, id: item?.id } as Parameters<typeof saveCatalogueAction>[0]), () => {
        toast.success(tc('saved', { name: String(v.name) }));
        onClose();
      })}
    >
      <FormGrid>
        <TextField name="code" label={t('code')} required maxLength={20} defaultValue={item?.code} error={fields.code} />
        <TextField name="name" label={t('name')} required maxLength={120} defaultValue={item?.name} error={fields.name} />
        <SelectField name="type_id" label={t('type')} required options={activeOptions(choices.lists.service_type, (x) => x.label, item?.type_id)} empty={tc('choose')} defaultValue={item?.type_id ?? ''} error={fields.type_id} />
        <SelectField name="department_id" label={t('department')} required options={activeOptions(choices.departments, (x) => x.name, item?.department_id)} empty={tc('choose')} defaultValue={item?.department_id ?? ''} error={fields.department_id} />
        <SelectField name="group_type" label={t('groupType')} required options={(['individual', 'group', 'both'] as const).map((k) => ({ value: k, label: t(`group.${k}`) }))} defaultValue={item?.group_type ?? 'individual'} />
        <TextField name="effort" label={t('effort')} maxLength={120} defaultValue={item?.effort ?? ''} hint={t('effortHint')} error={fields.effort} />
        <TextField name="charges" label={t('charges')} inputMode="decimal" defaultValue={String(item?.charges ?? 0)} error={fields.charges} />
        <TextField name="cost" label={t('cost')} inputMode="decimal" defaultValue={String(item?.cost ?? 0)} error={fields.cost} />
        <TextAreaField name="description" label={t('description')} rows={2} maxLength={2000} defaultValue={item?.description ?? ''} error={fields.description} wide />
        <TextAreaField name="outcome" label={t('outcome')} rows={2} maxLength={500} defaultValue={item?.outcome ?? ''} error={fields.outcome} wide />
        <CheckField name="external" label={t('external')} hint={t('externalHint')} defaultChecked={item?.external ?? false} />
        <CheckField name="active" label={tc('active')} defaultChecked={item?.active ?? true} />
      </FormGrid>
    </FormDialog>
  );
}
