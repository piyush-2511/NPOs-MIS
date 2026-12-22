'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CheckIcon, PlusIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { CheckField, FormDialog, FormGrid, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { localName } from '@/lib/i18n/label';
import { cancelLeaveAction, decideLeaveAction, saveLeaveAction } from '../actions';
import type { LeaveBalance, LeaveRow, LeaveType } from '../queries';

const TONE = { pending: 'warn', approved: 'ok', rejected: 'bad', cancelled: 'neutral' } as const;
type Person = { id: string; name: string };

export function LeaveBalances({ types, balances }: { types: LeaveType[]; balances: LeaveBalance[] }) {
  const t = useTranslations('hr.leave');
  const locale = useLocale() as Locale;
  const n = (v: number) => formatNumber(Number(v), locale);
  return (
    <Card className="space-y-3">
      <CardBar>{t('balance')}</CardBar>
      <PlainTable caption={t('balance')} empty={t('noTypes')} numbers={[1, 2, 3, 4]} headers={[t('type'), t('perYear'), t('taken'), t('waiting'), t('left')]}
        rows={types.filter((x) => balances.some((b) => b.type_id === x.id)).map((x) => {
          const b = balances.find((y) => y.type_id === x.id)!;
          return { key: x.id, cells: [localName(locale, x.name, x.name_hi), b.allowed === null ? t('noLimit') : n(b.allowed), n(b.taken), n(b.waiting), b.allowed === null ? '' : n(b.allowed - b.taken)] };
        })} />
    </Card>
  );
}

/** Balances of everyone: what is left of each limited kind of leave, and what was taken of the others. */
export function BalanceTable({ people, types, balances }: { people: Person[]; types: LeaveType[]; balances: LeaveBalance[] }) {
  const t = useTranslations('hr.leave');
  const locale = useLocale() as Locale;
  const shown = types.filter((x) => x.active);
  const by = new Map(balances.map((b) => [`${b.employee_id} ${b.type_id}`, b]));
  return (
    <Card className="space-y-3">
      <CardBar>{t('balanceAll')}</CardBar>
      <p className="text-sm text-muted-foreground">{t('balanceIntro')}</p>
      <PlainTable caption={t('balanceAll')} empty={t('nobody')} numbers={shown.map((_, i) => i + 1)} headers={[t('employee'), ...shown.map((x) => localName(locale, x.name, x.name_hi))]}
        rows={people.filter((p) => shown.some((x) => by.has(`${p.id} ${x.id}`))).map((p) => ({
          key: p.id,
          cells: [p.name, ...shown.map((x) => {
            const b = by.get(`${p.id} ${x.id}`);
            if (!b) return '';
            return b.allowed === null ? t('takenN', { n: formatNumber(Number(b.taken), locale) }) : t('leftOf', { left: formatNumber(b.allowed - b.taken, locale), all: formatNumber(Number(b.allowed), locale) });
          })],
        }))} />
    </Card>
  );
}

export function LeaveTable({ rows, types, people, title, canDecide, mine, balances, action, footer }: {
  rows: LeaveRow[]; types: LeaveType[]; title: string; /** Leave out in the file of one person. */ people?: Person[]; canDecide?: boolean; /** The person's own requests. */ mine?: boolean; balances?: LeaveBalance[]; action?: React.ReactNode; footer?: React.ReactNode;
}) {
  const t = useTranslations('hr.leave');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const { pending, run } = useQuickSave();
  const [asking, setAsking] = useState<{ row: LeaveRow; what: 'reject' | 'cancel' } | null>(null);
  const name = (id: string) => people?.find((p) => p.id === id)?.name ?? '';
  const type = (id: string) => { const x = types.find((y) => y.id === id); return x ? localName(locale, x.name, x.name_hi) : ''; };
  const left = (r: LeaveRow) => { const b = balances?.find((x) => x.employee_id === r.employee_id && x.type_id === r.type_id); return b && b.allowed !== null ? formatNumber(b.allowed - b.taken, locale) : null; };
  const acts = canDecide || mine;
  return (
    <Card className="space-y-3">
      <CardBar>{title}{action}</CardBar>
      <PlainTable caption={title} empty={t('none')} headers={[...(people ? [t('employee')] : []), t('type'), t('dates'), t('days'), t('reason'), t('status'), ...(acts ? [tc('actions')] : [])]}
        rows={rows.map((r) => ({
          key: r.id,
          cells: [
            ...(people ? [name(r.employee_id)] : []), type(r.type_id), r.starts_on === r.ends_on ? formatDate(r.starts_on, locale) : t('fromTo', { from: formatDate(r.starts_on, locale), to: formatDate(r.ends_on, locale) }),
            <span key="d">{formatNumber(Number(r.days), locale)}{r.status === 'pending' && left(r) !== null && <span className="block text-xs text-muted-foreground">{t('leftN', { n: left(r)! })}</span>}</span>, r.reason,
            <span key="s"><Badge tone={TONE[r.status as keyof typeof TONE]}>{t(`statuses.${r.status}`)}</Badge>{r.decision_note && <span className="block text-xs text-muted-foreground">{r.decision_note}</span>}</span>,
            ...(acts ? [
              <div key="a" className="flex flex-wrap gap-1">
                {canDecide && r.status === 'pending' && (
                  <>
                    <Button size="sm" disabled={pending} onClick={() => run(() => decideLeaveAction({ id: r.id, approve: true }), () => toast.success(t('approved')))}><CheckIcon aria-hidden /> {t('approve')}</Button>
                    <Button size="sm" variant="outline" disabled={pending} onClick={() => setAsking({ row: r, what: 'reject' })}><XIcon aria-hidden /> {t('reject')}</Button>
                  </>
                )}
                {(r.status === 'approved' || (mine && r.status === 'pending')) && <Button size="sm" variant="ghost" disabled={pending} onClick={() => setAsking({ row: r, what: 'cancel' })}>{t('cancel')}</Button>}
              </div>,
            ] : []),
          ],
        }))} />
      {footer}
      {asking && <DecideDialog {...asking} onClose={() => setAsking(null)} />}
    </Card>
  );
}

