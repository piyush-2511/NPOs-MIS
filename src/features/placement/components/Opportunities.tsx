'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { CheckField, Form, FormDialog, FormGrid, FormSection, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { WhoPicker } from '@/features/service-work/components/WhoPicker';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatINR, formatNumber } from '@/lib/i18n/format';
import { activeOptions } from '@/lib/forms/options';
import { addSkillAction, removeSkillAction, saveCandidateAction, saveOpportunityAction } from '../actions';
import type { Candidate, Opportunity, PlacementChoices, Skill } from '../queries';

const label = (list: { id: string; label: string }[], id: string | null) => list.find((x) => x.id === id)?.label ?? '';

export function OpportunityList({ choices, canEdit, ...table }: { rows: Opportunity[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; choices: PlacementChoices; canEdit: boolean }) {
  const t = useTranslations('work.place');
  const locale = useLocale() as Locale;
  const { lists } = choices;
  const columns: Column<Opportunity>[] = [
    { key: 'code', label: t('code'), cell: (o) => o.code, sortable: true },
    { key: 'name', label: t('opportunity'), cell: (o) => <Link href={`/program/placement/opportunities/${o.id}`} className="font-medium">{o.name}</Link>, sortable: true, locked: true },
    { key: 'recruiter', label: t('recruiter'), cell: (o) => choices.recruiters.find((r) => r.id === o.recruiter_id)?.name ?? '' },
    { key: 'role', label: t('role'), cell: (o) => o.role },
    { key: 'location', label: t('jobLocation'), cell: (o) => o.location },
    { key: 'positions', label: t('positions'), cell: (o) => formatNumber(o.positions, locale) },
    { key: 'candidates', label: t('candidates'), cell: (o) => o.placements?.[0]?.count ?? 0 },
    { key: 'valid_till', label: t('validTill'), cell: (o) => formatDate(o.valid_till, locale), sortable: true },
    { key: 'status', label: t('status'), cell: (o) => <Badge tone={lists.opportunity_status.find((s) => s.id === o.status_id)?.behaviour === 'closed' ? 'neutral' : 'ok'}>{label(lists.opportunity_status, o.status_id)}</Badge> },
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(o) => o.id} viewKey="opportunities" empty={t('noOpportunities')}
      mobileTitle={(o) => o.name} mobileSubtitle={(o) => `${o.role} · ${o.location}`}
      toolbar={canEdit && <Button asChild><Link href="/program/placement/opportunities/new" className="no-underline"><PlusIcon aria-hidden /> {t('addOpportunity')}</Link></Button>}
    />
  );
}

export function OpportunityForm({ item, choices, me, today, onDone }: { item?: Opportunity; choices: PlacementChoices; me: string; today: string; onDone?: () => void }) {
  const t = useTranslations('work.place');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { lists } = choices;
  const { pending, error, fields, save } = useSave();
  const text = (k: keyof Opportunity) => ({ name: k, defaultValue: item?.[k] === null || item?.[k] === undefined ? '' : String(item[k]), error: fields[k] });
  const people = choices.people.map((p) => ({ id: p.memberId, name: p.name, active: p.active }));
  const pick = (name: keyof Opportunity, list: { id: string; label: string; active: boolean }[], title: string, required = false) => (
    <SelectField name={name} label={title} required={required} options={activeOptions(list, (x) => x.label, (item?.[name] as string | null) ?? undefined)} empty={tc('choose')} defaultValue={(item?.[name] as string | null) ?? ''} error={fields[name]} />
  );
  return (
    <Form
      error={error}
      onSubmit={(v) => save(() => saveOpportunityAction({ ...v, id: item?.id } as unknown as Parameters<typeof saveOpportunityAction>[0]), (id) => {
        toast.success(tc('saved', { name: String(v.name) }));
        if (onDone) onDone(); else router.push(`/program/placement/opportunities/${id}`);
      })}
    >
      <FormSection title={t('job')}>
        <FormGrid>
          <TextField {...text('name')} label={t('opportunity')} required maxLength={160} />
          <TextField {...text('code')} label={t('code')} required maxLength={20} />
          <SelectField name="recruiter_id" label={t('recruiter')} required options={activeOptions(choices.recruiters, (x) => x.name, item?.recruiter_id)} empty={tc('choose')} defaultValue={item?.recruiter_id ?? ''} error={fields.recruiter_id} />
          {pick('sector_id', lists.job_sector, t('sector'), true)}
          <TextField {...text('role')} label={t('role')} required maxLength={120} />
          <TextField {...text('positions')} label={t('positions')} required inputMode="numeric" defaultValue={String(item?.positions ?? 1)} />
          <TextField {...text('location')} label={t('jobLocation')} required maxLength={160} />
          <TextField {...text('pay')} label={t('pay')} maxLength={120} />
          <TextField {...text('starts_on')} label={t('startsOn')} type="date" required defaultValue={item?.starts_on ?? today} />
          <TextField {...text('valid_till')} label={t('validTill')} type="date" required />
          <TextField {...text('interview_location')} label={t('interviewAt')} maxLength={200} />
          {pick('status_id', lists.opportunity_status, t('status'), true)}
          <SelectField name="coordinator_id" label={t('coordinator')} required options={activeOptions(people, (x) => x.name, item?.coordinator_id)} empty={tc('choose')} defaultValue={item?.coordinator_id ?? me} error={fields.coordinator_id} />
          <TextAreaField name="description" label={t('description')} rows={3} maxLength={4000} defaultValue={item?.description ?? ''} error={fields.description} wide />
        </FormGrid>
      </FormSection>
      <FormSection title={t('spoc')}>
        <FormGrid>
          <TextField {...text('spoc_name')} label={t('contactName')} required maxLength={120} />
          <TextField {...text('spoc_phone')} label={t('phone')} type="tel" required maxLength={20} />
          <TextField {...text('spoc_email')} label={t('email')} type="email" required maxLength={254} />
        </FormGrid>
      </FormSection>
      <FormSection title={t('eligibility')}>
        <FormGrid>
          {pick('min_education_id', lists.degree_exam, t('minEducation'))}
          <TextField {...text('min_age')} label={t('minAge')} inputMode="numeric" />
          {pick('gender_id', lists.gender, t('gender'))}
          <TextField {...text('min_experience')} label={t('minExperience')} inputMode="decimal" />
          <TextField {...text('disability')} label={t('disability')} maxLength={120} />
          <CheckField name="needs_motorcycle" label={t('motorcycle')} defaultChecked={item?.needs_motorcycle} />
          <TextAreaField name="remarks" label={t('remarks')} rows={2} maxLength={2000} defaultValue={item?.remarks ?? ''} error={fields.remarks} wide />
        </FormGrid>
      </FormSection>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="destructive" onClick={() => (onDone ? onDone() : router.back())}>{tc('cancel')}</Button>
        <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('submit')}</Button>
      </div>
    </Form>
  );
}

