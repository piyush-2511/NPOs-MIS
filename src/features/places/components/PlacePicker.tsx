'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { SearchIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PLACE_LEVELS, type PlaceLevelKey } from '@/lib/places/normalize';
import { useCan } from '@/hooks/useCan';
import { placeChildrenAction, searchPlacesAction } from '../actions';
import { SuggestPlace } from './SuggestPlace';

type Option = { id: string; name: string; nameHi: string | null; level: string; path: string };
export type PickedPlace = { id: string; path: string; level: string };

const selectCls = 'min-h-11 w-full rounded-lg border border-input bg-card px-3';

/**
 * Place from the directory: State → District → Block → Gram Panchayat → Village as cascading selects (phone-friendly
 * native selects), or a search box that matches spelling variants. `minLevel` sets how deep the user must go
 * (villages for beneficiaries; a district is enough for some activities). Missing names can be suggested.
 */
export function PlacePicker({
  id,
  label,
  value,
  initialChain = [],
  minLevel = 'village',
  onChange,
  required,
}: {
  id: string;
  label: string;
  value: PickedPlace | null;
  initialChain?: { id: string; name: string; nameHi?: string | null; level: string; path: string }[];
  minLevel?: PlaceLevelKey;
  onChange: (p: PickedPlace | null) => void;
  required?: boolean;
}) {
  const t = useTranslations('places');
  const hi = useLocale() === 'hi';
  const canSuggest = useCan('places.suggest');
  const [chain, setChain] = useState<(string | null)[]>(PLACE_LEVELS.map((lvl) => initialChain.find((c) => c.level === lvl)?.id ?? null));
  const [options, setOptions] = useState<Record<string, Option[]>>({});
  const [q, setQ] = useState('');
  const [results, setResults] = useState<(Option & { score: number })[]>([]);
  const loaded = useRef(new Set<string>());
  const label_ = (o: Option) => (hi && o.nameHi) || o.name;

  const load = async (parentId: string | null) => {
    const key = parentId ?? 'root';
    if (loaded.current.has(key)) return;
    loaded.current.add(key);
    const res = await placeChildrenAction({ parentId });
    if (res.ok) setOptions((o) => ({ ...o, [key]: res.data }));
  };

  // Load the directory once for the starting chain (async fetch, then state); later levels load as the user picks.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(null);
    chain.forEach((cid) => cid && void load(cid));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) return;
    const id = setTimeout(async () => {
      const res = await searchPlacesAction({ q, level: minLevel });
      setResults(res.ok ? res.data : []);
    }, 300);
    return () => clearTimeout(id);
  }, [q, minLevel]);

  const pick = (levelIdx: number, placeId: string | null) => {
    const next = chain.map((c, i) => (i < levelIdx ? c : i === levelIdx ? placeId : null));
    setChain(next);
    if (placeId) void load(placeId);
    const opt = placeId ? options[levelIdx === 0 ? 'root' : (next[levelIdx - 1] ?? 'root')]?.find((o) => o.id === placeId) : undefined;
    if (opt && PLACE_LEVELS.indexOf(opt.level as PlaceLevelKey) >= PLACE_LEVELS.indexOf(minLevel)) onChange({ id: opt.id, path: opt.path, level: opt.level });
    else onChange(null);
  };

  const minIdx = PLACE_LEVELS.indexOf(minLevel);
  return (
    <fieldset className="flex flex-col gap-3" aria-describedby={`${id}-help`}>
      <legend className="text-sm font-medium">
        {label}
        {required ? ' *' : ''}
      </legend>
      {value ? (
        <div className="flex items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-sm">
          <span className="flex-1">{value.path}</span>
          <Button type="button" variant="ghost" size="icon" aria-label={t('picker.change')} onClick={() => onChange(null)}>
            <XIcon aria-hidden />
          </Button>
        </div>
      ) : (
        <>
          <div className="relative">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id={`${id}-search`}
              aria-label={t('picker.search', { level: t(`levels.${minLevel}`) })}
              placeholder={t('picker.search', { level: t(`levels.${minLevel}`) })}
              className="pl-9"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                if (e.target.value.trim().length < 2) setResults([]);
              }}
            />
          </div>
          {q.trim().length >= 2 && results.length > 0 && (
            <ul className="flex flex-col gap-1" aria-label={t('picker.results')}>
              {results.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full flex-col rounded-lg border border-border bg-card px-3 py-2 text-left text-sm hover:bg-secondary"
                    onClick={() => {
                      onChange({ id: r.id, path: r.path, level: r.level });
                      setQ('');
                      setResults([]);
                    }}
                  >
                    <span className="font-medium">{label_(r)}</span>
                    <span className="text-xs text-muted-foreground">{r.path}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p id={`${id}-help`} className="text-xs text-muted-foreground">
            {t('picker.orPick')}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {PLACE_LEVELS.map((lvl, i) => {
              const parentKey = i === 0 ? 'root' : chain[i - 1];
              if (!parentKey) return null;
              const opts = options[parentKey] ?? [];
              if (i > 0 && !opts.length && i > minIdx) return null;
              return (
                <div key={lvl} className="flex flex-col gap-1">
                  <Label htmlFor={`${id}-${lvl}`} className="text-xs">
                    {t(`levels.${lvl}`)}
                  </Label>
                  <select id={`${id}-${lvl}`} className={selectCls} value={chain[i] ?? ''} onChange={(e) => pick(i, e.target.value || null)}>
                    <option value="">{opts.length ? t('picker.choose') : t('picker.none')}</option>
                    {opts.map((o) => (
                      <option key={o.id} value={o.id}>
                        {label_(o)}
                      </option>
                    ))}
                  </select>
                  {canSuggest && i > 0 && chain[i - 1] && (
                    <SuggestPlace
                      parent={{ id: chain[i - 1]!, path: options[i === 1 ? 'root' : chain[i - 2]!]?.find((o) => o.id === chain[i - 1])?.path ?? '' }}
                      level={lvl as Exclude<PlaceLevelKey, 'state'>}
                      siblings={opts.map((o) => ({ id: o.id, name: o.name, name_hi: o.nameHi }))}
                      onPick={(p) => pick(i, p.id)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </fieldset>
  );
}
