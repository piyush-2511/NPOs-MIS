'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { FormError, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { addDays, MARKS, type Cell, type Counts, type Mark } from '@/lib/hr/calendar';
import type { Locale } from '@/lib/i18n/config';
import { formatNumber } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';
import { exportRegisterAction, saveAttendanceAction } from '../actions';

const COLOUR: Record<Cell, string> = {
  present: 'bg-ok-bg text-ok-fg', late: 'bg-warn-bg text-warn-fg', half_day: 'bg-warn-bg text-warn-fg', absent: 'bg-bad-bg text-bad-fg', leave: 'bg-info-bg text-info-fg', half_leave: 'bg-info-bg text-info-fg',
  weekly: 'bg-muted text-muted-foreground', holiday: 'bg-muted text-muted-foreground', none: '', outside: 'text-muted-foreground',
};
export type DayPerson = { id: string; name: string; code: string; job: string; branch: string; /** "leave" for a whole day, "half" for half a day. */ leave: 'leave' | 'half' | null; off: 'weekly' | 'holiday' | false };

/** Marks one day. Nothing is saved until Save is pressed. */
export function DaySheet({ day, today, people, saved, note }: { day: string; today: string; people: DayPerson[]; saved: Record<string, string>; note: string | null }) {
  const t = useTranslations('hr.att');
  const router = useRouter();
  const { pending, error, save } = useSave();
  const [marks, setMarks] = useState<Record<string, string>>(saved);
  const changed = people.some((p) => (marks[p.id] ?? '') !== (saved[p.id] ?? ''));
  const go = (d: string) => (!changed || window.confirm(t('leaveAsk'))) && router.push(`/hr/attendance?day=${d}`);
  const count = (m: Mark) => people.filter((p) => marks[p.id] === m).length;
  const open = people.filter((p) => !marks[p.id] && p.leave !== 'leave' && !p.off);
  return (
    <Card className="space-y-3">
      <CardBar>{t('sheet')}</CardBar>
      <div className="flex flex-wrap items-end gap-2">
        <Button variant="outline" aria-label={t('before')} onClick={() => go(addDays(day, -1))}><ChevronLeftIcon aria-hidden /></Button>
        <TextField name="day" type="date" label={t('date')} max={today} value={day} onChange={(e) => e.target.value && e.target.value <= today && go(e.target.value)} />
        <Button variant="outline" aria-label={t('after')} disabled={day >= today} onClick={() => go(addDays(day, 1))}><ChevronRightIcon aria-hidden /></Button>
        <Button variant="quiet" disabled={!open.length} onClick={() => setMarks({ ...marks, ...Object.fromEntries(open.map((p) => [p.id, 'present'])) })}>{t('rest')}</Button>
      </div>
      {note && <p role="status" className="rounded-md bg-info-bg px-3 py-2 text-sm text-info-fg">{note}</p>}
      <p className="text-sm text-muted-foreground">{MARKS.map((m) => t('countOf', { mark: t(`marks.${m}`), n: count(m) })).join(' · ')}</p>
      {people.length === 0 && <p className="text-sm text-muted-foreground">{t('nobody')}</p>}
      <ul className="divide-y divide-border">
        {people.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
            <div className="min-w-48">
              <p className="text-sm font-medium">{p.name} <span className="font-normal text-muted-foreground">{p.code}</span></p>
              <p className="text-xs text-muted-foreground">{[p.job, p.branch].filter(Boolean).join(' · ')}</p>
            </div>
            {p.leave === 'leave' ? <Badge tone="info">{t('onLeave')}</Badge> : (
              <fieldset className="flex flex-wrap items-center gap-1.5">
                <legend className="sr-only">{p.name}</legend>
                {p.leave === 'half' && <Badge tone="info">{t('halfLeave')}</Badge>}
                {p.off && <Badge tone="neutral">{t(p.off)}</Badge>}
                {MARKS.map((m) => (
                  <Button key={m} type="button" size="sm" variant="outline" aria-pressed={marks[p.id] === m} className={cn(marks[p.id] === m && `${COLOUR[m]} border-current font-semibold`)}
                    onClick={() => setMarks({ ...marks, [p.id]: marks[p.id] === m ? '' : m })}>{t(`marks.${m}`)}</Button>
                ))}
              </fieldset>
            )}
          </li>
        ))}
      </ul>
      <FormError code={error} />
      <div className="flex justify-end">
        <Button disabled={pending || !changed} onClick={() => save(() => saveAttendanceAction({ day, marks: Object.fromEntries(people.filter((p) => (marks[p.id] ?? '') !== (saved[p.id] ?? '')).map((p) => [p.id, marks[p.id] ?? ''])) }), () => toast.success(t('saved')))}>
          {pending ? t('saving') : t('save')}
        </Button>
      </div>
    </Card>
  );
}

