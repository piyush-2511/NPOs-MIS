'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { FlexSectionFields } from '@/components/patterns/FlexFields';
import { Form, FormDialog, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import type { ActionResult } from '@/lib/actions/result';
import { readFlex, showFlex, type FlexSection, type RawValue } from '@/lib/forms/flex-values';

export type FlexEntry = { id: string; section_id: string; is_list: boolean; data: Record<string, unknown>; created_at: string };
type Save = (entryId: string | undefined, values: Record<string, RawValue>) => Promise<ActionResult<unknown>>;

/** A tab of a file that is filled in once, such as Demographics. */
export function FlexSingleTab({ section, entry, canEdit, onSave }: { section: FlexSection; entry?: FlexEntry; canEdit: boolean; onSave: Save }) {
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [busy, setBusy] = useState(false);
  return (
    <Card>
      <CardBar>{section.name}</CardBar>
      <Form error={error} onSubmit={(_, fd) => save(() => onSave(undefined, readFlex(section.fields, fd)), () => toast.success(tc('saved', { name: section.name })))}>
        <fieldset disabled={!canEdit} className="contents">
          <FlexSectionFields fields={section.fields} values={entry?.data ?? {}} errors={fields} onBusy={setBusy} />
        </fieldset>
        {canEdit && <div className="flex justify-end"><Button type="submit" disabled={pending || busy}>{pending ? tc('saving') : tc('save')}</Button></div>}
      </Form>
    </Card>
  );
}

/** A tab with many rows, such as Family Members. The table shows the fields marked "show in list", or the first six. */
export function FlexListTab({ section, entries, canEdit, onSave, onDelete }: {
  section: FlexSection; entries: FlexEntry[]; canEdit: boolean; onSave: Save; onDelete: (entryId: string) => Promise<ActionResult<unknown>>;
}) {
  const t = useTranslations('work.ben');
  const tw = useTranslations('work');
  const tc = useTranslations('admin');
  const [editing, setEditing] = useState<FlexEntry | 'new' | null>(null);
  const { pending: removing, run } = useQuickSave();
  const marked = section.fields.filter((f) => f.showInList);
  const columns = (marked.length ? marked : section.fields).slice(0, 6);
  return (
    <Card>
      <CardBar>
        {section.name}
        {canEdit && <Button size="sm" variant="quiet" onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('addRow')}</Button>}
      </CardBar>
      <PlainTable
        caption={section.name} empty={t('noRows')}
        headers={[...columns.map((f) => f.label), ...(canEdit ? [tc('actions')] : [])]}
        rows={entries.map((e) => ({
          key: e.id,
          cells: [
            ...columns.map((f) => (f.type === 'file' && e.data[f.key]
              ? <a key={f.id} href={`/api/files/${String(e.data[f.key])}`} target="_blank" rel="noreferrer">{tw('form.savedFile')}</a>
              : showFlex(f, e.data[f.key], tw('yes'), tw('no')))),
            ...(canEdit ? [
              <div key="a" className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => setEditing(e)} aria-label={t('editRow')}><PencilIcon aria-hidden /></Button>
                <Button variant="ghost" size="sm" disabled={removing} aria-label={t('deleteRow')}
                  onClick={() => window.confirm(t('deleteRowAsk')) && run(() => onDelete(e.id), () => toast.success(t('rowDeleted')))}>
                  <Trash2Icon aria-hidden />
                </Button>
              </div>,
            ] : []),
          ],
        }))}
      />
      {editing && <RowDialog section={section} entry={editing === 'new' ? undefined : editing} onSave={onSave} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function RowDialog({ section, entry, onSave, onClose }: { section: FlexSection; entry?: FlexEntry; onSave: Save; onClose: () => void }) {
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={section.name} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(_, fd) => save(() => onSave(entry?.id, readFlex(section.fields, fd)), () => {
        toast.success(tc('saved', { name: section.name }));
        onClose();
      })}
    >
      <FlexSectionFields fields={section.fields} values={entry?.data ?? {}} errors={fields} />
    </FormDialog>
  );
}