function DecideDialog({ row, what, onClose }: { row: LeaveRow; what: 'reject' | 'cancel'; onClose: () => void }) {
  const t = useTranslations('hr.leave');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog title={t(`${what}Title`)} intro={t(`${what}Intro`)} onClose={onClose} pending={pending} error={error} submitLabel={t(what)}
      onSubmit={(v) => save(() => (what === 'reject' ? decideLeaveAction({ id: row.id, approve: false, note: v.note }) : cancelLeaveAction({ id: row.id, note: v.note })), () => { toast.success(t(`${what}Done`)); onClose(); })}>
      <TextAreaField name="note" label={what === 'reject' ? t('why') : t('note')} required={what === 'reject'} rows={3} maxLength={500} error={fields.note} />
    </FormDialog>
  );
}

/** `people` lets HR enter leave for others. Without it the leave is for `employeeId`. */
export function LeaveButton({ types, balances, people, employeeId, today }: { types: LeaveType[]; balances: LeaveBalance[]; people?: Person[]; employeeId?: string; today: string }) {
  const t = useTranslations('hr.leave');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const { pending, error, fields, save, clear } = useSave();
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState(employeeId ?? '');
  const [typeId, setTypeId] = useState('');
  const [half, setHalf] = useState(false);
  const b = balances.find((x) => x.employee_id === who && x.type_id === typeId);
  const close = () => { setOpen(false); clear(); setTypeId(''); setHalf(false); };
  return (
    <>
      <Button size="sm" variant="quiet" onClick={() => setOpen(true)}><PlusIcon aria-hidden /> {people ? t('addFor') : t('apply')}</Button>
      {open && (
        <FormDialog title={people ? t('addFor') : t('apply')} intro={t('applyIntro')} onClose={close} pending={pending} error={error} submitLabel={t('send')}
          onSubmit={(v) => save(() => saveLeaveAction({ ...v, employee_id: who, half_day: half }), (days) => { toast.success(t('sent', { n: Number(days) })); close(); })}>
          <FormGrid narrow>
            {people && <SelectField name="employee_id" label={t('employee')} required empty={tc('choose')} options={people.map((p) => ({ value: p.id, label: p.name }))} value={who} onChange={(e) => setWho(e.target.value)} error={fields.employee_id} />}
            <SelectField name="type_id" label={t('type')} required empty={tc('choose')} options={types.filter((x) => x.active).map((x) => ({ value: x.id, label: localName(locale, x.name, x.name_hi) }))} value={typeId} onChange={(e) => setTypeId(e.target.value)}
              hint={b ? (b.allowed === null ? t('noLimit') : t('leftN', { n: formatNumber(b.allowed - b.taken, locale) })) : undefined} error={fields.type_id} />
            <TextField name="starts_on" type="date" label={half ? t('day') : t('from')} required defaultValue={today} error={fields.starts_on} />
            {!half && <TextField name="ends_on" type="date" label={t('to')} hint={t('toHint')} error={fields.ends_on} />}
          </FormGrid>
          <CheckField name="half_day" label={t('half')} checked={half} onCheckedChange={(c) => setHalf(c === true)} />
          <TextAreaField name="reason" label={t('reason')} rows={2} maxLength={1000} error={fields.reason} />
        </FormDialog>
      )}
    </>
  );
}
