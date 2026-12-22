'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Form, FormGrid, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { saveBranchAction } from '../actions';
import type { BranchRow } from '../queries';
import { AddressFields } from './AddressFields';

type Props = { branch?: BranchRow; branches: { id: string; name: string; active: boolean }[]; states: string[] };

export function BranchForm({ branch, branches, states }: Props) {
  const t = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const above = branches.filter((b) => b.id !== branch?.id && (b.active || b.id === branch?.reports_to)).map((b) => ({ value: b.id, label: b.name }));
  return (
    <Card>
      <CardBar>{branch ? t('branches.edit') : t('branches.add')}</CardBar>
      <Form
        error={error}
        onSubmit={(v) =>
          save(() => saveBranchAction({ ...v, id: branch?.id }), () => {
            toast.success(t('saved', { name: String(v.name) }));
            router.push('/admin/branches');
          })
        }
      >
        <FormGrid>
          <TextField name="name" label={t('branches.name')} required maxLength={120} defaultValue={branch?.name} error={fields.name} />
          <SelectField name="reports_to" label={t('branches.reportsTo')} options={above} empty={t('branches.nobody')} defaultValue={branch?.reports_to ?? ''} error={fields.reports_to} />
          <TextField name="code" label={t('branches.code')} required maxLength={10} className="uppercase" hint={t('branches.codeHint')} defaultValue={branch?.code} error={fields.code} />
          <AddressFields value={branch ?? {}} states={states} errors={fields} />
        </FormGrid>
        <div className="flex justify-end gap-2">
          <Button asChild variant="destructive"><Link href="/admin/branches" className="no-underline">{t('cancel')}</Link></Button>
          <Button type="submit" disabled={pending}>{pending ? t('saving') : t('submit')}</Button>
        </div>
      </Form>
    </Card>
  );
}
