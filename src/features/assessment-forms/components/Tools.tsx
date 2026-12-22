'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { CopyIcon, PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { CheckField, FormDialog, FormGrid, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { activeOptions } from '@/lib/forms/options';
import { newVersionAction, saveQuestionAction, saveTemplateAction } from '../actions';
import type { Question, QuestionKind, Template } from '../queries';

const KINDS: QuestionKind[] = ['text', 'number', 'date', 'yes_no', 'rating', 'choice'];

/** The assessment forms ("tools") of the NGO. Each has versions: a used form is changed by making a new version. */
export function ToolList({ templates }: { templates: Template[] }) {
  const t = useTranslations('work.assess');
  const tc = useTranslations('admin');
  const [adding, setAdding] = useState(false);
  return (
    <Card>
      <CardBar>{t('tools')}<Button size="sm" variant="quiet" onClick={() => setAdding(true)}><PlusIcon aria-hidden /> {t('addTool')}</Button></CardBar>
      <PlainTable
        caption={t('tools')} empty={t('noTools')}
        headers={[t('toolName'), t('version'), t('appliesTo'), t('questions'), tc('status')]}
        rows={templates.map((x) => ({
          key: x.id,
          cells: [
            <Link key="n" href={`/program/assessments/tools/${x.id}`}>{x.name}</Link>, x.version, t(`for.${x.applies_to}`), x.questions[0]?.count ?? 0,
            <Badge key="s" tone={x.active ? 'ok' : 'neutral'}>{x.active ? tc('active') : tc('inactive')}</Badge>,
          ],
        }))}
      />
      {adding && <TemplateDialog onClose={() => setAdding(false)} />}
    </Card>
  );
}

export function TemplateDialog({ template, onClose }: { template?: Template; onClose: () => void }) {
  const t = useTranslations('work.assess');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={template ? template.name : t('addTool')} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveTemplateAction({
        id: template?.id, name: String(v.name), applies_to: (template?.applies_to ?? v.applies_to) as 'beneficiary' | 'batch' | 'volunteer', description: String(v.description ?? ''), active: v.active === 'on',
      }), (id) => { toast.success(tc('saved', { name: String(v.name) })); onClose(); if (!template) router.push(`/program/assessments/tools/${id}`); })}
    >
      <FormGrid narrow>
        <TextField name="name" label={t('toolName')} required maxLength={120} defaultValue={template?.name} error={fields.name} />
        <SelectField name="applies_to" label={t('appliesTo')} required disabled={!!template} options={(['beneficiary', 'batch', 'volunteer'] as const).map((k) => ({ value: k, label: t(`for.${k}`) }))} defaultValue={template?.applies_to ?? 'beneficiary'} />
        <TextAreaField name="description" label={t('description')} rows={2} maxLength={1000} defaultValue={template?.description ?? ''} error={fields.description} wide />
        <CheckField name="active" label={tc('active')} defaultChecked={template?.active ?? true} />
      </FormGrid>
    </FormDialog>
  );
}

/** One form's questions, in the order they are asked. */
export function ToolEditor({ template, questions, lists, used }: { template: Template; questions: Question[]; lists: { id: string; name: string; active: boolean }[]; used: boolean }) {
  const t = useTranslations('work.assess');
  const tc = useTranslations('admin');
  const router = useRouter();
  const [editing, setEditing] = useState<Question | 'new' | null>(null);
  const [renaming, setRenaming] = useState(false);
  const { pending, run } = useQuickSave();
  return (
    <>
      <Card>
        <CardBar>
          {t('versionOf', { name: template.name, version: template.version })}
          <span className="flex gap-2">
            <Button size="sm" variant="quiet" onClick={() => setRenaming(true)}><PencilIcon aria-hidden /> {t('details')}</Button>
            <Button size="sm" variant="quiet" disabled={pending} onClick={() => window.confirm(t('newVersionAsk')) && run(() => newVersionAction({ id: template.id }), (id) => { toast.success(t('newVersionMade')); router.push(`/program/assessments/tools/${id}`); })}>
              <CopyIcon aria-hidden /> {t('newVersion')}
            </Button>
          </span>
        </CardBar>
        <p className="text-sm text-muted-foreground">{used ? t('usedNote') : t('unusedNote')}</p>
      </Card>
      <Card>
        <CardBar>{t('questions')}<Button size="sm" variant="quiet" onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('addQuestion')}</Button></CardBar>
        <PlainTable
          caption={t('questions')} empty={t('noQuestions')}
          headers={[t('order'), t('question'), t('kind'), t('required'), tc('status'), tc('actions')]}
          rows={questions.map((q) => ({
            key: q.id,
            cells: [
              q.sort, q.label, t(`kinds.${q.kind}`), q.required ? t('yes') : t('no'),
              <Badge key="s" tone={q.active ? 'ok' : 'neutral'}>{q.active ? tc('active') : tc('inactive')}</Badge>,
              <Button key="e" size="sm" variant="ghost" onClick={() => setEditing(q)} aria-label={tc('editNamed', { name: q.label })}><PencilIcon aria-hidden /></Button>,
            ],
          }))}
        />
      </Card>
      {renaming && <TemplateDialog template={template} onClose={() => setRenaming(false)} />}
      {editing && <QuestionDialog templateId={template.id} question={editing === 'new' ? undefined : editing} lists={lists} nextSort={(questions.at(-1)?.sort ?? 0) + 10} onClose={() => setEditing(null)} />}
    </>
  );
}

function QuestionDialog({ templateId, question, lists, nextSort, onClose }: {
  templateId: string; question?: Question; lists: { id: string; name: string; active: boolean }[]; nextSort: number; onClose: () => void;
}) {
  const t = useTranslations('work.assess');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [kind, setKind] = useState<QuestionKind>(question?.kind ?? 'text');
  return (
    <FormDialog
      title={question ? t('editQuestion') : t('addQuestion')} intro={question ? t('kindFixed') : undefined} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => saveQuestionAction({
        id: question?.id, template_id: templateId, label: String(v.label), label_hi: String(v.label_hi ?? ''), kind: question?.kind ?? kind,
        list_id: (question?.list_id ?? String(v.list_id ?? '')) || null, required: v.required === 'on', sort: Number(v.sort), active: v.active === 'on',
      }), () => { toast.success(tc('savedShort')); onClose(); })}
    >
      <FormGrid narrow>
        <TextAreaField name="label" label={t('question')} required rows={2} maxLength={300} defaultValue={question?.label} error={fields.label} wide />
        <TextAreaField name="label_hi" label={t('questionHi')} rows={2} maxLength={300} defaultValue={question?.label_hi ?? ''} error={fields.label_hi} wide />
        <SelectField name="kind" label={t('kind')} required disabled={!!question} options={KINDS.map((k) => ({ value: k, label: t(`kinds.${k}`) }))} value={kind} onChange={(e) => setKind(e.target.value as QuestionKind)} />
        {kind === 'choice' && (
          <SelectField name="list_id" label={t('list')} required disabled={!!question} hint={t('listHint')} options={activeOptions(lists, (x) => x.name, question?.list_id ?? undefined)} empty={tc('choose')}
            defaultValue={question?.list_id ?? ''} error={fields.list_id} />
        )}
        <TextField name="sort" label={t('order')} inputMode="numeric" required defaultValue={String(question?.sort ?? nextSort)} error={fields.sort} />
        <CheckField name="required" label={t('required')} defaultChecked={question?.required ?? false} />
        <CheckField name="active" label={tc('active')} defaultChecked={question?.active ?? true} />
      </FormGrid>
    </FormDialog>
  );
}
