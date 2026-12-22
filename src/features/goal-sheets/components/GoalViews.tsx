'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FieldError, Form, FormGrid, FormSection, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { WhoPicker, type Chosen } from '@/features/service-work/components/WhoPicker';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { activeOptions } from '@/lib/forms/options';
import type { ListValue } from '@/lib/org/lists';
import { saveGoalSheetAction } from '../actions';
import type { Goal, GoalSheetRow } from '../queries';

type People = { memberId: string; name: string; active: boolean }[];

export function GoalSheetList({ statuses, people, canAdd, ...table }: { rows: GoalSheetRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; statuses: ListValue[]; people: People; canAdd: boolean }) {
  const t = useTranslations('work.goal');
  const locale = useLocale() as Locale;
  const status = (id: string) => statuses.find((s) => s.id === id);
  const columns: Column<GoalSheetRow>[] = [
    { key: 'name', label: t('name'), cell: (g) => <Link href={`/program/goal-sheets/${g.id}`} className="font-medium">{g.name}</Link>, sortable: true, locked: true },
    { key: 'beneficiary', label: t('beneficiary'), cell: (g) => g.beneficiary && <Link href={`/program/beneficiaries/${g.beneficiary.id}?tab=goals`}>{g.beneficiary.name}</Link> },
    { key: 'starts_on', label: t('startDate'), cell: (g) => formatDate(g.starts_on, locale), sortable: true },
    { key: 'ends_on', label: t('endDate'), cell: (g) => formatDate(g.ends_on, locale) },
    { key: 'owner', label: t('owner'), cell: (g) => people.find((p) => p.memberId === g.owner_id)?.name ?? '' },
    { key: 'goals', label: t('goals'), cell: (g) => g.goals[0]?.count ?? 0 },
    { key: 'status', label: t('status'), cell: (g) => <Badge tone={status(g.status_id)?.behaviour === 'closed' ? 'neutral' : 'ok'}>{status(g.status_id)?.label}</Badge> },
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(g) => g.id} viewKey="goal-sheets" empty={t('none')}
      mobileTitle={(g) => g.name} mobileSubtitle={(g) => `${g.beneficiary?.name ?? ''} · ${formatDate(g.ends_on, locale)}`}
      toolbar={canAdd && <Button asChild><Link href="/program/goal-sheets/new" className="no-underline"><PlusIcon aria-hidden /> {t('add')}</Link></Button>}
    />
  );
}

type Row = { key: string; id?: string; goal: string; measure: string; baseline: string; target: string; achieved: string };
const toRow = (g: Goal): Row => ({ key: g.id, id: g.id, goal: g.goal, measure: g.measure ?? '', baseline: g.baseline?.toString() ?? '', target: g.target?.toString() ?? '', achieved: g.achieved?.toString() ?? '' });
let next = 0;
const blank = (): Row => ({ key: `new${next++}`, goal: '', measure: '', baseline: '', target: '', achieved: '' });

