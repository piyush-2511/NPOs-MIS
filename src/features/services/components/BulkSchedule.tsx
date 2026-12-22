'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { CalendarPlusIcon, SearchIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { searchPeopleAction } from '../actions';
import type { ServiceOptions } from '../queries';
import { BULK_LIMIT } from '../schema';
import { ScheduleDialog } from './ScheduleDialog';

type Person = { id: string; code: string; name: string; place: string | null };

/** Bulk scheduling: pick a program's people (search or select all), then schedule one service for all of them. */
export function BulkSchedule({ options, today }: { options: ServiceOptions; today: string }) {
  const t = useTranslations('program');
  const [programId, setProgramId] = useState(options.programs[0]?.id ?? '');
  const [q, setQ] = useState('');
  const [people, setPeople] = useState<Person[]>([]);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (!programId) return;
    const id = setTimeout(async () => {
      const res = await searchPeopleAction({ q, programId });
      setPeople(res.ok ? res.data : []);
    }, 300);
    return () => clearTimeout(id);
  }, [q, programId]);
  const all = people.length > 0 && people.every((p) => picked.has(p.id));
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-card p-5 shadow-sm" aria-labelledby="bulk-title">
      <h2 id="bulk-title" className="text-[17px] font-semibold">
        {t('bulk.title')}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="bulk-program">{t('beneficiaries.program')}</Label>
          <select
            id="bulk-program"
            className="min-h-11 rounded-lg border border-input bg-card px-3"
            value={programId}
            onChange={(e) => {
              setProgramId(e.target.value);
              setPicked(new Set());
            }}
          >
            {options.programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="relative flex flex-col gap-1.5">
          <Label htmlFor="bulk-q">{t('bulk.search')}</Label>
          <SearchIcon className="pointer-events-none absolute bottom-3.5 left-3 size-4 text-muted-foreground" aria-hidden />
          <Input id="bulk-q" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <Checkbox checked={all} onCheckedChange={(v) => setPicked(v === true ? new Set(people.map((p) => p.id)) : new Set())} />
        {t('bulk.selectAll', { n: people.length })}
      </label>
      <ul className="flex max-h-72 flex-col divide-y divide-border overflow-y-auto rounded-lg border border-border">
        {people.map((p) => (
          <li key={p.id}>
            <label className="flex min-h-11 items-center gap-3 px-3 py-2 text-sm">
              <Checkbox
                checked={picked.has(p.id)}
                onCheckedChange={(v) =>
                  setPicked((s) => {
                    const n = new Set(s);
                    if (v === true) n.add(p.id);
                    else n.delete(p.id);
                    return n;
                  })
                }
              />
              <span className="flex-1">{p.name}</span>
              <span className="font-mono text-xs text-muted-foreground">{p.code}</span>
            </label>
          </li>
        ))}
        {people.length === 0 && <li className="p-3 text-sm text-muted-foreground">{t('bulk.none')}</li>}
      </ul>
      {picked.size > BULK_LIMIT && <p className="text-sm text-warn-fg">{t('bulk.limit', { n: BULK_LIMIT })}</p>}
      <ScheduleDialog
        beneficiaries={people.filter((p) => picked.has(p.id)).map((p) => ({ id: p.id, name: p.name, programId }))}
        options={options}
        today={today}
        trigger={
          <Button className="self-start" disabled={!picked.size || picked.size > BULK_LIMIT}>
            <CalendarPlusIcon aria-hidden /> {t('bulk.schedule', { n: picked.size })}
          </Button>
        }
      />
    </section>
  );
}
