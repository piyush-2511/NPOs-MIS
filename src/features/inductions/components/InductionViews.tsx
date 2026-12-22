'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { FlexSectionFields } from '@/components/patterns/FlexFields';
import { CheckField, Form, FormDialog, FormGrid, SelectField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { saveJobAction, savePersonAction } from '@/features/employees/actions';
import { JobFields } from '@/features/employees/components/EmployeeForm';
import type { EmployeeChoices, EmployeeName, EmployeeRow } from '@/features/employees/queries';
import { readFlex, type FlexSection } from '@/lib/forms/flex-values';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { deleteInductionAction, finishInductionAction, policiesAction, startInductionAction, stepAction } from '../actions';
import type { InductionRow } from '../queries';

export function InductionList({ rows, types, branches, canEdit, today, start }: {
  rows: InductionRow[]; types: { id: string; name: string; active: boolean }[]; branches: { id: string; name: string; active: boolean }[]; canEdit: boolean; today: string; start: boolean;
}) {
  const t = useTranslations('hr.ind');
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState(start);
  const { pending, run } = useQuickSave();
  return (
    <Card className="space-y-3">
      <CardBar>{t('title')}{canEdit && <Button size="sm" variant="quiet" onClick={() => setOpen(true)}><PlusIcon aria-hidden /> {t('start')}</Button>}</CardBar>
      <PlainTable caption={t('title')} empty={t('none')} headers={[t('name'), t('type'), t('branch'), t('joined'), t('progress'), t('action')]}
        rows={rows.map((i) => ({
          key: i.employee_id,
          cells: [
            i.employee.name, types.find((x) => x.id === i.employee.type_id)?.name, branches.find((x) => x.id === i.employee.branch_id)?.name, formatDate(i.employee.joined_on, locale),
            i.finished_at ? <Badge key="p" tone="ok">{t('finishedAs', { code: i.employee.code ?? '' })}</Badge> : <Badge key="p" tone="warn">{t('stepsDone', { n: i.done.length })}</Badge>,
            <div key="a" className="flex items-center gap-2">
              <Link href={i.finished_at ? `/hr/employees/${i.employee_id}` : `/hr/inductions/${i.employee_id}`}>{i.finished_at ? t('file') : canEdit ? t('continue') : t('view')}</Link>
              {canEdit && !i.finished_at && (
                <Button variant="ghost" size="sm" disabled={pending} aria-label={t('delete', { name: i.employee.name })}
                  onClick={() => window.confirm(t('deleteAsk', { name: i.employee.name })) && run(() => deleteInductionAction({ id: i.employee_id }), () => toast.success(t('deleted')))}><Trash2Icon aria-hidden /></Button>
              )}
            </div>,
          ],
        }))} />
      {open && canEdit && <StartDialog types={types} branches={branches} today={today} onClose={() => setOpen(false)} />}
    </Card>
  );
}

function StartDialog({ types, branches, today, onClose }: { types: { id: string; name: string; active: boolean }[]; branches: { id: string; name: string; active: boolean }[]; today: string; onClose: () => void }) {
  const t = useTranslations('hr.ind');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog title={t('start')} intro={t('startIntro')} onClose={onClose} pending={pending} error={error} submitLabel={t('begin')} onSubmit={(v) => save(() => startInductionAction(v), (id) => router.push(`/hr/inductions/${id}`))}>
      <FormGrid narrow>
        <TextField name="name" label={t('fullName')} required maxLength={120} error={fields.name} />
        <SelectField name="type_id" label={t('type')} required options={activeOptions(types, (x) => x.name)} error={fields.type_id} />
        <SelectField name="branch_id" label={t('branch')} required empty={branches.length > 1 ? tc('choose') : undefined} options={activeOptions(branches, (x) => x.name)} error={fields.branch_id} />
        <TextField name="joined_on" type="date" label={t('joined')} required defaultValue={today} error={fields.joined_on} />
      </FormGrid>
    </FormDialog>
  );
}

/** Steps 1 and 2: pages of the admin's main form. "Save for later" keeps a page that is not finished. */
export function PersonStep({ employee: e, step, sections, readOnly }: { employee: EmployeeRow; step: 1 | 2; sections: FlexSection[]; readOnly: boolean }) {
  const t = useTranslations('hr.ind');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [busy, setBusy] = useState(false);
  const all = sections.flatMap((s) => s.fields);
  const values: Record<string, unknown> = { ...e.data, ...Object.fromEntries(all.filter((f) => f.core).map((f) => [f.key, (e as unknown as Record<string, unknown>)[f.core!]])) };
  return (
    <Card className="space-y-3">
      <CardBar>{t(`steps.${step}`)}</CardBar>
      <Form error={error} onSubmit={(v, fd) => {
        const finished = v.go !== 'later';
        save(() => savePersonAction({ id: e.id, sections: sections.map((s) => s.id), values: readFlex(all, fd), step, done: finished }), () => {
          toast.success(tc('savedShort'));
          if (finished) router.push(`/hr/inductions/${e.id}?step=${step + 1}`);
        });
      }}>
        <fieldset disabled={readOnly} className="contents">
          {sections.map((s) => <FlexSectionFields key={s.id} title={sections.length > 1 ? s.name : undefined} fields={s.fields} values={values} errors={fields} onBusy={setBusy} />)}
        </fieldset>
        {!readOnly && <StepButtons disabled={pending || busy} />}
      </Form>
    </Card>
  );
}

