'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PencilIcon, PlusIcon, RefreshCwIcon, TargetIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmptyState } from '@/components/patterns/EmptyState';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatNumber } from '@/lib/i18n/format';
import { useCan } from '@/hooks/useCan';
import { computeIndicatorAction, saveValueAction } from '../actions';
import type { IndicatorView } from '../queries';
import { IndicatorForm } from './IndicatorForm';

const TONE = { achieved: 'ok', on_track: 'ok', at_risk: 'warn', off_track: 'bad', no_data: 'neutral' } as const;
type Opt = { id: string; name: string };

/** Results framework: indicators grouped by program and level, with progress to target and status against time. */
export function IndicatorsBoard({ rows, programs, services, tools, today }: { rows: IndicatorView[]; programs: Opt[]; services: Opt[]; tools: Opt[]; today: string }) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const canManage = useCan('program.indicators.manage');
  const [entry, setEntry] = useState<IndicatorView | null>(null);
  const [pending, start] = useTransition();
  const valueChip = (i: IndicatorView, v: IndicatorView['values'][number]) =>
    [v.periodKey, fmt(i, v.value)].join(': ') + (v.female !== null ? ` (${t('sexes.female')} ${v.female} / ${t('sexes.male')} ${v.male ?? 0})` : '');
  const fmt = (i: IndicatorView, v: number | null) => (v === null ? '—' : i.unit === 'percent' ? `${v}%` : formatNumber(v, lc));
  const add = canManage && (
    <IndicatorForm programs={programs} services={services} tools={tools} trigger={<Button className="self-end"><PlusIcon aria-hidden /> {t('indicators.add')}</Button>} />
  );
  if (!rows.length) return <div className="flex flex-col gap-4">{add}<EmptyState icon={TargetIcon} title={t('indicators.emptyTitle')} body={t('indicators.emptyBody')} /></div>;
  const groups = programs.filter((p) => rows.some((r) => r.programId === p.id));
  return (
    <div className="flex flex-col gap-6">
      {add}
      {groups.map((p) => (
        <section key={p.id} className="flex flex-col gap-3" aria-labelledby={`ip-${p.id}`}>
          <h2 id={`ip-${p.id}`} className="text-lg font-semibold">{p.name}</h2>
          {(['impact', 'outcome', 'output'] as const).map((lvl) => {
            const list = rows.filter((r) => r.programId === p.id && r.level === lvl);
            if (!list.length) return null;
            return (
              <div key={lvl} className="flex flex-col gap-2">
                <h3 className="text-sm font-medium text-muted-foreground">{t(`indicators.levels.${lvl}`)}</h3>
                <ul className="flex flex-col gap-2">
                  {list.map((i) => {
                    const pct = Math.max(0, Math.min(100, i.progress ?? 0));
                    return (
                      <li key={i.id} className="grid gap-3 rounded-xl bg-card p-4 shadow-sm lg:grid-cols-[1fr_260px]">
                        <div className="flex min-w-0 flex-col gap-1">
                          <p className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs">{i.code}</span>
                            <span className="font-medium">{i.name}</span>
                            <StatusChip status={i.status} label={t(`indicators.status.${i.status}`)} tone={TONE[i.status]} />
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {t('indicators.line', { baseline: fmt(i, i.baseline), target: fmt(i, i.target), source: t(`indicators.sources.${i.source}`), freq: t(`intervals.${i.frequency}`) })}
                          </p>
                          <div className="flex flex-wrap gap-1 pt-1">
                            {i.values.slice(-6).map((v) => (
                              <span key={v.periodKey} className="rounded bg-secondary px-2 py-0.5 text-xs" title={v.note ?? undefined}>
                                {valueChip(i, v)}
                              </span>
                            ))}
                          </div>
                        </div>
                        <div className="flex flex-col gap-2">
                          <div className="flex items-baseline justify-between text-sm">
                            <span>{t('indicators.current')}</span>
                            <span className="font-mono text-lg font-semibold">{fmt(i, i.current)}</span>
                          </div>
                          <div className="h-2 rounded-full bg-secondary" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t('indicators.progress')}>
                            <div className="h-2 rounded-full bg-primary" style={{ width: `${pct}%` }} />
                          </div>
                          <p className="text-xs text-muted-foreground">{i.progress === null ? t('indicators.noValues') : t('indicators.pctOfTarget', { pct: i.progress })}</p>
                          {canManage && (
                            <div className="flex flex-wrap gap-1">
                              {i.source !== 'manual' && (
                                <Button size="sm" variant="outline" disabled={pending} onClick={() => start(async () => {
                                  const r = await computeIndicatorAction({ indicatorId: i.id, periods: 4 });
                                  if (!r.ok) return void toast.error(t(`errors.${r.error}`));
                                  toast.success(t('indicators.refreshed', { n: r.data.periods }));
                                  router.refresh();
                                })}>
                                  <RefreshCwIcon aria-hidden /> {t('indicators.refresh')}
                                </Button>
                              )}
                              <Button size="sm" variant="outline" onClick={() => setEntry(i)}>{t('indicators.enterValue')}</Button>
                              <IndicatorForm ind={i} programs={programs} services={services} tools={tools} trigger={<Button size="sm" variant="ghost" aria-label={t('indicators.edit')}><PencilIcon aria-hidden /></Button>} />
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>
      ))}
      <Dialog open={!!entry} onOpenChange={(o) => !o && setEntry(null)}>
        <DialogContent closeLabel={t('close')}>
          <DialogHeader>
            <DialogTitle>{t('indicators.enterValue')}</DialogTitle>
            <DialogDescription>{entry ? `${entry.code} · ${entry.name}` : ''}</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-3"
            action={(fd) => {
              if (!entry) return;
              start(async () => {
              const r = await saveValueAction({ indicatorId: entry.id, periodDate: fd.get('periodDate'), value: fd.get('value'), valueFemale: fd.get('female') || undefined, valueMale: fd.get('male') || undefined, note: fd.get('note') });
              if (!r.ok) return void toast.error(t(`errors.${Object.values(r.fieldErrors ?? {})[0] ?? r.error}`));
              toast.success(t('indicators.valueSaved', { period: r.data.period }));
              setEntry(null);
              router.refresh();
              });
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="iv-date">{t('indicators.periodOf')}</Label>
              <Input id="iv-date" name="periodDate" type="date" defaultValue={today} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="iv-value">{t('indicators.value')}</Label>
              <Input id="iv-value" name="value" inputMode="decimal" required />
            </div>
            {entry?.disaggregateBySex && (
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1.5"><Label htmlFor="iv-f">{t('sexes.female')}</Label><Input id="iv-f" name="female" inputMode="numeric" /></div>
                <div className="flex flex-col gap-1.5"><Label htmlFor="iv-m">{t('sexes.male')}</Label><Input id="iv-m" name="male" inputMode="numeric" /></div>
              </div>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="iv-note">{t('indicators.valueNote')}</Label>
              <Input id="iv-note" name="note" maxLength={500} />
            </div>
            <DialogFooter><Button type="submit" disabled={pending}>{t('indicators.saveValue')}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
