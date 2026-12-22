'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { CheckField, Form, FormDialog, FormGrid, SelectField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { localName } from '@/lib/i18n/label';
import { deleteHolidayAction, saveHolidayAction, saveHrSettingsAction, saveLeaveTypeAction } from '../actions';
import type { HolidayRow, HrSettings, LeaveType } from '../queries';
import { HOLIDAY_KINDS } from '../schema';

type Branch = { id: string; name: string; active: boolean };

export function HolidayList({ rows, branches, canEdit, today, title }: { rows: HolidayRow[]; branches: Branch[]; canEdit: boolean; today: string; title: string }) {
  const t = useTranslations('hr.holiday');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState<HolidayRow | 'new' | null>(null);
  const { pending, run } = useQuickSave();
  const day = (d: string) => new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`));
  return (
    <Card className="space-y-3">
      <CardBar>{title}{canEdit && <Button size="sm" variant="quiet" onClick={() => setOpen('new')}><PlusIcon aria-hidden /> {t('add')}</Button>}</CardBar>
      <PlainTable caption={title} empty={t('none')} headers={[t('date'), t('weekday'), t('name'), t('kind'), t('branch'), ...(canEdit ? [tc('actions')] : [])]}
        rows={rows.map((h) => ({
          key: h.id,
          cells: [
            formatDate(h.day, locale), day(h.day), localName(locale, h.name, h.name_hi), <Badge key="k" tone={h.kind === 'national' ? 'ok' : h.kind === 'optional' ? 'neutral' : 'warn'}>{t(`kinds.${h.kind}`)}</Badge>, h.branch_id ? branches.find((b) => b.id === h.branch_id)?.name : t('all'),
            ...(canEdit ? [
              <div key="a" className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => setOpen(h)} aria-label={tc('editNamed', { name: h.name })}><PencilIcon aria-hidden /></Button>
                <Button variant="ghost" size="sm" disabled={pending} aria-label={t('delete', { name: h.name })} onClick={() => window.confirm(t('deleteAsk', { name: h.name })) && run(() => deleteHolidayAction({ id: h.id }), () => toast.success(t('deleted')))}><Trash2Icon aria-hidden /></Button>
              </div>,
            ] : []),
          ],
        }))} />
      {open && <HolidayDialog row={open === 'new' ? undefined : open} branches={branches} today={today} onClose={() => setOpen(null)} />}
    </Card>
  );
}

function HolidayDialog({ row, branches, today, onClose }: { row?: HolidayRow; branches: Branch[]; today: string; onClose: () => void }) {
  const t = useTranslations('hr.holiday');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog title={row ? tc('editNamed', { name: row.name }) : t('add')} intro={t('dialogIntro')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveHolidayAction({ ...v, id: row?.id }), () => { toast.success(tc('saved', { name: String(v.name) })); onClose(); })}>
      <FormGrid narrow>
        <TextField name="name" label={t('name')} required maxLength={120} defaultValue={row?.name} error={fields.name} />
        <TextField name="name_hi" label={t('nameHi')} maxLength={120} defaultValue={row?.name_hi ?? ''} error={fields.name_hi} />
        <TextField name="day" type="date" label={t('date')} required defaultValue={row?.day ?? today} error={fields.day} />
        <SelectField name="kind" label={t('kind')} options={HOLIDAY_KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))} defaultValue={row?.kind ?? 'festival'} hint={t('optionalHint')} error={fields.kind} />
        <SelectField name="branch_id" label={t('branch')} empty={t('all')} options={activeOptions(branches, (b) => b.name, row?.branch_id)} defaultValue={row?.branch_id ?? ''} error={fields.branch_id} />
      </FormGrid>
    </FormDialog>
  );
}

export function LeaveTypeList({ rows, canEdit }: { rows: LeaveType[]; canEdit: boolean }) {
  const t = useTranslations('hr.ltype');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState<LeaveType | 'new' | null>(null);
  return (
    <Card className="space-y-3">
      <CardBar>{t('title')}{canEdit && <Button size="sm" variant="quiet" onClick={() => setOpen('new')}><PlusIcon aria-hidden /> {t('add')}</Button>}</CardBar>
      <PlainTable caption={t('title')} empty={t('none')} numbers={[1]} headers={[t('name'), t('days'), t('pay'), t('counting'), tc('status'), ...(canEdit ? [tc('actions')] : [])]}
        rows={rows.map((x) => ({
          key: x.id,
          cells: [
            localName(locale, x.name, x.name_hi), x.days_per_year === null ? t('noLimit') : formatNumber(Number(x.days_per_year), locale), x.paid ? t('paid') : t('unpaid'), x.counts_every_day ? t('everyDay') : t('workingDays'),
            <Badge key="s" tone={x.active ? 'ok' : 'neutral'}>{x.active ? tc('active') : tc('inactive')}</Badge>, ...(canEdit ? [<Button key="a" variant="ghost" size="sm" onClick={() => setOpen(x)} aria-label={tc('editNamed', { name: x.name })}><PencilIcon aria-hidden /></Button>] : []),
          ],
        }))} />
      {open && <LeaveTypeDialog row={open === 'new' ? undefined : open} onClose={() => setOpen(null)} />}
    </Card>
  );
}

function LeaveTypeDialog({ row, onClose }: { row?: LeaveType; onClose: () => void }) {
  const t = useTranslations('hr.ltype');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog title={row ? tc('editNamed', { name: row.name }) : t('add')} intro={row ? t('editIntro') : undefined} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveLeaveTypeAction({ ...v, id: row?.id, active: row ? v.active : true }), () => { toast.success(tc('saved', { name: String(v.name) })); onClose(); })}>
      <FormGrid narrow>
        <TextField name="name" label={t('name')} required maxLength={80} defaultValue={row?.name} error={fields.name} />
        <TextField name="name_hi" label={t('nameHi')} maxLength={80} defaultValue={row?.name_hi ?? ''} error={fields.name_hi} />
        <TextField name="days_per_year" label={t('days')} inputMode="decimal" hint={t('daysHint')} defaultValue={row?.days_per_year ?? ''} error={fields.days_per_year} />
      </FormGrid>
      {row ? <CheckField name="active" label={tc('active')} defaultChecked={row.active} /> : (
        <>
          <CheckField name="paid" label={t('paid')} hint={t('paidHint')} defaultChecked />
          <CheckField name="counts_every_day" label={t('everyDay')} hint={t('everyDayHint')} />
        </>
      )}
    </FormDialog>
  );
}

export function WorkingDaysForm({ settings, categories }: { settings: HrSettings; /** Finance categories; null when the NGO does not use Finance. */ categories: { id: string; name: string; active: boolean }[] | null }) {
  const t = useTranslations('hr.setup');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <Card className="space-y-3">
      <CardBar>{t('days')}</CardBar>
      <Form error={error ?? fields.weekly_off} onSubmit={(v, fd) => save(() => saveHrSettingsAction({ ...v, weekly_off: fd.getAll('off').map(Number) }), () => toast.success(tc('savedShort')))}>
        <fieldset className="flex flex-wrap gap-x-5 gap-y-1">
          <legend className="mb-1 text-sm font-semibold">{t('weeklyOff')}</legend>
          {[1, 2, 3, 4, 5, 6, 7].map((d) => <label key={d} className="flex min-h-11 items-center gap-2 text-sm"><Checkbox name="off" value={String(d)} defaultChecked={settings.weekly_off.includes(d)} /> {t(`weekdays.${d}`)}</label>)}
        </fieldset>
        <CheckField name="half_day_unpaid" label={t('halfDay')} hint={t('halfDayHint')} defaultChecked={settings.half_day_unpaid} />
        {categories && <FormGrid><SelectField name="salary_category_id" label={t('category')} empty={tc('choose')} options={activeOptions(categories, (c) => c.name, settings.salary_category_id)} defaultValue={settings.salary_category_id ?? ''} hint={t('categoryHint')} error={fields.salary_category_id} /></FormGrid>}
        <div className="flex justify-end"><Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('save')}</Button></div>
      </Form>
    </Card>
  );
}
