'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FieldError, Form, FormGrid, FormSection, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { WhoPicker, type Chosen } from '@/features/service-work/components/WhoPicker';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { localName } from '@/lib/i18n/label';
import { saveAssessmentAction } from '../actions';
import type { AssessmentRow, Question, Template } from '../queries';

/** Reads the answer boxes: numbers and ratings as numbers, yes/no as true or false, empty as null. */
function readAnswers(questions: Question[], fd: FormData) {
  const out: Record<string, string | number | boolean | null> = {};
  for (const q of questions) {
    const raw = String(fd.get(`a_${q.id}`) ?? '').trim();
    if (!raw) { out[q.id] = null; continue; }
    if (q.kind === 'number' || q.kind === 'rating') out[q.id] = /^-?\d+(\.\d+)?$/.test(raw.replace(/,/g, '')) ? Number(raw.replace(/,/g, '')) : raw;
    else if (q.kind === 'yes_no') out[q.id] = raw === 'yes';
    else out[q.id] = raw;
  }
  return out;
}

/** Fills in one assessment form, or changes one already filled in. */
type Volunteer = { id: string; name: string; active: boolean };
export type AssessmentBase = '/program/assessments' | '/hr/volunteer-assessments';

export function AssessmentForm({ templates, template, questions, fixed, batches, volunteers = [], base = '/program/assessments', saved, today }: {
  templates: Template[]; template: Template | null; questions: Question[]; fixed?: Chosen | { kind: 'volunteer'; id: string; name: string } | null; volunteers?: Volunteer[]; base?: AssessmentBase; batches: { id: string; name: string; branch_id: string; active: boolean }[];
  saved?: { assessment: AssessmentRow; answers: Record<string, unknown> }; today: string;
}) {
  const t = useTranslations('work.assess');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const shown = questions.filter((q) => q.active || saved?.answers[q.id] !== undefined);
  const value = (q: Question) => {
    const v = saved?.answers[q.id];
    if (v === undefined || v === null) return '';
    if (q.kind === 'yes_no') return v ? 'yes' : 'no';
    return String(v);
  };
  // Choosing the form reloads the page with its questions.
  const choose = (id: string) => {
    const sp = new URLSearchParams(window.location.search);
    if (id) sp.set('template', id); else sp.delete('template');
    router.replace(`?${sp.toString()}`);
  };
  return (
    <Card>
      <CardBar>{saved ? t('versionOf', { name: saved.assessment.template?.name ?? '', version: saved.assessment.template?.version ?? 1 }) : t('fill')}</CardBar>
      <Form
        error={error}
        onSubmit={(v, fd) => save(() => saveAssessmentAction({
          id: saved?.assessment.id, template_id: template?.id, for: v.for as 'beneficiary' | 'batch' | 'volunteer' | undefined, who: v.who ? String(v.who) : undefined,
          assessed_on: String(v.assessed_on), note: String(v.note ?? ''), answers: readAnswers(shown, fd),
        }), (id) => { toast.success(t('saved')); router.push(`${base}/${id}`); })}
      >
        <FormSection title={t('about')}>
          <FormGrid>
            {!saved && (
              <SelectField name="template_pick" label={t('tool')} required options={templates.filter((x) => x.active && (!fixed || x.applies_to === fixed.kind)).map((x) => ({ value: x.id, label: `${x.name} (v${x.version})` }))}
                empty={tc('choose')} value={template?.id ?? ''} onChange={(e) => choose(e.target.value)} />
            )}
            {template && (fixed?.kind === 'volunteer' || template.applies_to === 'volunteer' ? (
              <>
                <input type="hidden" name="for" value="volunteer" />
                {fixed ? <><input type="hidden" name="who" value={fixed.id} /><TextField name="who_name" label={t('for.volunteer')} value={fixed.name} readOnly /></>
                  : <SelectField name="who" label={t('for.volunteer')} required options={volunteers.filter((x) => x.active).map((x) => ({ value: x.id, label: x.name }))} empty={tc('choose')} error={fields.who} />}
              </>
            ) : fixed
              ? <WhoPicker fixed={fixed} batches={[]} />
              : template.applies_to === 'beneficiary'
                ? <WhoPicker batches={[]} allowBatch={false} error={fields.who} />
                : (
                  <>
                    <input type="hidden" name="for" value="batch" />
                    <SelectField name="who" label={t('for.batch')} required options={batches.filter((b) => b.active).map((b) => ({ value: b.id, label: b.name }))} empty={tc('choose')} error={fields.who} />
                  </>
                ))}
            <TextField name="assessed_on" type="date" label={t('assessedOn')} required max={today} defaultValue={saved?.assessment.assessed_on ?? today} error={fields.assessed_on} />
          </FormGrid>
        </FormSection>
        {template && (
          <FormSection title={t('answers')}>
            <div className="flex flex-col gap-4">
              {shown.map((q, i) => {
                const name = `a_${q.id}`;
                const label = `${i + 1}. ${localName(locale, q.label, q.label_hi)}`;
                const err = fields[name];
                if (q.kind === 'yes_no' || q.kind === 'choice') {
                  const options = q.kind === 'yes_no'
                    ? [{ value: 'yes', label: t('yes') }, { value: 'no', label: t('no') }]
                    : q.options.filter((o) => o.active || o.value === value(q)).map((o) => ({ value: o.value, label: o.label }));
                  return <SelectField key={q.id} name={name} label={label} required={q.required} options={options} empty={tc('choose')} defaultValue={value(q)} error={err} />;
                }
                if (q.kind === 'rating') {
                  return (
                    <fieldset key={q.id} className="flex flex-col gap-1.5">
                      <legend className="text-sm font-medium">{label}{q.required && <span aria-hidden className="text-bad-fg"> *</span>}</legend>
                      <div className="flex flex-wrap gap-3">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <label key={n} className="flex min-h-11 items-center gap-2 text-sm">
                            <input type="radio" name={name} value={n} defaultChecked={value(q) === String(n)} className="size-4 accent-primary" /> {n}
                          </label>
                        ))}
                      </div>
                      <FieldError code={err} />
                    </fieldset>
                  );
                }
                if (q.kind === 'text') return <TextAreaField key={q.id} name={name} label={label} required={q.required} rows={2} maxLength={2000} defaultValue={value(q)} error={err} wide />;
                return <TextField key={q.id} name={name} label={label} required={q.required} type={q.kind === 'date' ? 'date' : 'text'} inputMode={q.kind === 'number' ? 'decimal' : undefined} defaultValue={value(q)} error={err} />;
              })}
              {!shown.length && <p className="text-sm text-muted-foreground">{t('noQuestions')}</p>}
            </div>
          </FormSection>
        )}
        <TextAreaField name="note" label={t('note')} rows={2} maxLength={2000} defaultValue={saved?.assessment.note ?? ''} error={fields.note} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
          <Button type="submit" disabled={pending || !template}>{pending ? tc('saving') : tc('submit')}</Button>
        </div>
      </Form>
    </Card>
  );
}

