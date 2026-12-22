'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { FileField, type StoredFile } from '@/components/patterns/FileField';
import { FieldError, Form, FormDialog, FormGrid, FormSection, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { assignVolunteersAction, saveActivityAction, saveHoursAction, unassignAction } from '../actions';
import type { ActivityChoices, ActivityRow } from '../queries';

const label = (list: { id: string; label: string }[], id: string | null) => list.find((x) => x.id === id)?.label ?? '';

export function ActivityTable({ rows, choices, title, action }: { rows: ActivityRow[]; choices: ActivityChoices; title: string; action?: React.ReactNode }) {
  const t = useTranslations('hr.act');
  const locale = useLocale() as Locale;
  return (
    <Card className="space-y-3">
      <CardBar>{title}{action}</CardBar>
      <PlainTable caption={title} empty={t('none')} headers={[t('name'), t('dates'), t('branch'), t('contact'), t('people'), t('stage')]}
        rows={rows.map((a) => ({
          key: a.id,
          cells: [
            <Link key="n" href={`/hr/volunteer-activities/${a.id}`} className="font-medium">{label(choices.lists.volunteer_activity, a.name_id)}</Link>, t('fromTo', { from: formatDate(a.starts_on, locale), to: formatDate(a.ends_on, locale) }), choices.branches.find((b) => b.id === a.branch_id)?.name,
            choices.people.find((p) => p.id === a.contact_id)?.name, <Badge key="p" tone={a.assigned.length >= a.needed ? 'ok' : 'warn'}>{t('ofNeeded', { n: a.assigned.length, all: a.needed })}</Badge>,
            <Badge key="s" tone={choices.lists.activity_stage.find((s) => s.id === a.stage_id)?.behaviour === 'closed' ? 'neutral' : 'info'}>{label(choices.lists.activity_stage, a.stage_id)}</Badge>,
          ],
        }))} />
    </Card>
  );
}

export function ActivityForm({ activity: a, choices, today, me, readOnly }: { activity?: ActivityRow; choices: ActivityChoices; today: string; me: string; readOnly?: boolean }) {
  const t = useTranslations('hr.act');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<StoredFile | null>(a?.file_id ? { id: a.file_id, name: a.file?.name ?? t('file') } : null);
  const [skills, setSkills] = useState<{ skill_id: string; level_id: string }[]>(a?.skills.map((s) => ({ skill_id: s.skill_id, level_id: s.level_id ?? '' })) ?? []);
  const { lists } = choices;
  const set = (i: number, v: Partial<(typeof skills)[number]>) => setSkills(skills.map((s, j) => (j === i ? { ...s, ...v } : s)));
  return (
    <Card className="space-y-3">
      <CardBar>{a ? t('details') : t('add')}</CardBar>
      <Form error={error} onSubmit={(v) => save(() => saveActivityAction({ ...v, id: a?.id, file_id: file?.id ?? '', skills: skills.filter((s) => s.skill_id).map((s) => ({ skill_id: s.skill_id, level_id: s.level_id || null })) }), (id) => {
        toast.success(tc('savedShort'));
        if (!a) router.push(`/hr/volunteer-activities/${id}`);
      })}>
        <fieldset disabled={readOnly} className="contents">
          <FormGrid>
            <SelectField name="name_id" label={t('name')} required empty={tc('choose')} options={activeOptions(lists.volunteer_activity, (x) => x.label, a?.name_id)} defaultValue={a?.name_id ?? ''} error={fields.name_id} />
            <TextField name="needed" label={t('needed')} required inputMode="numeric" defaultValue={a?.needed ?? ''} error={fields.needed} />
            <TextField name="starts_on" type="date" label={t('starts')} required defaultValue={a?.starts_on ?? today} error={fields.starts_on} />
            <TextField name="ends_on" type="date" label={t('ends')} required defaultValue={a?.ends_on ?? today} error={fields.ends_on} />
            <SelectField name="branch_id" label={t('branch')} required empty={tc('choose')} options={activeOptions(choices.branches, (x) => x.name, a?.branch_id)} defaultValue={a?.branch_id ?? (choices.branches.length === 1 ? choices.branches[0]!.id : '')} error={fields.branch_id} />
            <SelectField name="department_id" label={t('department')} empty={t('noDepartment')} options={activeOptions(choices.departments, (x) => x.name, a?.department_id)} defaultValue={a?.department_id ?? ''} error={fields.department_id} />
            <SelectField name="contact_id" label={t('contact')} required options={activeOptions(choices.people, (x) => x.name, a?.contact_id)} defaultValue={a?.contact_id ?? me} error={fields.contact_id} />
            <SelectField name="stage_id" label={t('stage')} required options={activeOptions(lists.activity_stage, (x) => x.label, a?.stage_id)} defaultValue={a?.stage_id} error={fields.stage_id} />
          </FormGrid>
          <TextAreaField name="description" label={t('description')} rows={3} maxLength={4000} defaultValue={a?.description ?? ''} error={fields.description} />
          <TextAreaField name="deliverables" label={t('deliverables')} rows={2} maxLength={4000} defaultValue={a?.deliverables ?? ''} error={fields.deliverables} />
          <FormSection title={t('skills')}>
            {skills.map((s, i) => (
              <div key={i} className="flex flex-wrap items-end gap-3">
                <SelectField name={`skill_${i}`} label={t('skill')} empty={tc('choose')} options={activeOptions(lists.skill_name, (x) => x.label, s.skill_id)} value={s.skill_id} onChange={(e) => set(i, { skill_id: e.target.value })} />
                <SelectField name={`level_${i}`} label={t('level')} empty={t('anyLevel')} options={activeOptions(lists.skill_level, (x) => x.label, s.level_id)} value={s.level_id} onChange={(e) => set(i, { level_id: e.target.value })} />
                <Button type="button" variant="ghost" aria-label={t('removeSkill')} onClick={() => setSkills(skills.filter((_, j) => j !== i))}><Trash2Icon aria-hidden /></Button>
              </div>
            ))}
            <FieldError code={fields.skills} />
            <div><Button type="button" size="sm" variant="outline" onClick={() => setSkills([...skills, { skill_id: '', level_id: '' }])}><PlusIcon aria-hidden /> {t('addSkill')}</Button></div>
          </FormSection>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="activity-file">{t('document')}</Label>
            <FileField id="activity-file" purpose="document" accept="application/pdf,image/jpeg,image/png,image/webp" value={file} onChange={setFile} onBusy={setBusy} disabled={readOnly} />
            <FieldError code={fields.file_id} />
          </div>
        </fieldset>
        {!readOnly && <div className="flex justify-end gap-2"><Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button><Button type="submit" disabled={pending || busy}>{pending ? tc('saving') : tc('submit')}</Button></div>}
      </Form>
    </Card>
  );
}

export function AssignedTable({ activity, volunteers, canEdit }: { activity: ActivityRow; volunteers: { id: string; name: string; active: boolean }[]; canEdit: boolean }) {
  const t = useTranslations('hr.act');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const { pending, run } = useQuickSave();
  const [open, setOpen] = useState(false);
  const rows = activity.assigned.filter((x) => x.volunteer);
  const hours = rows.reduce((s, x) => s + Number(x.hours ?? 0), 0);
  return (
    <Card className="space-y-3">
      <CardBar>{t('assigned')}{canEdit && <Button size="sm" variant="quiet" onClick={() => setOpen(true)}><PlusIcon aria-hidden /> {t('assign')}</Button>}</CardBar>
      <p className="text-sm text-muted-foreground">{t('summary', { n: rows.length, all: activity.needed, hours: formatNumber(hours, locale) })}</p>
      <PlainTable caption={t('assigned')} empty={t('nobody')} headers={[t('volunteer'), t('phone'), t('hours'), ...(canEdit ? [tc('actions')] : [])]}
        rows={rows.map((x) => ({
          key: x.volunteer!.id,
          cells: [
            <Link key="v" href={`/hr/volunteers/${x.volunteer!.id}`}>{t('named', { name: x.volunteer!.name, number: x.volunteer!.file_no })}</Link>, x.volunteer!.phone,
            canEdit ? <Input key={`h${x.hours}`} aria-label={t('hoursOf', { name: x.volunteer!.name })} inputMode="decimal" className="w-24" defaultValue={x.hours ?? ''} disabled={pending}
              onBlur={(e) => e.target.value.trim() !== String(x.hours ?? '') && run(() => saveHoursAction({ activity_id: activity.id, volunteer_id: x.volunteer!.id, hours: e.target.value }), () => toast.success(t('hoursSaved')))} /> : x.hours,
            ...(canEdit ? [<Button key="r" size="sm" variant="ghost" disabled={pending} aria-label={t('remove', { name: x.volunteer!.name })} onClick={() => window.confirm(t('removeAsk', { name: x.volunteer!.name })) && run(() => unassignAction({ activity_id: activity.id, volunteer_id: x.volunteer!.id }), () => toast.success(t('removed')))}><Trash2Icon aria-hidden /></Button>] : []),
          ],
        }))} />
      {open && <AssignDialog activityId={activity.id} volunteers={volunteers.filter((v) => v.active && !rows.some((x) => x.volunteer!.id === v.id))} onClose={() => setOpen(false)} />}
    </Card>
  );
}

function AssignDialog({ activityId, volunteers, onClose }: { activityId: string; volunteers: { id: string; name: string }[]; onClose: () => void }) {
  const t = useTranslations('hr.act');
  const { pending, error, fields, save } = useSave();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const shown = volunteers.filter((v) => v.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 50);
  return (
    <FormDialog title={t('assign')} onClose={onClose} pending={pending} error={error ?? fields.volunteer_ids} submitLabel={t('assignN', { n: picked.length })}
      onSubmit={() => save(() => assignVolunteersAction({ activity_id: activityId, volunteer_ids: picked }), () => { toast.success(t('assignedDone')); onClose(); })}>
      <TextField name="find" label={t('find')} value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="max-h-72 overflow-y-auto">
        {shown.map((v) => <li key={v.id}><label className="flex min-h-11 items-center gap-3 text-sm"><Checkbox checked={picked.includes(v.id)} onCheckedChange={(c) => setPicked(c === true ? [...picked, v.id] : picked.filter((x) => x !== v.id))} /> {v.name}</label></li>)}
        {!shown.length && <li className="text-sm text-muted-foreground">{t('noVolunteers')}</li>}
      </ul>
    </FormDialog>
  );
}
