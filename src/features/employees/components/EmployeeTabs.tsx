'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { FlexListTab, FlexSingleTab, type FlexEntry } from '@/components/patterns/FlexTabs';
import { CheckField, Form, FormDialog, FormGrid, SelectField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { InviteDialog, UsernameDialog } from '@/features/staff/components/StaffDialogs';
import type { StaffOptions } from '@/features/staff/queries';
import { rupees, sumMoney } from '@/lib/finance/money';
import type { FlexSection } from '@/lib/forms/flex-values';
import type { Locale } from '@/lib/i18n/config';
import { formatMonth } from '@/lib/i18n/format';
import { deleteEmployeeEntryAction, deletePayAction, linkLoginAction, saveEmployeeEntryAction, saveEmployeePrivateAction, savePayAction } from '../actions';
import type { EmployeeLogin, EmployeePrivate, PayRow } from '../queries';

/** One of the admin's own tabs of the staff file. */
export function EmployeeTab({ employeeId, section, entries, canEdit }: { employeeId: string; section: FlexSection; entries: FlexEntry[]; canEdit: boolean }) {
  const onSave = (entry_id: string | undefined, values: Parameters<Parameters<typeof FlexListTab>[0]['onSave']>[1]) => saveEmployeeEntryAction({ employee_id: employeeId, section_id: section.id, entry_id, values });
  return section.storage === 'single'
    ? <FlexSingleTab section={section} entry={entries[0]} canEdit={canEdit} onSave={onSave} />
    : <FlexListTab section={section} entries={entries} canEdit={canEdit} onSave={onSave} onDelete={(id) => deleteEmployeeEntryAction({ id })} />;
}

/** PAN, Aadhaar, PF, ESI and the bank account. PAN and account number are never shown again, only their last characters. */
export function PrivateTab({ employeeId, data: d, canEdit, name }: { employeeId: string; data: EmployeePrivate; canEdit: boolean; name: string }) {
  const t = useTranslations('hr.priv');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const box = (key: 'aadhaar_last4' | 'uan' | 'esi_number' | 'bank_name' | 'account_holder' | 'ifsc', maxLength: number, fallback = '') => <TextField name={key} label={t(key)} maxLength={maxLength} defaultValue={d?.[key] ?? fallback} error={fields[key]} />;
  return (
    <Card className="space-y-3">
      <CardBar>{t('title')}</CardBar>
      <p className="text-sm text-muted-foreground">{t('intro')}</p>
      <Form key={`${d?.pan_last4}${d?.account_last4}`} error={error} onSubmit={(v) => save(() => saveEmployeePrivateAction({ employee_id: employeeId, ...v }), () => toast.success(tc('saved', { name: t('title') })))}>
        <fieldset disabled={!canEdit} className="contents">
          <FormGrid>
            <TextField name="pan" label={t('pan')} maxLength={12} autoCapitalize="characters" placeholder={d?.pan_last4 ? `XXXXXX${d.pan_last4}` : 'ABCDE1234F'} hint={d?.pan_last4 ? t('keep') : undefined} error={fields.pan} />
            {box('aadhaar_last4', 4)}
            {box('uan', 12)}
            {box('esi_number', 17)}
            {box('bank_name', 120)}
            {box('account_holder', 120, name)}
            <TextField name="account_number" label={t('account_number')} inputMode="numeric" maxLength={24} placeholder={d?.account_last4 ? `XXXXXX${d.account_last4}` : undefined} hint={d?.account_last4 ? t('keep') : undefined} error={fields.account_number} />
            {box('ifsc', 11)}
          </FormGrid>
        </fieldset>
        {canEdit && <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('save')}</Button></div>}
      </Form>
    </Card>
  );
}

const total = (p: PayRow) => sumMoney([p.basic, p.hra, p.other_allowance]);

/** Every salary with the month it started. The newest one is on top. */
export function PayTab({ employeeId, rows, canEdit, startMonth }: { employeeId: string; rows: PayRow[]; canEdit: boolean; /** The month offered for the first salary, or for a raise. */ startMonth: string }) {
  const t = useTranslations('hr.pay');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState<PayRow | 'new' | null>(null);
  const { pending, run } = useQuickSave();
  return (
    <Card className="space-y-3">
      <CardBar>{t('title')}{canEdit && <Button size="sm" variant="quiet" onClick={() => setOpen('new')}><PlusIcon aria-hidden /> {rows.length ? t('change') : t('first')}</Button>}</CardBar>
      <p className="text-sm text-muted-foreground">{t('intro')}</p>
      <PlainTable caption={t('title')} empty={t('none')} numbers={[1, 2, 3, 4]} headers={[t('from'), t('basic'), t('hra'), t('other'), t('total'), t('kept'), ...(canEdit ? [tc('actions')] : [])]}
        rows={rows.map((p) => ({
          key: p.id,
          cells: [
            formatMonth(p.starts_on.slice(0, 7), locale), ...[p.basic, p.hra, p.other_allowance, total(p)].map((n) => rupees(n, locale)),
            [p.pf_member && (p.pf_above_ceiling ? t('pfFull') : t('pf')), p.esi_member && t('esi'), p.professional_tax > 0 && `${t('pt')} ${rupees(p.professional_tax, locale)}`, p.tds > 0 && `${t('tds')} ${rupees(p.tds, locale)}`].filter(Boolean).join(', '),
            ...(canEdit ? [
              <div key="a" className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => setOpen(p)} aria-label={tc('edit')}><PencilIcon aria-hidden /></Button>
                <Button variant="ghost" size="sm" disabled={pending} aria-label={t('remove')} onClick={() => window.confirm(t('removeAsk')) && run(() => deletePayAction({ id: p.id }), () => toast.success(t('removed')))}><Trash2Icon aria-hidden /></Button>
              </div>,
            ] : []),
          ],
        }))} />
      {open && <PayDialog employeeId={employeeId} row={open === 'new' ? undefined : open} last={rows[0]} startMonth={startMonth} onClose={() => setOpen(null)} />}
    </Card>
  );
}

