'use client';

import { useEffect, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { selectClass } from '@/components/patterns/Form';
import { localName } from '@/lib/i18n/label';
import { placeChildrenAction } from '../actions';

type Option = { id: string; name: string; name_hi: string | null; level: string };
const LEVELS = ['state', 'district', 'block', 'panchayat', 'village'] as const;

/**
 * Where something happened, chosen level by level: a state, then a district in it, and so on. Any level may be the
 * answer, so a camp in a block need not name a village. Sends the last chosen place as `name`.
 */
export function PlacePicker({ name, label, states, chain = [] }: { name: string; label: string; states: Option[]; chain?: Option[] }) {
  const t = useTranslations('work.places');
  const tc = useTranslations('admin');
  const locale = useLocale();
  const [picked, setPicked] = useState<Option[]>(chain);
  // The choices under each picked place, loaded when it is picked.
  const [under, setUnder] = useState<Record<string, Option[]>>({});
  const [pending, start] = useTransition();

  // A saved place: load the choices under each of its levels, so any level can be changed.
  useEffect(() => {
    if (!chain.length) return;
    start(async () => {
      const lists = await Promise.all(chain.slice(0, LEVELS.length - 1).map((p) => placeChildrenAction({ parent_id: p.id })));
      setUnder(Object.fromEntries(chain.map((p, i) => [p.id, lists[i]?.ok ? lists[i].data : []])));
    });
    // Only for the place the page opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function pick(level: number, id: string) {
    const options = level === 0 ? states : under[picked[level - 1]!.id] ?? [];
    const place = options.find((o) => o.id === id);
    const next = picked.slice(0, level);
    if (place) next.push(place);
    setPicked(next);
    if (place && level < LEVELS.length - 1 && !under[place.id]) {
      start(async () => {
        const res = await placeChildrenAction({ parent_id: place.id });
        if (res.ok) setUnder((u) => ({ ...u, [place.id]: res.data }));
      });
    }
  }
  // Show the levels picked so far, and the next one when it has places to choose from.
  const rows = picked.length + 1;
  return (
    <fieldset className="col-span-full flex flex-col gap-1.5">
      <legend className="text-sm font-medium">{label}</legend>
      <input type="hidden" name={name} value={picked.at(-1)?.id ?? ''} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {LEVELS.slice(0, Math.min(rows, LEVELS.length)).map((lv, i) => {
          const options = i === 0 ? states : under[picked[i - 1]!.id];
          if (i > 0 && !options?.length && !picked[i]) return null;
          return (
            <label key={lv} className="flex flex-col gap-1 text-sm">
              <span className="text-muted-foreground">{t(`level.${lv}`)}</span>
              <select className={selectClass} value={picked[i]?.id ?? ''} disabled={pending && !options} onChange={(e) => pick(i, e.target.value)}>
                <option value="">{tc('choose')}</option>
                {(options ?? (picked[i] ? [picked[i]!] : [])).map((o) => <option key={o.id} value={o.id}>{localName(locale, o.name, o.name_hi)}</option>)}
              </select>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
