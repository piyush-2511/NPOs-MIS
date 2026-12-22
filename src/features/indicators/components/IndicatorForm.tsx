'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { saveIndicatorAction } from '../actions';
import type { IndicatorView } from '../queries';
import { FREQS, LEVELS, SOURCES, UNITS } from '../schema';

const selectCls = 'min-h-11 w-full rounded-lg border border-input bg-card px-3';
type Opt = { id: string; name: string };

/** An indicator of the results framework: level, unit, baseline → target, frequency and where values come from. */
export function IndicatorForm({ ind, programs, services, tools, trigger }: { ind?: IndicatorView; programs: Opt[]; services: Opt[]; tools: Opt[]; trigger: React.ReactNode }) {
  const t = useTranslations('program');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<(typeof SOURCES)[number]>(ind?.source ?? 'manual');
  const [sex, setSex] = useState(ind?.disaggregateBySex ?? false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{ind ? t('indicators.editTitle') : t('indicators.newTitle')}</DialogTitle>
          <DialogDescription>{t('indicators.formIntro')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              const res = await saveIndicatorAction({
                indicatorId: ind?.id, programId: fd.get('programId'), code: fd.get('code'), name: fd.get('name'), level: fd.get('level'), unit: fd.get('unit'),
                direction: fd.get('direction'), baseline: fd.get('baseline') || 0, target: fd.get('target'), targetDate: fd.get('targetDate'), frequency: fd.get('frequency'),
                source, serviceId: fd.get('serviceId') ?? '', toolId: fd.get('toolId') ?? '', disaggregateBySex: sex, meansOfVerification: fd.get('mov'),
              });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('indicators.saved'));
              setOpen(false);
              router.refresh();
            })
          }
        >
          {error && <p role="alert" className="text-sm text-destructive sm:col-span-2">{t(`errors.${error}`)}</p>}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="in-program">{t('beneficiaries.program')}</Label>
            <select id="in-program" name="programId" defaultValue={ind?.programId ?? programs[0]?.id} className={selectCls}>
              {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="in-code">{t('indicators.code')}</Label>
            <Input id="in-code" name="code" defaultValue={ind?.code} required className="font-mono uppercase" maxLength={20} placeholder="OP1.1" />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="in-name">{t('indicators.name')}</Label>
            <Input id="in-name" name="name" defaultValue={ind?.name} required maxLength={300} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="in-level">{t('indicators.level')}</Label>
            <select id="in-level" name="level" defaultValue={ind?.level ?? 'output'} className={selectCls}>
              {LEVELS.map((x) => <option key={x} value={x}>{t(`indicators.levels.${x}`)}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="in-source">{t('indicators.source')}</Label>
            <select id="in-source" value={source} onChange={(e) => setSource(e.target.value as (typeof SOURCES)[number])} className={selectCls}>
              {SOURCES.map((x) => <option key={x} value={x}>{t(`indicators.sources.${x}`)}</option>)}
            </select>
          </div>
          {source === 'services_availed' && (
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="in-svc">{t('indicators.service')}</Label>
              <select id="in-svc" name="serviceId" defaultValue={ind?.serviceId ?? ''} className={selectCls}>
                <option value="">{t('indicators.anyService')}</option>
                {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          )}
          {(source === 'assessment_avg' || source === 'assessment_improved_pct') && (
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="in-tool">{t('assessments.tool')}</Label>
              <select id="in-tool" name="toolId" defaultValue={ind?.toolId ?? ''} className={selectCls} required>
                <option value="">—</option>
                {tools.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="in-unit">{t('indicators.unit')}</Label>
            <select id="in-unit" name="unit" defaultValue={ind?.unit ?? 'number'} className={selectCls}>
              {UNITS.map((x) => <option key={x} value={x}>{t(`indicators.units.${x}`)}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="in-dir">{t('indicators.direction')}</Label>
            <select id="in-dir" name="direction" defaultValue={ind?.direction ?? 'increase'} className={selectCls}>
              <option value="increase">{t('indicators.increase')}</option>
              <option value="decrease">{t('indicators.decrease')}</option>
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="in-base">{t('indicators.baseline')}</Label>
            <Input id="in-base" name="baseline" inputMode="decimal" defaultValue={ind?.baseline ?? 0} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="in-target">{t('indicators.target')}</Label>
            <Input id="in-target" name="target" inputMode="decimal" defaultValue={ind?.target ?? ''} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="in-tdate">{t('indicators.targetDate')}</Label>
            <Input id="in-tdate" name="targetDate" type="date" defaultValue={ind?.targetDate ?? ''} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="in-freq">{t('indicators.frequency')}</Label>
            <select id="in-freq" name="frequency" defaultValue={ind?.frequency ?? 'quarterly'} className={selectCls}>
              {FREQS.map((x) => <option key={x} value={x}>{t(`intervals.${x}`)}</option>)}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="in-mov">{t('indicators.mov')}</Label>
            <Input id="in-mov" name="mov" defaultValue={ind?.meansOfVerification ?? ''} maxLength={500} placeholder={t('indicators.movHint')} />
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm sm:col-span-2">
            <Checkbox checked={sex} onCheckedChange={(v) => setSex(v === true)} /> {t('indicators.bySex')}
          </label>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit" disabled={pending}>{t('indicators.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
