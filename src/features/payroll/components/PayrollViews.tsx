'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { FileTextIcon, MailIcon, PencilIcon, PlusIcon, RefreshCwIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { CheckField, Form, FormDialog, FormGrid, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { KpiCards } from '@/components/patterns/KpiCards';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { rupees, sumMoney } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatMonth, formatNumber } from '@/lib/i18n/format';
import { adjustLineAction, approvePayrollAction, askApprovalAction, emailPayslipsAction, exportBankListAction, exportPayrollAction, payPayrollAction, preparePayrollAction, reopenPayrollAction, saveRateAction } from '../actions';
import type { PayLine, PayrollRun, RateRow, RunRow } from '../queries';

const TONE = { draft: 'warn', approved: 'info', paid: 'ok' } as const;
function StatusBadge({ status }: { status: string }) {
  const t = useTranslations('hr.roll');
  return <Badge tone={TONE[status as keyof typeof TONE]}>{t(`statuses.${status}`)}</Badge>;
}

export function RunList({ runs, canPrepare, month }: { runs: RunRow[]; canPrepare: boolean; /** The month offered: usually the last one that is not done. */ month: string }) {
  const t = useTranslations('hr.roll');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { pending, error, save } = useSave();
  return (
    <>
      {canPrepare && (
        <Card className="space-y-3">
          <CardBar>{t('prepare')}</CardBar>
          <p className="text-sm text-muted-foreground">{t('prepareIntro')}</p>
          <Form error={error} onSubmit={(v) => (runs.some((r) => r.month.startsWith(String(v.month))) ? router.push(`/hr/payroll/${v.month}`) : save(() => preparePayrollAction(v), (m) => router.push(`/hr/payroll/${m}`)))}>
            <div className="flex flex-wrap items-end gap-3"><TextField name="month" type="month" label={t('month')} defaultValue={month} required /><Button type="submit" disabled={pending}>{t('open')}</Button></div>
          </Form>
        </Card>
      )}
      <Card className="space-y-3">
        <CardBar>{t('runs')}</CardBar>
        <PlainTable caption={t('runs')} empty={t('none')} numbers={[1, 2, 3]} headers={[t('month'), t('people'), t('gross'), t('net'), t('status'), t('paidOn')]}
          rows={runs.map((r) => ({ key: r.id, cells: [<Link key="m" href={`/hr/payroll/${r.month.slice(0, 7)}`}>{formatMonth(r.month.slice(0, 7), locale)}</Link>, formatNumber(r.people, locale), rupees(r.gross, locale), rupees(r.net, locale), <StatusBadge key="s" status={r.status} />, r.paid_on ? formatDate(r.paid_on, locale) : ''] }))} />
      </Card>
    </>
  );
}