export function OpportunityHead({ item, choices, me, today, canEdit }: { item: Opportunity; choices: PlacementChoices; me: string; today: string; canEdit: boolean }) {
  const t = useTranslations('work.place');
  const locale = useLocale() as Locale;
  const [editing, setEditing] = useState(false);
  const { lists } = choices;
  if (editing) return <Card><CardBar>{item.name}</CardBar><OpportunityForm item={item} choices={choices} me={me} today={today} onDone={() => setEditing(false)} /></Card>;
  const rows: [string, React.ReactNode][] = [
    [t('recruiter'), choices.recruiters.find((r) => r.id === item.recruiter_id)?.name], [t('code'), item.code], [t('role'), item.role],
    [t('sector'), label(lists.job_sector, item.sector_id)], [t('positions'), formatNumber(item.positions, locale)], [t('jobLocation'), item.location], [t('pay'), item.pay],
    [t('startsOn'), formatDate(item.starts_on, locale)], [t('validTill'), formatDate(item.valid_till, locale)], [t('interviewAt'), item.interview_location],
    [t('status'), label(lists.opportunity_status, item.status_id)], [t('coordinator'), choices.people.find((p) => p.memberId === item.coordinator_id)?.name],
    [t('spoc'), [item.spoc_name, item.spoc_phone, item.spoc_email].join(' · ')],
    [t('minEducation'), label(lists.degree_exam, item.min_education_id)], [t('minAge'), item.min_age], [t('gender'), label(lists.gender, item.gender_id)],
    [t('minExperience'), item.min_experience], [t('disability'), item.disability], [t('motorcycle'), item.needs_motorcycle ? t('yes') : null],
    [t('description'), item.description], [t('remarks'), item.remarks],
  ];
  return (
    <Card>
      <CardBar>{item.name}{canEdit && <Button size="sm" variant="quiet" onClick={() => setEditing(true)}><PencilIcon aria-hidden /> {t('edit')}</Button>}</CardBar>
      <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
        {rows.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => <div key={k} className="flex gap-2"><dt className="shrink-0 text-muted-foreground">{k}:</dt><dd className="whitespace-pre-line">{v}</dd></div>)}
      </dl>
    </Card>
  );
}

