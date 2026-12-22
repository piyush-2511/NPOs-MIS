'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { CheckField, FormDialog, FormGrid, SelectField, selectClass, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { readyPercent } from '@/lib/governance/status';
import { localName } from '@/lib/i18n/label';
import { readinessPdfAction, saveAnswerAction, saveItemAction } from '../actions';
import type { ReadyItem } from '../queries';
import { ANSWERS, SECTIONS } from '../schema';

const tone = (r: string) => (r === 'yes' ? 'ok' : r === 'partly' ? 'warn' : r === 'no' ? 'bad' : 'neutral');

export function ReadinessPdfButton() {
  const t = useTranslations('gov.ready');
  return <DownloadButton label={t('pdf')} make={() => readinessPdfAction({})} />;
}

export function ReadinessLists({ items, canEdit }: { items: ReadyItem[]; canEdit: boolean }) {
  const t = useTranslations('gov.ready');
  const tc = useTranslations('admin');
  const locale = useLocale();
  const { pending, run } = useQuickSave();
  const [edit, setEdit] = useState<ReadyItem | { section: string } | null>(null);
  const [hidden, setHidden] = useState(false);
  const shown = items.filter((i) => i.active || hidden);
  const name = (i: ReadyItem) => localName(locale, i.label, i.label_hi);
  return (
    <>
      {items.some((i) => !i.active) && <div className="flex justify-end"><Button variant="quiet" size="sm" onClick={() => setHidden(!hidden)}>{hidden ? t('hideHidden') : t('showHidden')}</Button></div>}
      <div className="grid items-start gap-3.5 xl:grid-cols-2">
        {SECTIONS.map((s) => {
          const rows = shown.filter((i) => i.section === s);
          return (
            <Card key={s} className="space-y-3">
              <CardBar>{t(`sections.${s}`)}<span className="flex items-center gap-2 text-sm font-normal">{t('percent', { n: readyPercent(rows.filter((i) => i.active).map((i) => i.result)) })}{canEdit && <Button size="sm" variant="quiet" onClick={() => setEdit({ section: s })} aria-label={t('addTo', { name: t(`sections.${s}`) })}><PlusIcon aria-hidden /></Button>}</span></CardBar>
              <ul className="flex flex-col divide-y divide-border">
                {rows.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm first:pt-0 last:pb-0">
                    <div className="min-w-48 flex-1">
                      <span className={i.active ? 'font-medium' : 'text-muted-foreground line-through'}>{name(i)}</span>
                      {i.must_have && <span className="ml-2 text-xs font-semibold text-muted-foreground">{t('mustHave')}</span>}
                      {i.note && <p className="text-xs text-muted-foreground">{i.note}</p>}
                    </div>
                    <Badge tone={tone(i.result)}>{t(`answers.${i.result}`)}</Badge>
                    {canEdit && (
                      <div className="flex items-center gap-1">
                        <select aria-label={t('answerOf', { name: name(i) })} className={`${selectClass} w-44!`} disabled={pending} value={i.answer ?? ''} onChange={(e) => { const answer = e.target.value; run(() => saveAnswerAction({ id: i.id, answer })); }}>
                          <option value="">{i.auto ? t('byApp') : t('notAnswered')}</option>
                          {ANSWERS.map((a) => <option key={a} value={a}>{t(`answers.${a}`)}</option>)}
                        </select>
                        <Button variant="ghost" size="sm" onClick={() => setEdit(i)} aria-label={tc('editNamed', { name: name(i) })}><PencilIcon aria-hidden /></Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
      {edit && <ItemDialog row={'id' in edit ? edit : undefined} section={edit.section} onClose={() => setEdit(null)} />}
    </>
  );
}

function ItemDialog({ row, section, onClose }: { row?: ReadyItem; section: string; onClose: () => void }) {
  const t = useTranslations('gov.ready');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog title={row ? tc('editNamed', { name: row.label }) : t('add')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')} onSubmit={(v) => save(() => saveItemAction({ active: !row, ...v, id: row?.id }), () => { toast.success(tc('saved', { name: String(v.label) })); onClose(); })}>
      <FormGrid narrow>
        <TextField name="label" label={t('paper')} required maxLength={160} defaultValue={row?.label} error={fields.label} />
        <TextField name="label_hi" label={t('paperHi')} maxLength={160} defaultValue={row?.label_hi ?? ''} error={fields.label_hi} />
        <SelectField name="section" label={t('section')} required options={SECTIONS.map((s) => ({ value: s, label: t(`sections.${s}`) }))} defaultValue={section} error={fields.section} />
        <TextAreaField name="note" label={t('note')} hint={t('noteHint')} wide rows={2} maxLength={500} defaultValue={row?.note ?? ''} error={fields.note} />
      </FormGrid>
      <CheckField name="must_have" label={t('mustHave')} hint={t('mustHint')} defaultChecked={row?.must_have} />
      {row && <CheckField name="active" label={t('inUse')} hint={t('inUseHint')} defaultChecked={row.active} />}
    </FormDialog>
  );
}
