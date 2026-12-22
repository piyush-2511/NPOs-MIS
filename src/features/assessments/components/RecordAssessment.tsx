'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { scoreAnswers, type Answers } from '@/lib/program/assessment-score';
import { searchPeopleAction } from '@/features/services/actions';
import { recordAssessmentAction } from '../actions';
import type { Tool } from '../queries';
import { STAGES } from '../schema';

const selectCls = 'min-h-11 w-full rounded-lg border border-input bg-card px-3';

/** Record an assessment on a phone: pick the person and tool, answer, see the score before saving. */
export function RecordAssessment({ tools, person, today, trigger }: { tools: Tool[]; person?: { id: string; name: string }; today: string; trigger: React.ReactNode }) {
  const t = useTranslations('program');
  const hi = useLocale() === 'hi';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState(person ?? null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ id: string; name: string; code: string }[]>([]);
  const [toolId, setToolId] = useState(tools[0]?.id ?? '');
  const [stage, setStage] = useState<(typeof STAGES)[number]>('baseline');
  const [answers, setAnswers] = useState<Answers>({});
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const tool = tools.find((x) => x.id === toolId);
  const live = tool ? scoreAnswers(tool.questions, answers) : null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('assessments.record')}</DialogTitle>
          <DialogDescription>{t('assessments.recordIntro')}</DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              if (!who) return void setError('pickPerson');
              const res = await recordAssessmentAction({ toolId, beneficiaryId: who.id, stage, assessedOn: fd.get('assessedOn'), answers, notes: fd.get('notes') });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('assessments.saved', { pct: res.data.pct }));
              setOpen(false);
              setAnswers({});
              router.refresh();
            })
          }
        >
          {error && <p role="alert" className="text-sm text-destructive">{t(`errors.${error}`)}</p>}
          {who ? (
            <p className="flex items-center gap-2 text-sm">
              <span className="font-semibold">{who.name}</span>
              {!person && <Button type="button" variant="link" className="h-auto p-0" onClick={() => setWho(null)}>{t('assessments.change')}</Button>}
            </p>
          ) : (
            <div className="flex flex-col gap-1">
              <Input aria-label={t('assessments.findPerson')} placeholder={t('assessments.findPerson')} value={q} onChange={async (e) => {
                setQ(e.target.value);
                if (e.target.value.trim().length >= 2) {
                  const r = await searchPeopleAction({ q: e.target.value });
                  setFound(r.ok ? r.data.slice(0, 8) : []);
                } else setFound([]);
              }} />
              {found.map((p) => (
                <button key={p.id} type="button" className="min-h-11 rounded-lg border border-border px-3 text-left text-sm" onClick={() => (setWho({ id: p.id, name: p.name }), setFound([]), setQ(''))}>
                  {p.name} <span className="font-mono text-xs text-muted-foreground">{p.code}</span>
                </button>
              ))}
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="ra-tool">{t('assessments.tool')}</Label>
              <select id="ra-tool" className={selectCls} value={toolId} onChange={(e) => (setToolId(e.target.value), setAnswers({}))}>
                {tools.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ra-stage">{t('assessments.stage')}</Label>
              <select id="ra-stage" className={selectCls} value={stage} onChange={(e) => setStage(e.target.value as (typeof STAGES)[number])}>
                {STAGES.map((s) => <option key={s} value={s}>{t(`stages.${s}`)}</option>)}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ra-date">{t('assessments.date')}</Label>
              <Input id="ra-date" name="assessedOn" type="date" max={today} defaultValue={today} required />
            </div>
          </div>
          {tool?.questions.map((qq) => {
            const label = (hi && qq.label_hi) || qq.label_en;
            const v = answers[qq.key];
            const set = (x: Answers[string]) => setAnswers((a) => ({ ...a, [qq.key]: x }));
            return (
              <fieldset key={qq.key} className="flex flex-col gap-2 rounded-lg bg-secondary p-3">
                <legend className="text-sm font-medium">{label}{qq.required ? ' *' : ''}</legend>
                {qq.type === 'scale' && (
                  <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1">
                    {Array.from({ length: (qq.max ?? 5) - (qq.min ?? 0) + 1 }, (_, n) => (qq.min ?? 0) + n).map((n) => (
                      <button key={n} type="button" role="radio" aria-checked={v === n} onClick={() => set(n)}
                        className={cn('min-h-11 min-w-11 rounded-lg border text-sm', v === n ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}>{n}</button>
                    ))}
                  </div>
                )}
                {qq.type === 'number' && <Input aria-label={label} inputMode="decimal" value={(v as number | undefined) ?? ''} onChange={(e) => set(e.target.value === '' ? null : Number(e.target.value))} />}
                {qq.type === 'yes_no' && (
                  <div role="radiogroup" aria-label={label} className="flex gap-2">
                    {(['yes', 'no'] as const).map((x) => (
                      <button key={x} type="button" role="radio" aria-checked={v === x} onClick={() => set(x)}
                        className={cn('min-h-11 rounded-lg border px-4 text-sm', v === x ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}>{t(x)}</button>
                    ))}
                  </div>
                )}
                {qq.type === 'select' && (
                  <select aria-label={label} className={selectCls} value={(v as string | undefined) ?? ''} onChange={(e) => set(e.target.value || null)}>
                    <option value="">—</option>
                    {(qq.options ?? []).map((o) => <option key={o.key} value={o.key}>{(hi && o.label_hi) || o.label_en}</option>)}
                  </select>
                )}
              </fieldset>
            );
          })}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ra-notes">{t('assessments.notes')}</Label>
            <Textarea id="ra-notes" name="notes" maxLength={2000} />
          </div>
          {live && <p className="text-sm" aria-live="polite">{t('assessments.liveScore', { score: live.score, max: live.max, pct: live.pct })}</p>}
          <DialogFooter>
            <Button type="submit" disabled={pending || !who || !tool}>{t('assessments.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