export function SkillList({ opportunityId, skills, lists, canEdit }: { opportunityId: string; skills: Skill[]; lists: PlacementChoices['lists']; canEdit: boolean }) {
  const t = useTranslations('work.place');
  const tc = useTranslations('admin');
  const [adding, setAdding] = useState(false);
  const { pending, run } = useQuickSave();
  const add = useSave();
  return (
    <Card>
      <CardBar>{t('skills')}{canEdit && <Button size="sm" variant="quiet" onClick={() => setAdding(true)}><PlusIcon aria-hidden /> {t('addSkill')}</Button>}</CardBar>
      <PlainTable
        caption={t('skills')} empty={t('noSkills')}
        headers={[t('skillType'), t('skill'), t('level'), ...(canEdit ? [tc('actions')] : [])]}
        rows={skills.map((s) => ({
          key: s.id,
          cells: [
            label(lists.skill_type, s.skill_type_id), label(lists.skill_name, s.skill_id), label(lists.skill_level, s.level_id),
            ...(canEdit ? [<Button key="r" size="sm" variant="ghost" disabled={pending} aria-label={t('removeSkill', { name: label(lists.skill_name, s.skill_id) })} onClick={() => run(() => removeSkillAction({ id: s.id }), () => toast.success(t('skillRemoved')))}><Trash2Icon aria-hidden /></Button>] : []),
          ],
        }))}
      />
      {adding && (
        <FormDialog
          title={t('addSkill')} onClose={() => setAdding(false)} pending={add.pending} error={add.error} submitLabel={tc('save')}
          onSubmit={(v) => add.save(() => addSkillAction({ ...v, opportunity_id: opportunityId } as unknown as Parameters<typeof addSkillAction>[0]), () => { toast.success(t('skillAdded')); setAdding(false); })}
        >
          <FormGrid narrow>
            <SelectField name="skill_type_id" label={t('skillType')} required options={activeOptions(lists.skill_type, (x) => x.label)} empty={tc('choose')} error={add.fields.skill_type_id} />
            <SelectField name="skill_id" label={t('skill')} required options={activeOptions(lists.skill_name, (x) => x.label)} empty={tc('choose')} error={add.fields.skill_id} />
            <SelectField name="level_id" label={t('level')} required options={activeOptions(lists.skill_level, (x) => x.label)} empty={tc('choose')} error={add.fields.level_id} />
          </FormGrid>
        </FormDialog>
      )}
    </Card>
  );
}

/** Beneficiaries put forward for this job, and how each one went. */
export function CandidateList({ opportunityId, candidates, lists, canEdit }: { opportunityId: string; candidates: Candidate[]; lists: PlacementChoices['lists']; canEdit: boolean }) {
  const t = useTranslations('work.place');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [editing, setEditing] = useState<Candidate | 'new' | null>(null);
  const placed = candidates.filter((c) => c.placed_on).length;
  return (
    <Card>
      <CardBar>{t('candidatesTitle', { n: candidates.length, placed })}{canEdit && <Button size="sm" variant="quiet" onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('addCandidate')}</Button>}</CardBar>
      <PlainTable
        caption={t('candidates')} empty={t('noCandidates')} numbers={[5]}
        headers={[t('beneficiary'), t('fileNo'), t('selection'), t('offer'), t('placedOn'), t('salary'), ...(canEdit ? [tc('actions')] : [])]}
        rows={candidates.map((c) => ({
          key: c.id,
          cells: [
            c.beneficiary ? <Link key="n" href={`/program/beneficiaries/${c.beneficiary.id}?tab=placements`}>{c.beneficiary.name}</Link> : '—', c.beneficiary?.file_no ?? '',
            label(lists.selection_status, c.selection_id), label(lists.offer_status, c.offer_id), c.placed_on ? formatDate(c.placed_on, locale) : '', c.salary === null ? '' : formatINR(c.salary, locale),
            ...(canEdit ? [<Button key="e" size="sm" variant="ghost" onClick={() => setEditing(c)} aria-label={tc('editNamed', { name: c.beneficiary?.name ?? '' })}><PencilIcon aria-hidden /></Button>] : []),
          ],
        }))}
      />
      {editing && <CandidateDialog opportunityId={opportunityId} item={editing === 'new' ? undefined : editing} lists={lists} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function CandidateDialog({ opportunityId, item, lists, onClose }: { opportunityId: string; item?: Candidate; lists: PlacementChoices['lists']; onClose: () => void }) {
  const t = useTranslations('work.place');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={item ? (item.beneficiary?.name ?? '') : t('addCandidate')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveCandidateAction({ ...v, id: item?.id, opportunity_id: opportunityId, who: item ? undefined : (String(v.who ?? '') || undefined) } as unknown as Parameters<typeof saveCandidateAction>[0]), () => {
        toast.success(t('candidateSaved'));
        onClose();
      })}
    >
      <FormGrid narrow>
        {!item && <WhoPicker batches={[]} allowBatch={false} error={fields.who} />}
        <SelectField name="selection_id" label={t('selection')} required options={activeOptions(lists.selection_status, (x) => x.label, item?.selection_id)} empty={tc('choose')} defaultValue={item?.selection_id ?? ''} error={fields.selection_id} />
        <SelectField name="offer_id" label={t('offer')} options={activeOptions(lists.offer_status, (x) => x.label, item?.offer_id ?? undefined)} empty={tc('choose')} defaultValue={item?.offer_id ?? ''} error={fields.offer_id} />
        <TextField name="placed_on" type="date" label={t('placedOn')} defaultValue={item?.placed_on ?? ''} error={fields.placed_on} />
        <TextField name="salary" label={t('salary')} inputMode="decimal" defaultValue={item?.salary?.toString() ?? ''} error={fields.salary} />
        <TextAreaField name="note" label={t('note')} rows={2} maxLength={1000} defaultValue={item?.note ?? ''} error={fields.note} />
      </FormGrid>
    </FormDialog>
  );
}