type Can = { prepare: boolean; approve: boolean; pay: boolean; bank: boolean; full: boolean };
export function RunView({ data: { run, lines }, gaps, accounts, can, names, me, today }: {
  data: PayrollRun; gaps: { employee_id: string; name: string; problem: string }[]; /** Accounts of Finance; empty when the NGO does not use Finance. */ accounts: { id: string; name: string }[]; can: Can;
  names: { prepared: string | null; approved: string | null; paid: string | null }; me: string; today: string;
}) {
  const t = useTranslations('hr.roll');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const { pending, run: quick } = useQuickSave();
  const [line, setLine] = useState<PayLine | null>(null);
  const [ask, setAsk] = useState<'pay' | 'reopen' | 'undo' | null>(null);
  const [mailing, setMailing] = useState(false);
  const net = sumMoney(lines.map((l) => l.net));
  const month = run.month.slice(0, 7);
  const draft = run.status === 'draft';
  const sum = (k: 'gross' | 'addition' | 'deduction' | 'pf' | 'esi' | 'professional_tax' | 'tds' | 'pf_employer' | 'esi_employer') => sumMoney(lines.map((l) => l[k]));
  const money = (n: number) => rupees(Number(n), locale);
  const unsent = lines.filter((l) => !l.sent_at).length;
  // Someone else approves, except in an NGO where the admin does both.
  const mayApprove = can.approve && (can.full || run.prepared_by !== me);

  async function mail() {
    setMailing(true);
    let sent = 0;
    for (;;) {
      const res = await emailPayslipsAction({ id: run.id });
      if (!res.ok) { toast.error(tc(`errors.${res.error}`)); break; }
      sent += res.data.sent;
      if (res.data.sent === 0 || res.data.left === 0) {
        if (res.data.failed) toast.error(t('mailFailed', { n: res.data.failed }));
        toast.success(t('mailed', { n: sent, none: res.data.noEmail }));
        break;
      }
    }
    setMailing(false);
  }
  return (
    <>
      <KpiCards items={[{ label: t('gross'), value: money(sumMoney([sum('gross'), sum('addition')])), note: t('peopleN', { n: lines.length }) }, { label: t('lessTotal'), value: money(sumMoney([sum('pf'), sum('esi'), sum('professional_tax'), sum('tds'), sum('deduction')])) },
        { label: t('toPay'), value: money(net), tone: run.status === 'paid' ? 'ok' : undefined }, { label: t('employerCost'), value: money(sumMoney([sum('pf_employer'), sum('esi_employer')])), note: t('employerNote') }]} />
      <Card className="space-y-3">
        <CardBar>{formatMonth(month, locale)} <StatusBadge status={run.status} /></CardBar>
        <p className="text-sm text-muted-foreground">
          {[names.prepared && t('preparedBy', { name: names.prepared }), names.approved && t('approvedBy', { name: names.approved }), run.paid_on && t('paidLine', { date: formatDate(run.paid_on, locale), name: names.paid ?? '', reference: run.reference ?? '' })].filter(Boolean).join(' · ')}
        </p>
        {run.reopen_reason && draft && <p className="text-sm text-muted-foreground">{t('reopened', { reason: run.reopen_reason })}</p>}
        {gaps.length > 0 && run.status !== 'paid' && (
          <div role="status" className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">
            <p className="font-semibold">{t('gaps')}</p>
            <ul>{gaps.map((g) => <li key={`${g.employee_id}${g.problem}`}><Link href={`/hr/employees/${g.employee_id}?tab=${g.problem === 'noPay' ? 'pay' : 'ids'}`}>{t(`problem.${g.problem}`, { name: g.name })}</Link></li>)}</ul>
          </div>
        )}
        {draft && <p className="text-sm text-muted-foreground">{t('caNote')}</p>}
        <div className="flex flex-wrap gap-2">
          {draft && can.prepare && <Button variant="quiet" disabled={pending} onClick={() => quick(() => preparePayrollAction({ month }), () => toast.success(t('fresh')))}><RefreshCwIcon aria-hidden /> {t('again')}</Button>}
          {draft && can.prepare && !mayApprove && <Button disabled={pending} onClick={() => quick(() => askApprovalAction({ id: run.id }), () => toast.success(t('asked')))}>{t('ask')}</Button>}
          {draft && mayApprove && <Button disabled={pending || !lines.length} onClick={() => window.confirm(t('approveAsk', { amount: money(net) })) && quick(() => approvePayrollAction({ id: run.id, total: net }), () => toast.success(t('approved')))}>{t('approve')}</Button>}
          {run.status === 'approved' && can.pay && <Button onClick={() => setAsk('pay')}>{t('pay')}</Button>}
          {run.status === 'approved' && can.approve && <Button variant="outline" onClick={() => setAsk('reopen')}>{t('reopen')}</Button>}
          {run.status === 'paid' && can.prepare && <Button disabled={mailing || !unsent} onClick={() => void mail()}><MailIcon aria-hidden /> {mailing ? t('mailing') : unsent ? t('mail', { n: unsent }) : t('allMailed')}</Button>}
          {run.status === 'paid' && can.pay && <Button variant="outline" onClick={() => setAsk('undo')}>{t('undo')}</Button>}
          {lines.length > 0 && <DownloadButton label={t('export')} make={() => exportPayrollAction({ id: run.id })} />}
          {!draft && can.bank && <DownloadButton label={t('bankList')} make={() => exportBankListAction({ id: run.id })} />}
        </div>
      </Card>
      <Card className="space-y-3">
        <CardBar>{t('lines')}</CardBar>
        <PlainTable caption={t('lines')} empty={t('empty')} numbers={[1, 2, 3, 4, 5, 6, 7]} headers={[t('employee'), t('unpaidDays'), t('gross'), t('adjusted'), t('pf'), t('esi'), t('taxes'), t('net'), tc('actions')]}
          rows={lines.map((l) => ({
            key: l.id,
            cells: [
              <span key="n"><span className="font-medium">{l.facts.name}</span><span className="block text-xs text-muted-foreground">{[l.facts.code, l.facts.designation, l.facts.pay_basis === 'honorary' ? t('honorary') : ''].filter(Boolean).join(' · ')}</span>{!l.facts.account_last4 && <Badge tone="warn">{t('noBank')}</Badge>}</span>,
              formatNumber(Number(l.unpaid_days), locale), money(l.gross), l.addition || l.deduction ? <span key="a" title={l.adjust_note ?? ''}>{money(sumMoney([l.addition, -l.deduction]))}<span className="block text-xs text-muted-foreground">{l.adjust_note}</span></span> : '', money(l.pf), money(l.esi), money(sumMoney([l.professional_tax, l.tds])), <strong key="net">{money(l.net)}</strong>,
              <div key="x" className="flex gap-1">
                <Button asChild size="sm" variant="ghost"><a href={`/api/payslips/${l.id}?lang=${locale}`} target="_blank" rel="noreferrer" aria-label={t('payslipOf', { name: l.facts.name })}><FileTextIcon aria-hidden /></a></Button>
                {draft && can.prepare && <Button size="sm" variant="ghost" onClick={() => setLine(l)} aria-label={t('adjustOf', { name: l.facts.name })}><PencilIcon aria-hidden /></Button>}
              </div>,
            ],
          }))} />
      </Card>
      {line && <AdjustDialog line={line} onClose={() => setLine(null)} />}
      {ask === 'pay' && <PayDialog run={run} total={net} accounts={accounts} today={today} onClose={() => setAsk(null)} />}
      {(ask === 'reopen' || ask === 'undo') && <ReasonDialog id={run.id} undo={ask === 'undo'} onClose={() => setAsk(null)} />}
    </>
  );
}

