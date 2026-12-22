'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { DownloadIcon } from 'lucide-react';
import { toast } from 'sonner';
import { downloadBase64 } from '@/components/patterns/ExportMenu';
import { Form, FormGrid, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { donorReportAction } from '../actions';
import { DONOR_REPORTS, type DonorReport } from '../schema';

export function DonorReportPicker({ types, from, to, canPrivate }: { types: { id: string; name: string }[]; from: string; to: string; canPrivate: boolean }) {
  const t = useTranslations('fund.report');
  const [report, setReport] = useState<DonorReport>('donations');
  const { pending, error, fields, save } = useSave();
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="grid gap-4 sm:grid-cols-2">
        {(Object.keys(DONOR_REPORTS) as (keyof typeof DONOR_REPORTS)[]).map((g) => (
          <Card key={g}>
            <CardBar>{t(`groups.${g}`)}</CardBar>
            <ul className="flex flex-col gap-1" role="radiogroup" aria-label={t(`groups.${g}`)}>
              {DONOR_REPORTS[g].filter((r) => r !== 'statement' || canPrivate).map((r) => (
                <li key={r}>
                  <button type="button" role="radio" aria-checked={report === r} onClick={() => setReport(r)} className={cn('w-full rounded-md px-3 py-2 text-left text-sm', report === r ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary')}>
                    <span className="block font-medium">{t(`names.${r}`)}</span>
                    <span className={cn('block text-xs', report === r ? 'opacity-90' : 'text-muted-foreground')}>{t(`notes.${r}`)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <Card className="lg:sticky lg:top-4">
        <CardBar>{t(`names.${report}`)}</CardBar>
        {report === 'statement' && <p className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">{t('statementNote')}</p>}
        <Form error={error} onSubmit={(v) => save(() => donorReportAction({ above: '0', ...v, report }), (file) => { downloadBase64(file); toast.success(t('ready')); })}>
          <FormGrid narrow>
            <TextField name="from" type="date" label={t('from')} required defaultValue={from} error={fields.from} />
            <TextField name="to" type="date" label={t('to')} required defaultValue={to} error={fields.to} />
            <SelectField name="type_id" label={t('h.type')} options={types.map((x) => ({ value: x.id, label: x.name }))} empty={t('allTypes')} error={fields.type_id} />
            {report === 'above' && <TextField name="above" inputMode="decimal" label={t('above')} required defaultValue="10000" error={fields.above} />}
            <SelectField name="format" label={t('format')} options={[{ value: 'xlsx', label: t('excel') }, { value: 'pdf', label: t('pdf') }]} error={fields.format} />
          </FormGrid>
          <div className="flex justify-end"><Button type="submit" disabled={pending}><DownloadIcon aria-hidden /> {pending ? t('preparing') : t('download')}</Button></div>
        </Form>
      </Card>
    </div>
  );
}
