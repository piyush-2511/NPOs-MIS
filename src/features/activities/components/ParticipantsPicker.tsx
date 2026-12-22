'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { SearchIcon, UserMinusIcon, UserPlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatNumber } from '@/lib/i18n/format';
import { useCan } from '@/hooks/useCan';
import { searchPeopleAction } from '@/features/services/actions';
import { saveParticipantsAction } from '../actions';
import type { ActivityDetail } from '../queries';

/** Registered participants of an activity: search by name, code or phone, or add everyone in the program. */
export function ParticipantsPicker({ activity }: { activity: ActivityDetail }) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const canManage = useCan('program.activity.manage');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ id: string; code: string; name: string; place: string | null }[]>([]);
  const [pending, start] = useTransition();
  const inList = new Set(activity.participants.map((p) => p.beneficiaryId));
  useEffect(() => {
    if (q.trim().length < 2) return;
    const id = setTimeout(async () => {
      const res = await searchPeopleAction({ q });
      setFound(res.ok ? res.data : []);
    }, 300);
    return () => clearTimeout(id);
  }, [q]);
  const save = (add: string[], remove: string[]) =>
    start(async () => {
      const res = await saveParticipantsAction({ activityId: activity.id, add, remove });
      if (!res.ok) return void toast.error(t(`errors.${res.error}`));
      toast.success(t('participants.saved', { added: res.data.added, removed: res.data.removed }));
      router.refresh();
    });
  const bySex = activity.participants.reduce<Record<string, number>>((m, p) => ((m[p.sex] = (m[p.sex] ?? 0) + 1), m), {});
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-card p-5 shadow-sm" aria-labelledby="pp-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="pp-title" className="text-[17px] font-semibold">
          {t('participants.title', { n: activity.participants.length })}
        </h2>
        <p className="text-sm text-muted-foreground">
          {(['female', 'male', 'other'] as const).map((s) => `${t(`sexes.${s}`)} ${formatNumber(bySex[s] ?? 0, lc)}`).join(' · ')}
        </p>
      </div>
      {canManage && (
        <>
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-60 flex-1">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                aria-label={t('participants.search')}
                placeholder={t('participants.search')}
                className="pl-9"
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  if (e.target.value.trim().length < 2) setFound([]);
                }}
              />
            </div>
            <Button
              variant="outline"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await searchPeopleAction({ q: '', programId: activity.programId });
                  if (!res.ok) return;
                  const ids = res.data.map((p) => p.id).filter((id) => !inList.has(id));
                  if (ids.length) save(ids, []);
                })
              }
            >
              <UserPlusIcon aria-hidden /> {t('participants.addProgram')}
            </Button>
          </div>
          {found.length > 0 && (
            <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
              {found.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="flex-1">
                    {p.name} <span className="font-mono text-xs text-muted-foreground">{p.code}</span>
                  </span>
                  <Button size="sm" variant={inList.has(p.id) ? 'ghost' : 'outline'} disabled={pending || inList.has(p.id)} onClick={() => save([p.id], [])}>
                    {inList.has(p.id) ? t('participants.added') : t('participants.add')}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <ul className="flex max-h-96 flex-col divide-y divide-border overflow-y-auto">
        {activity.participants.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2 text-sm">
            <span className="flex-1">{p.name}</span>
            <span className="font-mono text-xs text-muted-foreground">{p.code}</span>
            {canManage && (
              <Button size="icon" variant="ghost" aria-label={t('participants.remove', { name: p.name })} disabled={pending} onClick={() => save([], [p.beneficiaryId])}>
                <UserMinusIcon aria-hidden />
              </Button>
            )}
          </li>
        ))}
        {activity.participants.length === 0 && <li className="py-2 text-sm text-muted-foreground">{t('participants.none')}</li>}
      </ul>
    </section>
  );
}