function AdjustDialog({ line, onClose }: { line: PayLine; onClose: () => void }) {
  const t = useTranslations('hr.roll');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog title={t('adjustOf', { name: line.facts.name })} intro={t('adjustIntro')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => adjustLineAction({ ...v, id: line.id }), () => { toast.success(tc('savedShort')); onClose(); })}>
      <FormGrid narrow>
        <TextField name="addition" label={t('addition')} inputMode="decimal" defaultValue={String(line.addition)} error={fields.addition} />
        <TextField name="deduction" label={t('deduction')} inputMode="decimal" defaultValue={String(line.deduction)} error={fields.deduction} />
      </FormGrid>
      <TextAreaField name="note" label={t('why')} rows={2} maxLength={300} defaultValue={line.adjust_note ?? ''} hint={t('whyHint')} error={fields.note} />
    </FormDialog>
  );
}

function PayDialog({ run, total, accounts, today, onClose }: { run: PayrollRun['run']; total: number; accounts: { id: string; name: string }[]; today: string; onClose: () => void }) {
  const t = useTranslations('hr.roll');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog title={t('pay')} intro={t('payIntro', { amount: rupees(total, locale) })} onClose={onClose} pending={pending} error={error} submitLabel={t('pay')}
      onSubmit={(v) => save(() => payPayrollAction({ ...v, id: run.id, total }), () => { toast.success(t('paidDone')); onClose(); })}>
      <FormGrid narrow>
        {accounts.length > 0 && <SelectField name="source_id" label={t('from')} required empty={tc('choose')} options={accounts.map((a) => ({ value: a.id, label: a.name }))} error={fields.source_id} />}
        <TextField name="paid_on" type="date" label={t('paidOn')} required max={today} defaultValue={today} error={fields.paid_on} />
        <TextField name="reference" label={t('reference')} required maxLength={60} hint={t('referenceHint')} error={fields.reference} />
      </FormGrid>
    </FormDialog>
  );
}

