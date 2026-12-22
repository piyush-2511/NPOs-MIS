'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toolMax, validateTool, type Question } from '@/lib/program/assessment-score';
import { saveToolAction } from '../actions';
import type { Tool } from '../queries';
import { Q_TYPES } from '../schema';

const selectCls = 'min-h-11 rounded-lg border border-input bg-card px-3';
const slug = (s: string, i: number) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'q_$1').slice(0, 30) || `q${i + 1}`;

/** Build an assessment tool: questions with type, range or options with scores, weight and required. */
export function ToolEditor({ tool, programs, trigger }: { tool?: Tool; programs: { id: string; name: string }[]; trigger: React.ReactNode }) {
  const t = useTranslations('program');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [qs, setQs] = useState<Question[]>(tool?.questions ?? [{ key: 'q1', label_en: '', type: 'scale', min: 1, max: 5, required: true }]);
  const [active, setActive] = useState(tool?.active ?? true);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const set = (i: number, patch: Partial<Question>) => setQs((x) => x.map((q, j) => (j === i ? { ...q, ...patch } : q)));
  const issues = validateTool(qs);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{tool ? t('assessments.editTool') : t('assessments.newTool')}</DialogTitle>
          <DialogDescription>{t('assessments.toolIntro')}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              const res = await saveToolAction({ toolId: tool?.id, name: fd.get('name'), description: fd.get('description'), programId: fd.get('programId'), higherIsBetter: true, active, questions: qs });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('assessments.toolSaved'));
              setOpen(false);
              router.refresh();
            })
          }
        >
          {error && <p role="alert" className="text-sm text-destructive">{t(`errors.${error}`)}</p>}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tl-name">{t('assessments.toolName')}</Label>
              <Input id="tl-name" name="name" defaultValue={tool?.name} required maxLength={160} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="tl-program">{t('beneficiaries.program')}</Label>
              <select id="tl-program" name="programId" defaultValue={tool?.programId ?? ''} className={selectCls}>
                <option value="">{t('assessments.allPrograms')}</option>
                {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="tl-desc">{t('assessments.toolDescription')}</Label>
              <Input id="tl-desc" name="description" defaultValue={tool?.description ?? ''} maxLength={1000} />
            </div>
          </div>
          <fieldset className="flex flex-col gap-3">
            <legend className="mb-1 text-sm font-semibold">{t('assessments.questions', { max: toolMax(qs) })}</legend>
            {qs.map((q, i) => (
              <div key={i} className="grid gap-2 rounded-lg bg-secondary p-3 sm:grid-cols-[1fr_140px_auto]">
                <Input aria-label={t('assessments.questionEn')} placeholder={t('assessments.questionEn')} value={q.label_en}
                  onChange={(e) => set(i, { label_en: e.target.value, key: tool ? q.key : slug(e.target.value, i) })} />
                <select aria-label={t('assessments.type')} value={q.type} onChange={(e) => set(i, { type: e.target.value as Question['type'] })} className={selectCls}>
                  {Q_TYPES.map((x) => <option key={x} value={x}>{t(`assessments.types.${x}`)}</option>)}
                </select>
                <Button type="button" variant="ghost" size="icon" aria-label={t('assessments.removeQuestion')} onClick={() => setQs((x) => x.filter((_, j) => j !== i))}>
                  <Trash2Icon aria-hidden />
                </Button>
                <Input aria-label={t('assessments.questionHi')} placeholder={t('assessments.questionHi')} value={q.label_hi ?? ''} lang="hi" onChange={(e) => set(i, { label_hi: e.target.value })} className="sm:col-span-3" />
                {(q.type === 'scale' || q.type === 'number') && (
                  <div className="flex gap-2 sm:col-span-3">
                    <Input aria-label={t('assessments.min')} placeholder={t('assessments.min')} inputMode="numeric" value={q.min ?? 0} onChange={(e) => set(i, { min: Number(e.target.value) || 0 })} />
                    <Input aria-label={t('assessments.max')} placeholder={t('assessments.max')} inputMode="numeric" value={q.max ?? 5} onChange={(e) => set(i, { max: Number(e.target.value) || 0 })} />
                  </div>
                )}
                {q.type === 'select' && (
                  <Input className="sm:col-span-3" aria-label={t('assessments.options')} placeholder={t('assessments.optionsHelp')}
                    defaultValue={(q.options ?? []).map((o) => `${o.label_en}=${o.score}`).join(', ')}
                    onBlur={(e) => set(i, { options: e.target.value.split(',').map((s) => s.trim()).filter(Boolean).map((s, n) => {
                      const [label, score] = s.split('=');
                      return { key: slug(label ?? `o${n}`, n), label_en: (label ?? '').trim(), score: Number(score) || 0 };
                    }) })} />
                )}
                <div className="flex flex-wrap items-center gap-4 sm:col-span-3">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox checked={!!q.required} onCheckedChange={(v) => set(i, { required: v === true })} /> {t('assessments.required')}
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    {t('assessments.weight')}
                    <Input aria-label={t('assessments.weight')} className="w-20" inputMode="decimal" value={q.weight ?? 1} onChange={(e) => set(i, { weight: Number(e.target.value) || 0 })} />
                  </label>
                </div>
              </div>
            ))}
            <Button type="button" variant="outline" className="self-start" onClick={() => setQs((x) => [...x, { key: `q${x.length + 1}`, label_en: '', type: 'scale', min: 1, max: 5 }])}>
              <PlusIcon aria-hidden /> {t('assessments.addQuestion')}
            </Button>
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={active} onCheckedChange={(v) => setActive(v === true)} /> {t('assessments.inUse')}
          </label>
          {issues.length > 0 && <p className="text-sm text-warn-fg">{t('assessments.toolIssues')}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending || issues.length > 0}>{t('assessments.saveTool')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
