'use client';

import { useTranslations } from 'next-intl';
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import { CheckField, useQuickSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { setSetupStatusAction, sortSetupAction } from '../actions';
import { moved } from '../rules';
import type { SetupTable } from '../schema';

/** Move up, move down, and hide or show: the same for types, tabs, fields and list values. */
export function RowButtons({ table, ids, index, name, active, canHide = true }: { table: SetupTable; ids: string[]; index: number; name: string; active: boolean; canHide?: boolean }) {
  const t = useTranslations('admin');
  const { pending, run } = useQuickSave();
  const move = (step: -1 | 1) => run(() => sortSetupAction({ table, ids: moved(ids, index, step) }));
  return (
    <>
      <Button type="button" variant="ghost" size="sm" className="px-2" disabled={pending || index === 0} onClick={() => move(-1)} aria-label={t('params.up', { name })}><ArrowUpIcon aria-hidden /></Button>
      <Button type="button" variant="ghost" size="sm" className="px-2" disabled={pending || index === ids.length - 1} onClick={() => move(1)} aria-label={t('params.down', { name })}><ArrowDownIcon aria-hidden /></Button>
      {canHide && (
        <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => run(() => setSetupStatusAction({ table, id: ids[index], active: !active }))} aria-label={t(active ? 'params.hideNamed' : 'params.showNamed', { name })}>
          {active ? t('params.hide') : t('params.show')}
        </Button>
      )}
    </>
  );
}

export function HiddenBadge({ active }: { active: boolean }) {
  const t = useTranslations('admin.params');
  return active ? null : <Badge tone="warn">{t('hidden')}</Badge>;
}

/** Nothing ticked means every type, also the ones added later. */
export function TypePicker({ types, value, onChange }: { types: { id: string; name: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  const t = useTranslations('admin.params');
  if (types.length < 2) return null;
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold">{t('shownFor')}</legend>
      <p className="text-xs text-muted-foreground">{t('shownForHint')}</p>
      <div className="grid sm:grid-cols-2">
        {types.map((x) => <CheckField key={x.id} label={x.name} checked={value.includes(x.id)} onCheckedChange={(c) => onChange(c === true ? [...value, x.id] : value.filter((v) => v !== x.id))} />)}
      </div>
    </fieldset>
  );
}
