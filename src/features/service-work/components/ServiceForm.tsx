'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CheckField, Form, FormGrid, FormSection, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { activeOptions } from '@/lib/forms/options';
import { saveDeliveryAction, saveScheduleAction } from '../actions';
import type { DeliveryRow, ScheduleRow, ServiceChoices } from '../queries';
import { WhoPicker, type Chosen } from './WhoPicker';

type Base = Partial<Pick<DeliveryRow, 'service_id' | 'branch_id' | 'department_id' | 'program_id' | 'external' | 'charges' | 'cost' | 'contribution' | 'effort' | 'recommendation' | 'remarks'>> & { provider_id?: string | null };

/**
 * "Schedule Service" and "Avail Service". Choosing a service fills its department, charges, cost and effort, which can be
 * changed. Availing a scheduled service starts from what was scheduled.
 */
export function ServiceForm({ mode, choices, fixed, schedule, delivery, today, back }: {
  mode: 'schedule' | 'deliver'; choices: ServiceChoices; fixed?: Chosen | null; schedule?: ScheduleRow; delivery?: DeliveryRow; today: string; back: string;
}) {
  const t = useTranslations('work.svc');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const start: Base = delivery ?? schedule ?? {};
  const [serviceId, setServiceId] = useState(start.service_id ?? '');
  const [who, setWho] = useState<Chosen | null>(fixed ?? null);
  // A new service fills the boxes below from the catalogue; the key makes them start again from those values.
  const [filled, setFilled] = useState<Base>(start);

  function chooseService(id: string) {
    setServiceId(id);
    const s = choices.services.find((x) => x.id === id);
    if (s) setFilled((f) => ({ ...f, service_id: id, department_id: s.department_id, charges: s.charges, cost: s.cost, effort: s.effort, external: s.external }));
  }
  const branch = filled.branch_id ?? who?.branch_id ?? '';

  return (
    <Card>
      <CardBar>{mode === 'schedule' ? t('scheduleService') : t('availService')}</CardBar>
      <Form
        error={error}
        onSubmit={(v) => {
          const common = { ...v, service_id: serviceId } as Record<string, unknown>;
          if (mode === 'schedule') {
            save(() => saveScheduleAction(common as Parameters<typeof saveScheduleAction>[0]), () => { toast.success(t('scheduled')); router.push(back); });
          } else {
            const input = { ...common, id: delivery?.id, schedule_id: schedule?.id };
            save(() => saveDeliveryAction(input as Parameters<typeof saveDeliveryAction>[0]), () => { toast.success(t('availed')); router.push(back); });
          }
        }}
      >
        <FormSection title={t('forWhom')}>
          <FormGrid>
            <WhoPicker fixed={fixed} batches={choices.batches} error={fields.who} onChange={setWho} />
          </FormGrid>
        </FormSection>
        <FormSection title={t('service')}>
          <FormGrid>
            <SelectField name="service_pick" label={t('service')} required options={activeOptions(choices.services, (x) => x.name, start.service_id)} empty={tc('choose')}
              value={serviceId} onChange={(e) => chooseService(e.target.value)} error={fields.service_id} />
            <SelectField key={`p${serviceId}`} name="provider_id" label={t('provider')} required={mode === 'deliver'} options={activeOptions(choices.providers, (x) => x.name, start.provider_id ?? undefined)} empty={tc('choose')}
              defaultValue={filled.provider_id ?? ''} error={fields.provider_id} />
            <SelectField key={`b${who?.id}`} name="branch_id" label={t('branch')} required options={activeOptions(choices.branches, (x) => x.name, start.branch_id)} empty={tc('choose')}
              defaultValue={branch} error={fields.branch_id} />
            <SelectField key={`d${serviceId}`} name="department_id" label={t('department')} options={activeOptions(choices.departments, (x) => x.name, start.department_id ?? undefined)} empty={tc('choose')}
              defaultValue={filled.department_id ?? ''} error={fields.department_id} />
            <SelectField name="program_id" label={t('program')} options={activeOptions(choices.programs, (x) => x.name, start.program_id ?? undefined)} empty={tc('choose')}
              defaultValue={start.program_id ?? ''} error={fields.program_id} />
            {mode === 'schedule' ? (
              <>
                <TextField name="scheduled_on" type="date" label={t('scheduleDate')} required defaultValue={schedule?.scheduled_on ?? today} error={fields.scheduled_on} />
                <TextField name="ends_on" type="date" label={t('endDate')} defaultValue={schedule?.ends_on ?? ''} error={fields.ends_on} />
              </>
            ) : (
              <>
                {schedule && <TextField name="scheduled_shown" type="date" label={t('scheduleDate')} value={schedule.scheduled_on} readOnly />}
                <TextField name="starts_on" type="date" label={t('startDate')} required defaultValue={delivery?.starts_on ?? today} max={today} error={fields.starts_on} />
                <TextField name="ends_on" type="date" label={t('endDate')} required defaultValue={delivery?.ends_on ?? today} error={fields.ends_on} />
                <TextField name="receipt_no" label={t('receiptNo')} maxLength={40} defaultValue={delivery?.receipt_no ?? ''} error={fields.receipt_no} />
              </>
            )}
          </FormGrid>
        </FormSection>
        <FormSection title={t('money')}>
          <FormGrid key={serviceId}>
            <TextField name="charges" label={t('charges')} inputMode="decimal" defaultValue={String(filled.charges ?? 0)} error={fields.charges} />
            <TextField name="cost" label={t('cost')} inputMode="decimal" defaultValue={String(filled.cost ?? 0)} error={fields.cost} />
            <TextField name="contribution" label={t('contribution')} hint={t('contributionHint')} inputMode="decimal" defaultValue={String(filled.contribution ?? 0)} error={fields.contribution} />
            <TextField name="effort" label={t('effort')} maxLength={120} defaultValue={filled.effort ?? ''} error={fields.effort} />
            <CheckField name="external" label={t('external')} defaultChecked={filled.external ?? false} />
          </FormGrid>
        </FormSection>
        <FormSection title={t('notes')}>
          <FormGrid>
            <TextAreaField name="recommendation" label={t('recommendation')} rows={2} maxLength={1000} defaultValue={start.recommendation ?? ''} error={fields.recommendation} wide />
            {mode === 'deliver' && (
              <>
                <TextField name="outcome" label={t('outcome')} maxLength={500} defaultValue={delivery?.outcome ?? ''} error={fields.outcome} />
                <TextAreaField name="outcome_note" label={t('outcomeNote')} rows={2} maxLength={2000} defaultValue={delivery?.outcome_note ?? ''} error={fields.outcome_note} wide />
              </>
            )}
            <TextAreaField name="remarks" label={t('remarks')} rows={2} maxLength={1000} defaultValue={start.remarks ?? ''} error={fields.remarks} wide />
          </FormGrid>
        </FormSection>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="destructive" onClick={() => router.push(back)}>{tc('cancel')}</Button>
          <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('submit')}</Button>
        </div>
      </Form>
    </Card>
  );
}