function StepButtons({ disabled }: { disabled: boolean }) {
  const t = useTranslations('hr.ind');
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <Button type="submit" variant="outline" name="go" value="later" disabled={disabled}>{t('later')}</Button>
      <Button type="submit" name="go" value="next" disabled={disabled}>{t('next')}</Button>
    </div>
  );
}

export function JobStep({ employee: e, choices, names, today, readOnly }: { employee: EmployeeRow; choices: EmployeeChoices; names: EmployeeName[]; today: string; readOnly: boolean }) {
  const t = useTranslations('hr.ind');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [typeId, setTypeId] = useState(e.type_id);
  return (
    <Card className="space-y-3">
      <CardBar>{t('steps.3')}</CardBar>
      <Form error={error} onSubmit={(v) => save(() => saveJobAction({ ...v, id: e.id, type_id: typeId }), () => router.push(`/hr/inductions/${e.id}?step=4`))}>
        <fieldset disabled={readOnly} className="contents"><JobFields {...{ choices, names, today, typeId }} employee={e} errors={fields} onType={setTypeId} /></fieldset>
        {!readOnly && <div className="flex justify-end"><Button type="submit" disabled={pending}>{t('next')}</Button></div>}
      </Form>
    </Card>
  );
}

/** Below the steps that save in the staff file itself. `satisfied` says whether everything of the step is there. */
export function NextStep({ id, step, satisfied, note }: { id: string; step: number; satisfied: boolean; note: string }) {
  const t = useTranslations('hr.ind');
  const router = useRouter();
  const { pending, run } = useQuickSave();
  return (
    <Card className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{satisfied ? t('stepComplete') : note}</p>
        <Button disabled={pending} onClick={() => run(() => stepAction({ id, step, done: satisfied }), () => router.push(`/hr/inductions/${id}?step=${step + 1}`))}>{satisfied ? t('next') : t('skip')}</Button>
      </div>
    </Card>
  );
}

export function PoliciesStep({ id, policies, accepted, readOnly }: { id: string; policies: { id: string; label: string }[]; accepted: string[]; readOnly: boolean }) {
  const t = useTranslations('hr.ind');
  const tc = useTranslations('admin');
  const { pending, error, save } = useSave();
  return (
    <Card className="space-y-3">
      <CardBar>{t('policies')}</CardBar>
      <p className="text-sm text-muted-foreground">{t('policiesIntro')}</p>
      <Form error={error} onSubmit={(_, fd) => save(() => policiesAction({ id, policies: policies.filter((p) => fd.get(`p_${p.id}`) === 'on').map((p) => p.id) }), () => toast.success(tc('savedShort')))}>
        <fieldset disabled={readOnly} className="contents">
          <div>{policies.map((p) => <CheckField key={p.id} name={`p_${p.id}`} label={p.label} defaultChecked={accepted.includes(p.id)} disabled={readOnly} />)}</div>
        </fieldset>
        {!readOnly && <div className="flex justify-end"><Button type="submit" variant="outline" disabled={pending}>{t('savePolicies')}</Button></div>}
      </Form>
    </Card>
  );
}

export function FinishBox({ id, name, open }: { id: string; name: string; /** The steps without a tick. */ open: number[] }) {
  const t = useTranslations('hr.ind');
  const router = useRouter();
  const { pending, run } = useQuickSave();
  return (
    <Card className="space-y-3">
      <CardBar>{t('finish')}</CardBar>
      <p className="text-sm">{open.length ? t('openSteps', { list: open.map((n) => t(`steps.${n}`)).join(', ') }) : t('allDone', { name })}</p>
      <div className="flex justify-end">
        <Button disabled={pending || open.length > 0} onClick={() => run(() => finishInductionAction({ id }), (r) => {
          if ('code' in r) {
            toast.success(t('finished', { name, code: r.code }));
            router.push(`/hr/employees/${id}`);
          } else {
            toast.error(t('stepOpen', { step: t(`steps.${r.step}`) }));
            router.push(`/hr/inductions/${id}?step=${r.step}`);
          }
        })}>{t('finishButton')}</Button>
      </div>
    </Card>
  );
}