function PayDialog({ employeeId, row, last, startMonth, onClose }: { employeeId: string; row?: PayRow; last?: PayRow; startMonth: string; onClose: () => void }) {
  const t = useTranslations('hr.pay');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [pf, setPf] = useState((row ?? last)?.pf_member ?? false);
  const from = row ?? last;
  const money = (name: 'basic' | 'hra' | 'other_allowance' | 'professional_tax' | 'tds', label: string, hint?: string) =>
    <TextField name={name} label={label} hint={hint} inputMode="decimal" required={name === 'basic'} defaultValue={from ? String(from[name]) : name === 'basic' ? '' : '0'} error={fields[name]} />;
  return (
    <FormDialog title={row ? t('edit') : last ? t('change') : t('first')} intro={t('dialogIntro')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => savePayAction({ ...v, id: row?.id, employee_id: employeeId }), () => { toast.success(tc('saved', { name: t('title') })); onClose(); })}>
      <FormGrid narrow>
        <TextField name="starts_on" type="month" label={t('from')} required defaultValue={row?.starts_on.slice(0, 7) ?? startMonth} error={fields.starts_on} />
        {money('basic', t('basic'))}
        {money('hra', t('hra'))}
        {money('other_allowance', t('other'))}
        {money('professional_tax', t('pt'), t('monthly'))}
        {money('tds', t('tds'), t('monthly'))}
      </FormGrid>
      <CheckField name="pf_member" label={t('pfMember')} checked={pf} onCheckedChange={(c) => setPf(c === true)} />
      {pf && <CheckField name="pf_above_ceiling" label={t('pfAbove')} hint={t('pfAboveHint')} defaultChecked={from?.pf_above_ceiling} />}
      <CheckField name="esi_member" label={t('esiMember')} hint={t('esiHint')} defaultChecked={from?.esi_member} />
    </FormDialog>
  );
}

/** The app login of a person: connect a user who exists, or make a new login. */
export function LoginBox({ employee, login, canEdit, options, loginUrl }: {
  employee: { id: string; name: string; email: string | null }; login: EmployeeLogin; canEdit: boolean; /** Only for those who may add users. */ options: StaffOptions | null; loginUrl: string;
}) {
  const t = useTranslations('hr.login');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const { pending: unlinking, run } = useQuickSave();
  // The page is loaded again as soon as the login exists. The dialog stays, because it still shows the one-time password.
  const [kept] = useState(options);
  const may = canEdit && (options ?? kept);
  return (
    <Card className="space-y-3">
      <CardBar>{t('title')}</CardBar>
      <p className="text-sm text-muted-foreground">{t('intro')}</p>
      {may && <div className={login.current ? 'hidden' : 'flex flex-wrap gap-2'}><UsernameDialog options={may} loginUrl={loginUrl} employee={employee} /><InviteDialog options={may} employee={employee} /></div>}
      {login.current ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm">{t('current', { name: login.current })}</p>
          {canEdit && <Button size="sm" variant="outline" disabled={unlinking} onClick={() => window.confirm(t('unlinkAsk')) && run(() => linkLoginAction({ id: employee.id, member_id: '' }), () => toast.success(tc('savedShort')))}>{t('unlink')}</Button>}
        </div>
      ) : (
        <>
          {login.invited && <p role="status" className="rounded-md bg-info-bg px-3 py-2 text-sm text-info-fg">{t('invited', { email: login.invited })}</p>}
          {canEdit && !may && <p className="text-sm text-muted-foreground">{t('askAdmin')}</p>}
          {canEdit && login.free.length > 0 && (
            <Form error={error} onSubmit={(v) => save(() => linkLoginAction({ id: employee.id, ...v }), () => toast.success(tc('savedShort')))}>
              <div className="flex flex-wrap items-end gap-3">
                <SelectField name="member_id" label={t('existing')} options={login.free} empty={tc('choose')} error={fields.member_id} />
                <Button type="submit" variant="outline" disabled={pending}>{t('link')}</Button>
              </div>
            </Form>
          )}
        </>
      )}
    </Card>
  );
}
