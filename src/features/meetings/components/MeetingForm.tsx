'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Form, FormGrid, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import type { BoardName } from '@/features/board/queries';
import { activeOptions } from '@/lib/forms/options';
import type { ListValue } from '@/lib/org/lists';
import { saveMeetingAction } from '../actions';
import type { Meeting } from '../queries';
import { HELD_AS } from '../schema';

export function MeetingForm({ meeting: m, types, board, today }: { meeting?: Meeting; types: ListValue[]; board: BoardName[]; today: string }) {
  const t = useTranslations('gov.meet');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const people = (current?: string | null) => activeOptions(board, (b) => b.name, current);
  return (
    <Card className="space-y-3">
      <CardBar>{m ? t('edit') : t('plan')}</CardBar>
      <Form error={error} onSubmit={(v) => save(() => saveMeetingAction({ ...v, id: m?.id }), (id) => { toast.success(tc('saved', { name: String(v.title) })); router.push(`/governance/meetings/${id}`); })}>
        <FormGrid>
          <SelectField name="type_id" label={t('type')} required options={activeOptions(types, (x) => x.label, m?.type_id)} defaultValue={m?.type_id ?? types.find((x) => x.active)?.id} error={fields.type_id} />
          <TextField name="title" label={t('name')} required maxLength={160} placeholder={t('nameExample')} defaultValue={m?.title} error={fields.title} />
          <TextField name="meets_on" type="date" label={t('date')} required defaultValue={m?.meets_on ?? today} error={fields.meets_on} />
          <TextField name="starts_at" type="time" label={t('time')} required defaultValue={m?.starts_at ?? '11:00'} error={fields.starts_at} />
          <SelectField name="held_as" label={t('heldAs')} required options={HELD_AS.map((k) => ({ value: k, label: t(`held.${k}`) }))} defaultValue={m?.held_as ?? 'in_person'} error={fields.held_as} />
          <TextField name="venue" label={t('venue')} hint={t('venueHint')} required maxLength={500} defaultValue={m?.venue} error={fields.venue} />
          <SelectField name="chair_id" label={t('chair')} empty={tc('choose')} options={people(m?.chair_id)} defaultValue={m?.chair_id ?? ''} error={fields.chair_id} />
          <SelectField name="secretary_id" label={t('secretary')} empty={tc('choose')} options={people(m?.secretary_id)} defaultValue={m?.secretary_id ?? ''} error={fields.secretary_id} />
          <TextAreaField name="agenda" label={t('agenda')} hint={t('agendaHint')} required wide rows={6} defaultValue={m?.agenda.join('\n')} error={fields.agenda} />
          <TextAreaField name="note" label={t('note')} wide rows={3} maxLength={2000} defaultValue={m?.note ?? ''} error={fields.note} />
        </FormGrid>
        <div className="flex justify-end gap-2"><Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button><Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('save')}</Button></div>
      </Form>
    </Card>
  );
}
