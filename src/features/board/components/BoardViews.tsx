'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FileUpload } from '@/components/patterns/FileUpload';
import type { StoredFile } from '@/components/patterns/FileField';
import { CheckField, Form, FormDialog, FormGrid, SelectField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Details, ListWithPanel, SidePanel } from '@/components/patterns/SidePanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { activeOptions } from '@/lib/forms/options';
import { termState } from '@/lib/governance/status';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import type { ListValue } from '@/lib/org/lists';
import { deleteBoardMemberAction, saveBoardMemberAction, saveGovernanceSettingsAction } from '../actions';
import type { BoardIds, BoardMember, GovernanceSettings } from '../queries';

type Props = { rows: BoardMember[]; ids: BoardIds[]; roles: ListValue[]; canEdit: boolean; today: string };

export function BoardList({ rows, ids, roles, canEdit, today }: Props) {
  const t = useTranslations('gov.board');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [chosen, setChosen] = useState<string>();
  const [edit, setEdit] = useState<BoardMember | 'new' | null>(null);
  const { pending, run } = useQuickSave();
  const open = rows.find((b) => b.id === chosen) ?? rows[0];
  const role = (b: BoardMember) => roles.find((r) => r.id === b.role_id)?.label ?? '';
  const badge = (b: BoardMember) => {
    const s = termState(today, b.starts_on, b.ends_on);
    return <Badge tone={s === 'current' ? 'ok' : s === 'soon' ? 'warn' : 'neutral'}>{t(`states.${s}`)}</Badge>;
  };
  const ends = (b: BoardMember) => (b.ends_on ? formatDate(b.ends_on, locale) : t('noEnd'));
  const columns: Column<BoardMember>[] = [
    { key: 'name', label: t('name'), cell: (b) => <span className="font-medium">{b.name}</span>, locked: true }, { key: 'role', label: t('role'), cell: role }, { key: 'phone', label: t('phone'), cell: (b) => b.phone ?? '' },
    { key: 'starts', label: t('starts'), cell: (b) => formatDate(b.starts_on, locale) }, { key: 'ends', label: t('ends'), cell: ends }, { key: 'state', label: tc('status'), cell: badge }, { key: 'signs', label: t('signs'), cell: (b) => (b.is_signatory ? t('yes') : t('no')) },
  ];
  const numbers = open && ids.find((x) => x.board_member_id === open.id);
  return (
    <>
      <ListWithPanel panel={open && (
        <SidePanel label={t('chosen')} title={open.name} actions={canEdit && (
          <div className="grid w-full grid-cols-2 gap-2">
            <Button variant="quiet" onClick={() => setEdit(open)}><PencilIcon aria-hidden /> {t('edit')}</Button>
            <Button variant="quiet" disabled={pending} onClick={() => window.confirm(t('deleteAsk', { name: open.name })) && run(() => deleteBoardMemberAction({ id: open.id }), () => { setChosen(undefined); toast.success(t('deleted')); })}><Trash2Icon aria-hidden /> {t('delete')}</Button>
          </div>
        )}>
          {/* A private file: the address checks who asks, so it cannot go through the picture service. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {open.photo_file_id && <img src={`/api/files/${open.photo_file_id}`} alt={t('photoOf', { name: open.name })} className="size-28 rounded-lg object-cover" />}
          <Details items={[[t('role'), role(open)], [tc('status'), badge(open)], [t('email'), open.email], [t('phone'), open.phone], [t('starts'), formatDate(open.starts_on, locale)], [t('ends'), ends(open)], [t('signs'), open.is_signatory ? t('yes') : t('no')],
            [t('pan'), numbers?.pan_last4 && `XXXXXX${numbers.pan_last4}`], [t('aadhaar'), numbers?.aadhaar_last4 && `XXXX XXXX ${numbers.aadhaar_last4}`]]} />
        </SidePanel>
      )}>
        <DataTable columns={columns} rows={rows} total={rows.length} page={1} pageSize={rows.length || 1} paged={false} rowKey={(b) => b.id} viewKey="board" onRowClick={(b) => setChosen(b.id)} rowLabel={(b) => tc('showNamed', { name: b.name })} activeKey={open?.id}
          mobileTitle={(b) => <span className="flex flex-wrap items-center gap-2">{b.name} {badge(b)}</span>} mobileSubtitle={role} empty={t('none')} toolbar={canEdit && <Button onClick={() => setEdit('new')}><PlusIcon aria-hidden /> {t('add')}</Button>} />
      </ListWithPanel>
      {edit && <BoardDialog row={edit === 'new' ? undefined : edit} ids={edit === 'new' ? undefined : ids.find((x) => x.board_member_id === edit.id)} roles={roles} today={today} onClose={() => setEdit(null)} />}
    </>
  );
}

function BoardDialog({ row, ids, roles, today, onClose }: { row?: BoardMember; ids?: BoardIds; roles: ListValue[]; today: string; onClose: () => void }) {
  const t = useTranslations('gov.board');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [photo, setPhoto] = useState<StoredFile | null>(row?.photo_file_id ? { id: row.photo_file_id, name: row.photo?.name ?? t('photo') } : null);
  const [busy, setBusy] = useState(false);
  return (
    <FormDialog title={row ? tc('editNamed', { name: row.name }) : t('add')} onClose={onClose} pending={pending || busy} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveBoardMemberAction({ ...v, id: row?.id, photo_file_id: photo?.id ?? '' }), () => { toast.success(tc('saved', { name: String(v.name) })); onClose(); })}>
      <FormGrid narrow>
        <TextField name="name" label={t('name')} required maxLength={120} defaultValue={row?.name} error={fields.name} />
        <SelectField name="role_id" label={t('role')} required empty={tc('choose')} options={activeOptions(roles, (r) => r.label, row?.role_id)} defaultValue={row?.role_id ?? ''} error={fields.role_id} />
        <TextField name="email" type="email" label={t('email')} hint={t('emailHint')} defaultValue={row?.email ?? ''} error={fields.email} />
        <TextField name="phone" type="tel" label={t('phone')} defaultValue={row?.phone ?? ''} error={fields.phone} />
        <TextField name="starts_on" type="date" label={t('starts')} required defaultValue={row?.starts_on ?? today} error={fields.starts_on} />
        <TextField name="ends_on" type="date" label={t('ends')} hint={t('endsHint')} defaultValue={row?.ends_on ?? ''} error={fields.ends_on} />
        <TextField name="pan" label={t('pan')} maxLength={12} placeholder={ids?.pan_last4 ? `XXXXXX${ids.pan_last4}` : undefined} hint={ids?.pan_last4 ? t('panKeep') : undefined} error={fields.pan} />
        <TextField name="aadhaar_last4" label={t('aadhaar')} inputMode="numeric" maxLength={4} defaultValue={ids?.aadhaar_last4 ?? ''} error={fields.aadhaar_last4} />
        <FileUpload label={t('photo')} purpose="photo" accept="image/*" value={photo} onChange={setPhoto} onBusy={setBusy} error={fields.photo_file_id} />
      </FormGrid>
      <CheckField name="is_signatory" label={t('signs')} hint={t('signsHint')} defaultChecked={row?.is_signatory} />
    </FormDialog>
  );
}

export function GovernanceSettingsForm({ settings, categories }: { settings: GovernanceSettings; categories: { id: string; name: string; active: boolean }[] | null }) {
  const t = useTranslations('gov.setup');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <Card className="space-y-3">
      <CardBar>{t('rules')}</CardBar>
      <Form error={error} onSubmit={(v) => save(() => saveGovernanceSettingsAction(v), () => toast.success(t('saved')))}>
        <p className="max-w-3xl text-sm text-muted-foreground">{t('rulesIntro')}</p>
        <FormGrid>
          <TextField name="board_quorum_percent" label={t('board')} hint={t('boardHint')} inputMode="numeric" required defaultValue={settings.board_quorum_percent} error={fields.board_quorum_percent} />
          <TextField name="general_quorum_percent" label={t('general')} hint={t('generalHint')} inputMode="numeric" required defaultValue={settings.general_quorum_percent} error={fields.general_quorum_percent} />
          <TextField name="min_present" label={t('least')} hint={t('leastHint')} inputMode="numeric" required defaultValue={settings.min_present} error={fields.min_present} />
          {categories && <SelectField name="fee_category_id" label={t('category')} hint={t('categoryHint')} empty={tc('choose')} options={activeOptions(categories, (c) => c.name, settings.fee_category_id)} defaultValue={settings.fee_category_id ?? ''} error={fields.fee_category_id} />}
        </FormGrid>
        <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('save')}</Button></div>
      </Form>
    </Card>
  );
}