export function AssessmentList({ canAdd, base = '/program/assessments', ...table }: { base?: AssessmentBase; rows: AssessmentRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; canAdd: boolean }) {
  const t = useTranslations('work.assess');
  const locale = useLocale() as Locale;
  const who = (a: AssessmentRow) => a.beneficiary?.name ?? a.batch?.name ?? a.volunteer?.name ?? '';
  const columns: Column<AssessmentRow>[] = [
    { key: 'assessed_on', label: t('assessedOn'), cell: (a) => <Link href={`${base}/${a.id}`}>{formatDate(a.assessed_on, locale)}</Link>, sortable: true, locked: true },
    { key: 'name', label: t('name'), cell: (a) => (a.volunteer ? <Link href={`/hr/volunteers/${a.volunteer.id}`}>{a.volunteer.name}</Link> : a.beneficiary ? <Link href={`/program/beneficiaries/${a.beneficiary.id}?tab=assessments`}>{a.beneficiary.name}</Link> : <span>{a.batch?.name} <Badge tone="info">{t('for.batch')}</Badge></span>) },
    { key: 'tool', label: t('tool'), cell: (a) => a.template?.name },
    { key: 'version', label: t('version'), cell: (a) => a.template?.version },
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(a) => a.id} viewKey="assessments" empty={t('none')}
      mobileTitle={who} mobileSubtitle={(a) => `${formatDate(a.assessed_on, locale)} · ${a.template?.name ?? ''}`}
      toolbar={canAdd && <Button asChild><Link href={`${base}/new`} className="no-underline">{t('fill')}</Link></Button>}
    />
  );
}