const CELLS: Cell[] = ['present', 'late', 'half_day', 'absent', 'leave', 'half_leave', 'weekly', 'holiday'];

export function RegisterTable({ days, rows, month, title, branches, branch, own }: {
  days: string[]; rows: { id: string; name: string; code: string; cells: Cell[]; counts: Counts }[]; month: string; title: string; branches?: { id: string; name: string }[]; branch?: string; /** In "My work" there is no choice of branch, and no file. */ own?: boolean;
}) {
  const t = useTranslations('hr.att');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const base = own ? '/me' : '/hr/attendance/register';
  const go = (m: string, b?: string) => router.push(`${base}?${new URLSearchParams({ month: m, ...(b ? { branch: b } : {}) })}`, { scroll: false });
  const totals = ['present', 'late', 'half_day', 'absent', 'leave', 'unmarked'] as const;
  return (
    <Card className="space-y-3">
      <CardBar>{title}{!own && <DownloadButton size="sm" label={t('export')} make={() => exportRegisterAction({ month, branch: branch ?? '' })} />}</CardBar>
      <div className="flex flex-wrap items-end gap-3">
        <TextField name="month" type="month" label={t('month')} value={month} onChange={(e) => e.target.value && go(e.target.value, branch)} />
        {branches && branches.length > 1 && <SelectField name="branch" label={t('branch')} empty={t('all')} options={branches.map((b) => ({ value: b.id, label: b.name }))} value={branch ?? ''} onChange={(e) => go(month, e.target.value)} />}
      </div>
      <ul className="flex flex-wrap gap-2 text-xs">{CELLS.map((c) => <li key={c} className="flex items-center gap-1"><span className={cn('rounded px-1.5 py-0.5 font-semibold', COLOUR[c])}>{t(`short.${c}`)}</span>{t(`full.${c}`)}</li>)}</ul>
      {rows.length === 0 ? <p className="text-sm text-muted-foreground">{t('nobody')}</p> : (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="border-b border-border">
                {!own && <th scope="col" className="sticky left-0 z-10 min-w-40 bg-card px-2 py-1.5 text-left">{t('employee')}</th>}
                {days.map((d) => <th key={d} scope="col" className="px-1 py-1.5 text-center font-normal text-muted-foreground">{Number(d.slice(8))}</th>)}
                {totals.map((k) => <th key={k} scope="col" className="px-1.5 py-1.5 text-right">{t(`total.${k}`)}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border">
                  {!own && <th scope="row" className="sticky left-0 z-10 bg-card px-2 py-1.5 text-left font-medium"><Link href={`/hr/employees/${r.id}`}>{r.name}</Link></th>}
                  {r.cells.map((c, i) => <td key={days[i]} className="p-0.5 text-center"><span title={t(`full.${c}`)} className={cn('block min-w-6 rounded px-1 py-0.5', COLOUR[c])}>{t(`short.${c}`)}</span></td>)}
                  {totals.map((k) => <td key={k} className="px-1.5 py-1.5 text-right tabular-nums">{formatNumber(r.counts[k], locale)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
