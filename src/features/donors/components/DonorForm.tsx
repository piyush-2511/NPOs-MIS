'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { FlexInput } from '@/components/patterns/FlexFields';
import { Form, FormGrid, FormSection, SelectField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { readFlex, shownSections, type FlexForm } from '@/lib/forms/flex-values';
import { activeOptions } from '@/lib/forms/options';
import { saveDonorAction } from '../actions';
import type { DonorRow } from '../queries';

/** Adds a donor or changes one. The fields are the admin's: each type of donor shows its own. */
export function DonorForm({ form, donor, defaults = {}, readOnly }: { form: FlexForm; donor?: DonorRow; defaults?: Record<string, unknown>; readOnly?: boolean }) {
  const t = useTranslations('fund.donor');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const [busy, setBusy] = useState(false);
  const types = form.types.filter((x) => x.active || x.id === donor?.type_id);
  const [typeId, setTypeId] = useState(donor?.type_id ?? types[0]?.id ?? '');
  const sections = shownSections(form, 'main', typeId);
  const all = sections.flatMap((s) => s.fields);
  const values: Record<string, unknown> = donor
    ? { ...donor.data, ...Object.fromEntries(all.filter((f) => f.core).map((f) => [f.key, (donor as unknown as Record<string, unknown>)[f.core!]])) }
    : defaults;
  return (
    <Card>
      <CardBar>{donor ? t('details') : t('add')}</CardBar>
      <Form
        error={error}
        onSubmit={(_, fd) => save(() => saveDonorAction({ id: donor?.id, type_id: typeId, values: readFlex(all, fd) }), (id) => {
          toast.success(tc('saved', { name: String(fd.get('x_name') ?? '') }));
          if (!donor) router.push(`/fundraising/donors/${id}`);
        })}
      >
        <fieldset disabled={readOnly} className="contents">
          {sections.map((s, i) => (
            <FormSection key={s.id} title={s.name}>
              <FormGrid>
                {i === 0 && <SelectField name="type_id" label={t('type')} required options={activeOptions(types, (x) => x.name, donor?.type_id)} value={typeId} onChange={(e) => setTypeId(e.target.value)} error={fields.type_id} />}
                {s.fields.map((f) => <FlexInput key={f.id} field={f} value={values[f.key]} error={fields[f.key]} onBusy={setBusy} />)}
              </FormGrid>
            </FormSection>
          ))}
        </fieldset>
        {!readOnly && (
          <div className="flex justify-end gap-2">
            <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
            <Button type="submit" disabled={pending || busy}>{pending ? tc('saving') : tc('submit')}</Button>
          </div>
        )}
      </Form>
    </Card>
  );
}