function ReasonDialog({ id, undo, onClose }: { id: string; undo: boolean; onClose: () => void }) {
  const t = useTranslations('hr.roll');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog title={undo ? t('undo') : t('reopen')} intro={undo ? t('undoIntro') : t('reopenIntro')} onClose={onClose} pending={pending} error={error} submitLabel={undo ? t('undo') : t('reopen')}
      onSubmit={(v) => save(() => reopenPayrollAction({ ...v, id, undo }), () => { toast.success(t('reopenDone')); onClose(); })}>
      <TextAreaField name="reason" label={t('why')} required rows={3} maxLength={500} error={fields.reason} />
    </FormDialog>
  );
}

export function RateList({ rows, canEdit }: { rows: RateRow[]; canEdit: boolean }) {
  const t = useTranslations('hr.rate');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState<RateRow | 'new' | null>(null);
  const pc = (n: number) => t('percent', { n: formatNumber(Number(n), locale) });
  return (
    <Card className="space-y-3">
      <CardBar>{t('title')}{canEdit && <Button size="sm" variant="quiet" onClick={() => setOpen('new')}><PlusIcon aria-hidden /> {t('add')}</Button>}</CardBar>
      <p role="note" className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">{t('warning')}</p>
      <PlainTable caption={t('title')} empty={t('none')} headers={[t('from'), t('pf'), t('ceiling'), t('esi'), t('limit'), t('excluded'), ...(canEdit ? [tc('actions')] : [])]}
        rows={rows.map((r) => ({
          key: r.id,
          cells: [formatMonth(r.starts_on.slice(0, 7), locale), t('both', { a: pc(r.pf_employee), b: pc(r.pf_employer) }), rupees(r.pf_ceiling, locale), t('both', { a: pc(r.esi_employee), b: pc(r.esi_employer) }), rupees(r.esi_limit, locale), pc(r.excluded_max),
            ...(canEdit ? [<Button key="e" variant="ghost" size="sm" aria-label={tc('edit')} onClick={() => setOpen(r)}><PencilIcon aria-hidden /></Button>] : [])],
        }))} />
      {open && <RateDialog row={open === 'new' ? undefined : open} last={rows[0]} onClose={() => setOpen(null)} />}
    </Card>
  );
}

function RateDialog({ row, last, onClose }: { row?: RateRow; last?: RateRow; onClose: () => void }) {
  const t = useTranslations('hr.rate');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const from = row ?? last;
  const box = (name: 'pf_employee' | 'pf_employer' | 'pf_ceiling' | 'esi_employee' | 'esi_employer' | 'esi_limit' | 'excluded_max', hint?: string) => <TextField name={name} label={t(`fields.${name}`)} inputMode="decimal" required hint={hint} defaultValue={from ? String(from[name]) : ''} error={fields[name]} />;
  return (
    <FormDialog title={row ? tc('edit') : t('add')} intro={t('dialogIntro')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')} onSubmit={(v) => save(() => saveRateAction({ ...v, id: row?.id }), () => { toast.success(tc('savedShort')); onClose(); })}>
      <FormGrid narrow>
        <TextField name="starts_on" type="month" label={t('from')} required defaultValue={row?.starts_on.slice(0, 7) ?? ''} error={fields.starts_on} />
        {box('pf_ceiling')}{box('pf_employee')}{box('pf_employer')}{box('esi_employee')}{box('esi_employer')}{box('esi_limit')}{box('excluded_max', t('excludedHint'))}
      </FormGrid>
      <CheckField name="other_counts" label={t('fields.other_counts')} hint={t('otherHint')} defaultChecked={from?.other_counts ?? true} />
    </FormDialog>
  );
}

export function PayslipList({ rows }: { rows: { id: string; month: string; gross: number; net: number | null }[] }) {
  const t = useTranslations('hr.me');
  const locale = useLocale() as Locale;
  return (
    <Card className="space-y-3">
      <CardBar>{t('payslips')}</CardBar>
      <PlainTable caption={t('payslips')} empty={t('noPayslips')} numbers={[1, 2]} headers={[t('month'), t('gross'), t('net'), t('open')]}
        rows={rows.map((p) => ({ key: p.id, cells: [formatMonth(p.month.slice(0, 7), locale), rupees(Number(p.gross), locale), rupees(Number(p.net), locale), <a key="o" href={`/api/payslips/${p.id}?lang=${locale}`} target="_blank" rel="noreferrer">{t('payslip')}</a>] }))} />
    </Card>
  );
}
