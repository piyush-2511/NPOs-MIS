'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { CheckField, Form, FormGrid, SelectField, TextAreaField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { DonorPicker, type ChosenDonor } from '@/features/donors/components/DonorPicker';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { saveEngagementAction } from '../actions';
import type { EngagementChoices, EngagementRow } from '../queries';

export function EngagementList({ choices, canEdit, ...table }: { rows: EngagementRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; choices: EngagementChoices; canEdit: boolean }) {
  const t = useTranslations('fund.eng');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const type = (e: EngagementRow) => choices.lists.engagement_type.find((x) => x.id === e.type_id)?.label ?? '';
  const columns: Column<EngagementRow>[] = [
    { key: 'engaged_on', label: t('date'), cell: (e) => <span className="whitespace-nowrap">{formatDate(e.engaged_on, locale)}</span>, sortable: true, locked: true },
    { key: 'donor', label: t('donor'), cell: (e) => <Link href={`/fundraising/donors/${e.donor_id}?tab=engagements`} className="font-medium">{e.donor.name}</Link>, locked: true },
    { key: 'type', label: t('type'), cell: type }, { key: 'medium', label: t('medium'), cell: (e) => choices.lists.engagement_medium.find((x) => x.id === e.medium_id)?.label },
    { key: 'subject', label: t('subject'), cell: (e) => e.subject }, { key: 'direction', label: t('direction'), cell: (e) => t(`directions.${e.direction}`) }, { key: 'by', label: t('user'), cell: (e) => choices.people.find((p) => p.id === e.member_id)?.name },
    ...(canEdit ? [{ key: 'edit', label: tc('actions'), locked: true, cell: (e: EngagementRow) => <Button asChild size="sm" variant="ghost"><Link href={`/fundraising/engagements/${e.id}`} aria-label={tc('editNamed', { name: e.subject })}><PencilIcon aria-hidden /></Link></Button> }] : []),
  ];
  return (
    <DataTable
      {...table} columns={columns} rowKey={(e) => e.id} viewKey="engagements" empty={t('none')} mobileTitle={(e) => e.donor.name} mobileSubtitle={(e) => `${formatDate(e.engaged_on, locale)} · ${type(e)} · ${e.subject}`}
      toolbar={canEdit && <Button asChild><Link href="/fundraising/engagements/new" className="no-underline"><PlusIcon aria-hidden /> {t('add')}</Link></Button>}
    />
  );
}

export function EngagementForm({ item, donor, choices, me, today }: { item?: EngagementRow; donor?: ChosenDonor | null; choices: EngagementChoices; me: string; today: string }) {
  const t = useTranslations('fund.eng');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const { lists } = choices;
  return (
    <Card>
      <CardBar>{item ? t('edit') : t('add')}</CardBar>
      <Form
        error={error}
        onSubmit={(v, fd) => save(() => saveEngagementAction({ ...v, donor_id: fd.getAll('donor_id').map(String), id: item?.id }), (n) => {
          toast.success(t('saved', { n }));
          if (donor) router.push(`/fundraising/donors/${donor.id}?tab=engagements`); else router.push('/fundraising/engagements');
        })}
      >
        <FormGrid>
          <DonorPicker label={t('donor')} required many={!item} hint={item || donor ? undefined : t('manyHint')} fixed={item ? { id: item.donor_id, name: `${item.donor.name} (${item.donor.file_no})` } : donor} error={fields.donor_id} />
          <SelectField name="member_id" label={t('user')} required options={activeOptions(choices.people, (p) => p.name, item?.member_id)} defaultValue={item?.member_id ?? me} error={fields.member_id} />
          <TextField name="engaged_on" type="date" label={t('date')} required max={today} defaultValue={item?.engaged_on ?? today} error={fields.engaged_on} />
          <SelectField name="type_id" label={t('type')} required options={activeOptions(lists.engagement_type, (x) => x.label, item?.type_id)} empty={tc('choose')} defaultValue={item?.type_id ?? ''} error={fields.type_id} />
          <SelectField name="medium_id" label={t('medium')} required options={activeOptions(lists.engagement_medium, (x) => x.label, item?.medium_id)} empty={tc('choose')} defaultValue={item?.medium_id ?? ''} error={fields.medium_id} />
          <SelectField name="direction" label={t('direction')} required options={(['to_donor', 'from_donor'] as const).map((k) => ({ value: k, label: t(`directions.${k}`) }))} defaultValue={item?.direction ?? 'to_donor'} error={fields.direction} />
          <SelectField name="plan_id" label={t('plan')} options={activeOptions(lists.donation_plan, (x) => x.label, item?.plan_id)} empty={tc('choose')} defaultValue={item?.plan_id ?? ''} error={fields.plan_id} />
          <TextField name="subject" label={t('subject')} required maxLength={200} defaultValue={item?.subject ?? ''} error={fields.subject} />
          <CheckField name="led_to_donation" label={t('led')} defaultChecked={item?.led_to_donation} />
          <TextAreaField name="description" label={t('description')} rows={3} maxLength={4000} defaultValue={item?.description ?? ''} error={fields.description} wide />
          <TextAreaField name="remarks" label={t('remarks')} rows={2} maxLength={2000} defaultValue={item?.remarks ?? ''} error={fields.remarks} wide />
        </FormGrid>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
          <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('submit')}</Button>
        </div>
      </Form>
    </Card>
  );
}
