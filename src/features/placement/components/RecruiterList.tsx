'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { CheckField, FormDialog, FormGrid, FormSection, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { activeOptions } from '@/lib/forms/options';
import { saveRecruiterAction } from '../actions';
import type { PlacementChoices, Recruiter } from '../queries';

type Props = { rows: Recruiter[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; lists: PlacementChoices['lists']; canEdit: boolean };

/** Companies that hire the NGO's beneficiaries, and where the talks with each stand. */
export function RecruiterList({ lists, canEdit, ...table }: Props) {
  const t = useTranslations('work.place');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [editing, setEditing] = useState<Recruiter | 'new' | null>(null);
  const label = (list: { id: string; label: string }[], id: string | null) => list.find((x) => x.id === id)?.label ?? '';
  const columns: Column<Recruiter>[] = [
    { key: 'code', label: t('code'), cell: (r) => r.code, sortable: true },
    { key: 'name', label: t('recruiter'), cell: (r) => <span className="font-medium">{r.name}</span>, sortable: true, locked: true },
    { key: 'sector', label: t('sector'), cell: (r) => label(lists.job_sector, r.sector_id) },
    { key: 'contact', label: t('contact'), cell: (r) => [r.contact_name, r.phone].filter(Boolean).join(' · ') },
    { key: 'city', label: t('city'), cell: (r) => r.city ?? '' },
    { key: 'stage', label: t('stage'), cell: (r) => label(lists.partnership_stage, r.stage_id) },
    { key: 'last_contact_on', label: t('lastContact'), cell: (r) => (r.last_contact_on ? formatDate(r.last_contact_on, locale) : ''), sortable: true },
    { key: 'active', label: tc('status'), cell: (r) => <Badge tone={r.active ? 'ok' : 'neutral'}>{r.active ? tc('active') : tc('inactive')}</Badge> },
    ...(canEdit ? [{ key: 'edit', label: tc('actions'), locked: true, cell: (r: Recruiter) => <Button size="sm" variant="ghost" onClick={() => setEditing(r)} aria-label={tc('editNamed', { name: r.name })}><PencilIcon aria-hidden /></Button> }] : []),
  ];
  return (
    <>
      <DataTable
        {...table} columns={columns} rowKey={(r) => r.id} viewKey="recruiters" empty={t('noRecruiters')}
        mobileTitle={(r) => r.name} mobileSubtitle={(r) => `${r.code} · ${label(lists.partnership_stage, r.stage_id)}`}
        toolbar={canEdit && <Button onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('addRecruiter')}</Button>}
      />
      {editing && <RecruiterDialog item={editing === 'new' ? undefined : editing} lists={lists} onClose={() => setEditing(null)} />}
    </>
  );
}

function RecruiterDialog({ item, lists, onClose }: { item?: Recruiter; lists: PlacementChoices['lists']; onClose: () => void }) {
  const t = useTranslations('work.place');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const text = (k: keyof Recruiter) => ({ name: k, defaultValue: (item?.[k] as string | null) ?? '', error: fields[k] });
  return (
    <FormDialog
      title={item ? item.name : t('addRecruiter')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveRecruiterAction({ ...v, id: item?.id, active: v.active ?? (item ? '' : 'on') } as unknown as Parameters<typeof saveRecruiterAction>[0]), () => {
        toast.success(tc('saved', { name: String(v.name) }));
        onClose();
      })}
    >
      <FormSection title={t('company')}>
        <FormGrid>
          <TextField {...text('name')} label={t('recruiter')} required maxLength={160} />
          <TextField {...text('code')} label={t('code')} required maxLength={20} />
          <SelectField name="sector_id" label={t('sector')} required options={activeOptions(lists.job_sector, (x) => x.label, item?.sector_id)} empty={tc('choose')} defaultValue={item?.sector_id ?? ''} error={fields.sector_id} />
          <SelectField name="stage_id" label={t('stage')} required options={activeOptions(lists.partnership_stage, (x) => x.label, item?.stage_id)} empty={tc('choose')} defaultValue={item?.stage_id ?? ''} error={fields.stage_id} />
          <TextField {...text('website')} label={t('website')} type="url" maxLength={200} placeholder="https://" />
          <TextField {...text('last_contact_on')} label={t('lastContact')} type="date" />
        </FormGrid>
      </FormSection>
      <FormSection title={t('contact')}>
        <FormGrid>
          <TextField {...text('contact_name')} label={t('contactName')} required maxLength={120} />
          <TextField {...text('designation')} label={t('designation')} maxLength={120} />
          <TextField {...text('phone')} label={t('phone')} type="tel" maxLength={20} />
          <TextField {...text('email')} label={t('email')} type="email" required maxLength={254} />
        </FormGrid>
      </FormSection>
      <FormSection title={t('address')}>
        <FormGrid>
          <TextField {...text('address_1')} label={t('address1')} maxLength={160} />
          <TextField {...text('address_2')} label={t('address2')} maxLength={160} />
          <TextField {...text('city')} label={t('city')} maxLength={80} />
          <TextField {...text('district')} label={t('district')} maxLength={80} />
          <TextField {...text('state')} label={t('state')} maxLength={80} />
          <TextField {...text('pin_code')} label={t('pin')} maxLength={10} inputMode="numeric" />
        </FormGrid>
      </FormSection>
      {item && <CheckField name="active" label={tc('active')} defaultChecked={item.active} />}
    </FormDialog>
  );
}
