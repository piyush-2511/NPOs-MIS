'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FormDialog, FormGrid, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { withParams } from '@/lib/views/filters';
import { saveFlashUpdateAction, setFlashUpdateStatusAction } from '../actions';
import type { FlashUpdateRow } from '../queries';
import { AUDIENCES } from '../schema';

type Place = { id: string; name: string; active: boolean };
type Props = {
  rows: FlashUpdateRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null;
  branches: Place[]; departments: Place[]; today: string;
};

export function FlashUpdatesList({ rows, total, page, pageSize, sort, branches, departments, today }: Props) {
  const t = useTranslations('admin');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [editing, setEditing] = useState<FlashUpdateRow | null>(null);
  const { pending, error, fields, save, clear } = useSave();
  const quick = useQuickSave();
  const adding = sp.get('add') === '1';
  const nameOf = (list: Place[], id: string | null) => list.find((x) => x.id === id)?.name ?? t('flash.every');
  const state = (u: FlashUpdateRow) => (!u.active ? 'stopped' : u.ends_on < today ? 'ended' : u.starts_on > today ? 'later' : 'showing');

  function close() {
    clear();
    setEditing(null);
    if (adding) router.replace(`${path}${withParams(sp.toString(), { add: undefined })}`, { scroll: false });
  }
  const columns: Column<FlashUpdateRow>[] = [
    { key: 'name', label: t('flash.name'), cell: (u) => <span className="font-medium">{u.name}</span>, sortable: true, locked: true },
    { key: 'audience', label: t('flash.audience'), cell: (u) => t(`flash.audiences.${u.audience}`) },
    { key: 'place', label: t('flash.for'), cell: (u) => [nameOf(branches, u.branch_id), nameOf(departments, u.department_id)].filter((v, i, a) => a.indexOf(v) === i).join(', ') },
    { key: 'starts_on', label: t('flash.start'), cell: (u) => formatDate(u.starts_on, locale), sortable: true },
    { key: 'ends_on', label: t('flash.end'), cell: (u) => formatDate(u.ends_on, locale), sortable: true },
    { key: 'status', label: t('status'), cell: (u) => <Badge tone={state(u) === 'showing' ? 'ok' : state(u) === 'later' ? 'info' : 'neutral'}>{t(`flash.states.${state(u)}`)}</Badge>, locked: true },
    {
      key: 'actions', label: t('actions'), cell: (u) => (
        <div className="flex gap-1">
          <Button variant="ghost" size="sm" onClick={() => setEditing(u)} aria-label={t('editNamed', { name: u.name })}><PencilIcon aria-hidden /> {t('edit')}</Button>
          <Button
            variant="ghost" size="sm" disabled={quick.pending}
            onClick={() => quick.run(() => setFlashUpdateStatusAction({ id: u.id, active: !u.active }), () => toast.success(t('saved', { name: u.name })))}
          >
            {u.active ? t('flash.stop') : t('flash.showAgain')}
          </Button>
        </div>
      ),
    },
  ];
  const places = (list: Place[], current?: string | null) => list.filter((x) => x.active || x.id === current).map((x) => ({ value: x.id, label: x.name }));

  return (
    <>
      <DataTable
        columns={columns} rows={rows} rowKey={(u) => u.id} total={total} page={page} pageSize={pageSize} sort={sort}
        mobileTitle={(u) => <span className="flex flex-wrap items-center gap-2">{u.name} <Badge tone={state(u) === 'showing' ? 'ok' : 'neutral'}>{t(`flash.states.${state(u)}`)}</Badge></span>}
        toolbar={<Button onClick={() => router.push(`${path}${withParams(sp.toString(), { add: '1' })}`, { scroll: false })}><PlusIcon aria-hidden /> {t('flash.add')}</Button>}
      />
      {(adding || editing) && (
        <FormDialog
          key={editing?.id ?? 'new'} title={editing ? t('flash.edit') : t('flash.add')} onClose={close} error={error} pending={pending} submitLabel={t('submit')}
          onSubmit={(v) => save(() => saveFlashUpdateAction({ ...v, id: editing?.id }), () => { toast.success(t('saved', { name: String(v.name) })); close(); })}
        >
          <FormGrid narrow>
            <SelectField name="audience" label={t('flash.audience')} required options={AUDIENCES.map((a) => ({ value: a, label: t(`flash.audiences.${a}`) }))} defaultValue={editing?.audience ?? 'organization'} error={fields.audience} hint={t('flash.audienceHint')} wide />
            <SelectField name="branch_id" label={t('flash.branch')} options={places(branches, editing?.branch_id)} empty={t('flash.everyBranch')} defaultValue={editing?.branch_id ?? ''} error={fields.branch_id} />
            <SelectField name="department_id" label={t('flash.department')} options={places(departments, editing?.department_id)} empty={t('flash.everyDepartment')} defaultValue={editing?.department_id ?? ''} error={fields.department_id} />
            <TextField name="name" label={t('flash.name')} required maxLength={120} defaultValue={editing?.name} error={fields.name} wide />
            <TextField name="starts_on" type="date" label={t('flash.start')} required defaultValue={editing?.starts_on ?? today} error={fields.starts_on} />
            <TextField name="ends_on" type="date" label={t('flash.end')} required defaultValue={editing?.ends_on} error={fields.ends_on} />
            <TextAreaField name="description" label={t('flash.description')} required maxLength={2000} defaultValue={editing?.description} error={fields.description} wide />
          </FormGrid>
        </FormDialog>
      )}
    </>
  );
}