/** A goal sheet: what the beneficiary aims for in a period, each goal with where they started, the target and what was achieved. */
export function GoalSheetForm({ saved, fixed, statuses, people, me, today, canEdit }: {
  saved?: { sheet: GoalSheetRow; goals: Goal[] }; fixed?: Chosen | null; statuses: ListValue[]; people: People; me: string; today: string; canEdit: boolean;
}) {
  const t = useTranslations('work.goal');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [rows, setRows] = useState<Row[]>(saved?.goals.length ? saved.goals.map(toRow) : [blank()]);
  const s = saved?.sheet;
  const set = (key: string, field: keyof Row, value: string) => setRows((r) => r.map((x) => (x.key === key ? { ...x, [field]: value } : x)));
  const people2 = people.map((p) => ({ id: p.memberId, name: p.name, active: p.active }));
  const firstOpen = statuses.find((x) => x.active && x.behaviour !== 'closed')?.id;
  return (
    <Card>
      <CardBar>{s ? s.name : t('add')}</CardBar>
      <Form
        error={error}
        onSubmit={(v) => save(() => saveGoalSheetAction({
          id: s?.id, beneficiary_id: s ? undefined : (String(v.who ?? '') || undefined), name: String(v.name), starts_on: String(v.starts_on), ends_on: String(v.ends_on),
          owner_id: String(v.owner_id ?? ''), status_id: String(v.status_id ?? ''), remarks: String(v.remarks ?? ''),
          goals: rows.filter((r) => r.goal.trim() || r.id).map(({ id, goal, measure, baseline, target, achieved }) => ({ id, goal, measure, baseline, target, achieved })),
        } as unknown as Parameters<typeof saveGoalSheetAction>[0]), (id) => { toast.success(tc('saved', { name: String(v.name) })); router.push(`/program/goal-sheets/${id}`); })}
      >
        <fieldset disabled={!canEdit} className="contents">
          <FormSection title={t('sheet')}>
            <FormGrid>
              {s ? <TextField name="who_shown" label={t('beneficiary')} value={`${s.beneficiary?.name ?? ''} (${s.beneficiary?.file_no ?? ''})`} readOnly />
                : <WhoPicker fixed={fixed} batches={[]} allowBatch={false} error={fields.who} />}
              <TextField name="name" label={t('name')} required maxLength={160} defaultValue={s?.name} error={fields.name} />
              <TextField name="starts_on" type="date" label={t('startDate')} required defaultValue={s?.starts_on ?? today} error={fields.starts_on} />
              <TextField name="ends_on" type="date" label={t('endDate')} required defaultValue={s?.ends_on ?? ''} error={fields.ends_on} />
              <SelectField name="owner_id" label={t('owner')} required options={activeOptions(people2, (x) => x.name, s?.owner_id)} empty={tc('choose')} defaultValue={s?.owner_id ?? me} error={fields.owner_id} />
              <SelectField name="status_id" label={t('status')} required options={activeOptions(statuses, (x) => x.label, s?.status_id)} empty={tc('choose')} defaultValue={s?.status_id ?? firstOpen ?? ''} error={fields.status_id} />
              <TextAreaField name="remarks" label={t('remarks')} rows={2} maxLength={2000} defaultValue={s?.remarks ?? ''} error={fields.remarks} wide />
            </FormGrid>
          </FormSection>
          <FormSection title={t('goals')}>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-[13px] text-muted-foreground">
                    <th scope="col" className="w-8 px-2 py-2">{t('no')}</th>
                    <th scope="col" className="px-2 py-2">{t('goal')}</th>
                    <th scope="col" className="w-32 px-2 py-2">{t('measure')}</th>
                    <th scope="col" className="w-24 px-2 py-2 text-right">{t('baseline')}</th>
                    <th scope="col" className="w-24 px-2 py-2 text-right">{t('target')}</th>
                    <th scope="col" className="w-24 px-2 py-2 text-right">{t('achieved')}</th>
                    <th scope="col" className="w-24 px-2 py-2 text-right">{t('progress')}</th>
                    <th scope="col" className="w-10 px-2 py-2"><span className="sr-only">{tc('actions')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => {
                    const base = Number(r.baseline || 0);
                    const pct = r.target && r.achieved && Number(r.target) !== base ? Math.round(((Number(r.achieved) - base) / (Number(r.target) - base)) * 100) : null;
                    return (
                      <tr key={r.key} className="border-b border-border align-top">
                        <td className="px-2 py-2 text-muted-foreground">{i + 1}</td>
                        <td className="px-2 py-1"><Input aria-label={t('goalN', { n: i + 1 })} value={r.goal} maxLength={500} onChange={(e) => set(r.key, 'goal', e.target.value)} /></td>
                        <td className="px-2 py-1"><Input aria-label={t('measure')} value={r.measure} maxLength={60} placeholder={t('measureHint')} onChange={(e) => set(r.key, 'measure', e.target.value)} /></td>
                        {(['baseline', 'target', 'achieved'] as const).map((k) => (
                          <td key={k} className="px-2 py-1"><Input aria-label={t(k)} value={r[k]} inputMode="decimal" className="text-right" onChange={(e) => set(r.key, k, e.target.value)} /></td>
                        ))}
                        <td className="px-2 py-2 text-right tabular-nums">{pct === null ? '' : `${formatNumber(pct, locale)}%`}</td>
                        <td className="px-2 py-1">
                          <Button type="button" size="sm" variant="ghost" disabled={rows.length === 1} aria-label={t('removeGoal', { n: i + 1 })} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))}><Trash2Icon aria-hidden /></Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <FieldError code={fields.goals} />
            {canEdit && rows.length < 50 && <div><Button type="button" variant="quiet" size="sm" onClick={() => setRows((x) => [...x, blank()])}><PlusIcon aria-hidden /> {t('addGoal')}</Button></div>}
          </FormSection>
        </fieldset>
        {canEdit && (
          <div className="flex justify-end gap-2">
            <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
            <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('submit')}</Button>
          </div>
        )}
      </Form>
    </Card>
  );
}
