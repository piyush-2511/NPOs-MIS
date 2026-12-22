'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { CheckField, FormDialog, FormGrid, FormSection, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { activeOptions } from '@/lib/forms/options';
import { saveProviderAction } from '../actions';
import type { Provider, ServiceChoices } from '../queries';

type Props = {
  rows: Provider[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null;
  choices: Pick<ServiceChoices, 'lists' | 'people'>; canEdit: boolean;
};
const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;

/** The people and agencies who give the services. A provider who is one of the NGO's users can see "My sessions". */
export function ProviderList({ choices, canEdit, ...table }: Props) {
  const t = useTranslations('work.svc');
  const tc = useTranslations('admin');
  const [editing, setEditing] = useState<Provider | 'new' | null>(null);
  const columns: Column<Provider>[] = [
    { key: 'code', label: t('providerCode'), cell: (p) => p.code, sortable: true },
    { key: 'name', label: t('providerName'), cell: (p) => <span className="font-medium">{p.name}</span>, sortable: true, locked: true },
    { key: 'type', label: t('providerType'), cell: (p) => choices.lists.provider_type.find((x) => x.id === p.type_id)?.label ?? '' },
    { key: 'user', label: t('user'), cell: (p) => choices.people.find((x) => x.memberId === p.member_id)?.name ?? '' },
    { key: 'days', label: t('weekdays'), cell: (p) => p.weekdays.map((d) => t(`days.${d}`)).join(', ') },
    { key: 'mobile', label: t('mobile'), cell: (p) => p.mobile ?? p.phone ?? '' },
    { key: 'active', label: tc('status'), cell: (p) => <Badge tone={p.active ? 'ok' : 'neutral'}>{p.active ? tc('active') : tc('inactive')}</Badge> },
    ...(canEdit ? [{ key: 'edit', label: tc('actions'), locked: true, cell: (p: Provider) => <Button size="sm" variant="ghost" onClick={() => setEditing(p)} aria-label={tc('editNamed', { name: p.name })}><PencilIcon aria-hidden /></Button> }] : []),
  ];
  return (
    <>
      <DataTable
        {...table} columns={columns} rowKey={(p) => p.id} viewKey="service-providers" empty={t('noProviders')}
        mobileTitle={(p) => p.name} mobileSubtitle={(p) => p.code}
        toolbar={canEdit && <Button onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('addProvider')}</Button>}
      />
      {editing && <ProviderDialog item={editing === 'new' ? undefined : editing} choices={choices} onClose={() => setEditing(null)} />}
    </>
  );
}

function ProviderDialog({ item, choices, onClose }: { item?: Provider; choices: Props['choices']; onClose: () => void }) {
  const t = useTranslations('work.svc');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const people = choices.people.map((p) => ({ id: p.memberId, name: p.name, active: p.active }));
  return (
    <FormDialog
      title={item ? item.name : t('addProvider')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v, fd) => save(() => saveProviderAction({ ...v, id: item?.id, weekdays: fd.getAll('weekdays').map(String) } as unknown as Parameters<typeof saveProviderAction>[0]), () => {
        toast.success(tc('saved', { name: String(v.name) }));
        onClose();
      })}
    >
      <FormGrid>
        <TextField name="code" label={t('providerCode')} required maxLength={20} defaultValue={item?.code} error={fields.code} />
        <TextField name="name" label={t('providerName')} required maxLength={120} defaultValue={item?.name} error={fields.name} />
        <SelectField name="type_id" label={t('providerType')} options={activeOptions(choices.lists.provider_type, (x) => x.label, item?.type_id ?? undefined)} empty={tc('choose')} defaultValue={item?.type_id ?? ''} error={fields.type_id} />
        <SelectField name="member_id" label={t('user')} hint={t('userHint')} options={activeOptions(people, (x) => x.name, item?.member_id ?? undefined)} empty={tc('choose')} defaultValue={item?.member_id ?? ''} error={fields.member_id} />
        <SelectField name="availability" label={t('availability')} options={(['full_time', 'part_time', 'on_call'] as const).map((k) => ({ value: k, label: t(`avail.${k}`) }))} empty={tc('choose')} defaultValue={item?.availability ?? ''} />
        <TextField name="mobile" label={t('mobile')} inputMode="tel" maxLength={20} defaultValue={item?.mobile ?? ''} error={fields.mobile} />
        <TextField name="phone" label={t('phone')} inputMode="tel" maxLength={20} defaultValue={item?.phone ?? ''} error={fields.phone} />
        <TextField name="email" label={t('email')} type="email" maxLength={254} defaultValue={item?.email ?? ''} error={fields.email} />
        <TextAreaField name="address" label={t('address')} rows={2} maxLength={500} defaultValue={item?.address ?? ''} error={fields.address} wide />
      </FormGrid>
      <FormSection title={t('weekdays')}>
        <fieldset className="grid grid-cols-2 gap-x-4 sm:grid-cols-4">
          <legend className="sr-only">{t('weekdays')}</legend>
          {DAYS.map((d) => <CheckField key={d} name="weekdays" value={String(d)} label={t(`days.${d}`)} defaultChecked={item?.weekdays.includes(d)} />)}
        </fieldset>
      </FormSection>
      <CheckField name="active" label={tc('active')} defaultChecked={item?.active ?? true} />
    </FormDialog>
  );
}
