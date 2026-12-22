'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { PencilIcon } from 'lucide-react';
import { toast } from 'sonner';
import { CheckField, FormDialog, FormGrid, TextField, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { saveSeriesAction } from '../actions';
import type { Series } from '../queries';
import { exampleNumber } from '../rules';

/** How file numbers and, later, receipt and voucher numbers look. */
export function NumberingList({ series, fy, branchCode }: { series: Series[]; fy: string; branchCode: string }) {
  const t = useTranslations('admin');
  const [editing, setEditing] = useState<Series | null>(null);
  const [draft, setDraft] = useState({ pattern: '', digits: '4', next: '1' });
  const { pending, error, fields, save, clear } = useSave();
  const nameOf = (s: Series) => (t.has(`params.series.${s.key}`) ? t(`params.series.${s.key}`) : s.name);
  const example = (pattern: string, digits: number, next: number) => exampleNumber({ pattern: pattern.toUpperCase(), digits, next, branch: branchCode, fy });
  const open = (s: Series) => {
    clear();
    setDraft({ pattern: s.pattern, digits: String(s.digits), next: String(s.next_value) });
    setEditing(s);
  };
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t('params.numberOf')}</TableHead><TableHead>{t('params.nextExample')}</TableHead>
            <TableHead className="hidden sm:table-cell">{t('params.pattern')}</TableHead><TableHead className="hidden md:table-cell">{t('params.restart')}</TableHead><TableHead>{t('actions')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {series.map((s) => (
            <TableRow key={s.key}>
              <TableCell className="font-medium">{nameOf(s)}</TableCell>
              <TableCell className="font-mono">{example(s.pattern, s.digits, s.next_value)}</TableCell>
              <TableCell className="hidden font-mono text-muted-foreground sm:table-cell">{s.pattern}</TableCell>
              <TableCell className="hidden md:table-cell">{s.restart_yearly ? t('params.yes') : t('params.no')}</TableCell>
              <TableCell><Button variant="ghost" size="sm" onClick={() => open(s)} aria-label={t('editNamed', { name: nameOf(s) })}><PencilIcon aria-hidden /> {t('edit')}</Button></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {editing && (
        <FormDialog
          title={nameOf(editing)} intro={t('params.patternIntro')} onClose={() => setEditing(null)} error={error} pending={pending} submitLabel={t('submit')}
          onSubmit={(v) => save(() => saveSeriesAction({ ...v, key: editing.key }), () => { toast.success(t('saved', { name: nameOf(editing) })); setEditing(null); })}
        >
          <p className="rounded-md bg-secondary px-3 py-3 text-center">
            <span className="block text-xs text-muted-foreground">{t('params.nextExample')}</span>
            <span className="break-all font-mono text-lg font-semibold">{example(draft.pattern, Math.min(10, Number(draft.digits) || 1), Number(draft.next) || 1)}</span>
          </p>
          <FormGrid narrow>
            <TextField name="pattern" label={t('params.pattern')} hint={t('params.patternHint')} className="font-mono uppercase" required maxLength={40} value={draft.pattern} onChange={(e) => setDraft({ ...draft, pattern: e.target.value })} error={fields.pattern} wide />
            <TextField name="digits" type="number" min={1} max={10} label={t('params.digits')} required value={draft.digits} onChange={(e) => setDraft({ ...draft, digits: e.target.value })} error={fields.digits} />
            <TextField name="next_value" type="number" min={editing.next_value} label={t('params.next')} hint={t('params.nextHint')} required value={draft.next} onChange={(e) => setDraft({ ...draft, next: e.target.value })} error={fields.next_value} />
          </FormGrid>
          <CheckField name="restart_yearly" label={t('params.restart')} hint={t('params.restartHint')} defaultChecked={editing.restart_yearly} />
        </FormDialog>
      )}
    </>
  );
}
