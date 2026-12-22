'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { DownloadIcon, FileSpreadsheetIcon, FileTextIcon } from 'lucide-react';
import { toast } from 'sonner';
import { downloadBase64 } from '@/components/patterns/ExportMenu';
import { Form, FormGrid, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { programReportAction } from '../actions';
import { REPORTS, type ReportKey } from '../schema';

/** The Program reports, grouped as in the menu. Pick one, set the period and branch, and download it. */
export function ReportPicker({ branches, from, to }: { branches: { id: string; name: string }[]; from: string; to: string }) {
  const t = useTranslations('work.report');
  const tc = useTranslations('admin');
  const [report, setReport] = useState<ReportKey>('registrations');
  const [format, setFormat] = useState<'xlsx' | 'pdf'>('xlsx');
  const { pending, error, fields, save } = useSave();
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
      <div className="grid gap-4 sm:grid-cols-2">
        {(Object.keys(REPORTS) as (keyof typeof REPORTS)[]).map((g) => (
          <Card key={g}>
            <CardBar>{t(`groups.${g}`)}</CardBar>
            <ul className="flex flex-col gap-1" role="radiogroup" aria-label={t(`groups.${g}`)}>
              {REPORTS[g].map((r) => (
                <li key={r}>
                  <button type="button" role="radio" aria-checked={report === r} onClick={() => setReport(r)}
                    className={cn('w-full rounded-md px-3 py-2 text-left text-sm', report === r ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary')}>
                    <span className="block font-medium">{t(`names.${r}`)}</span>
                    <span className={cn('block text-xs', report === r ? 'opacity-90' : 'text-muted-foreground')}>{t(`notes.${r}`)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        ))}
      </div>
      <Card className="h-fit lg:sticky lg:top-4">
        <CardBar>{t(`names.${report}`)}</CardBar>
        <Form
          error={error}
          onSubmit={(v) => save(() => programReportAction({ report, format, from: String(v.from), to: String(v.to), branch_id: String(v.branch_id ?? '') } as unknown as Parameters<typeof programReportAction>[0]), (file) => {
            downloadBase64(file);
            toast.success(t('ready'));
          })}
        >
          <FormGrid narrow>
            <TextField name="from" type="date" label={t('from')} required defaultValue={from} error={fields.from} />
            <TextField name="to" type="date" label={t('to')} required defaultValue={to} error={fields.to} />
            <SelectField name="branch_id" label={t('branch')} options={branches.map((b) => ({ value: b.id, label: b.name }))} empty={t('allBranches')} defaultValue="" error={fields.branch_id} />
          </FormGrid>
          <fieldset className="flex gap-2">
            <legend className="mb-1.5 text-[13px] text-muted-foreground">{t('format')}</legend>
            {(['xlsx', 'pdf'] as const).map((f) => (
              <Button key={f} type="button" size="sm" variant={format === f ? 'default' : 'quiet'} aria-pressed={format === f} onClick={() => setFormat(f)}>
                {f === 'xlsx' ? <FileSpreadsheetIcon aria-hidden /> : <FileTextIcon aria-hidden />} {t(`formats.${f}`)}
              </Button>
            ))}
          </fieldset>
          <div className="flex justify-end"><Button type="submit" disabled={pending}><DownloadIcon aria-hidden /> {pending ? tc('saving') : t('download')}</Button></div>
        </Form>
      </Card>
    </div>
  );
}
