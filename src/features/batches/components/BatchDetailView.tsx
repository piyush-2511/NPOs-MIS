'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CheckCheckIcon, UserMinusIcon, UserPlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { KpiCards } from '@/components/patterns/KpiCards';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate } from '@/lib/i18n/format';
import { useCan } from '@/hooks/useCan';
import { searchPeopleAction } from '@/features/services/actions';
import { completeBatchAction, saveMembersAction } from '../actions';
import type { BatchDetail } from '../queries';

/** Batch page: members with attendance across batch sessions, add people, and close the batch. */
export function BatchDetailView({ b }: { b: BatchDetail }) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const canManage = useCan('program.batches.manage');
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ id: string; code: string; name: string }[]>([]);
  const [pending, start] = useTransition();
  const inBatch = new Set(b.members.map((m) => m.beneficiaryId));
  useEffect(() => {
    if (q.trim().length < 2) return;
    const id = setTimeout(async () => {
      const res = await searchPeopleAction({ q, programId: b.programId });
      setFound(res.ok ? res.data.filter((p) => !inBatch.has(p.id)).slice(0, 8) : []);
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, b.programId]);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(t(`errors.${r.error ?? 'generic'}`));
      toast.success(msg);
      setQ('');
      setFound([]);
      router.refresh();
    });
  const attLine = (m: { present: number; sessions: number; pct: number }) => [`${m.present}/${m.sessions}`, `${m.pct}%`].join(' · ');
  const held = b.sessions.filter((s) => s.status === 'held').length;
  const onTrack = b.members.filter((m) => m.pct >= b.minAttendancePct).length;
  return (
    <div className="flex flex-col gap-6">
      <KpiCards
        items={[
          { label: t('batches.members'), value: b.capacity ? `${b.members.length}/${b.capacity}` : String(b.members.length) },
          { label: t('batches.sessionsHeld'), value: `${held}/${b.sessions.length}` },
          { label: t('batches.onTrack', { pct: b.minAttendancePct }), value: String(onTrack) },
          { label: t('batches.completed'), value: String(b.members.filter((m) => m.status === 'completed').length) },
        ]}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <section className="flex flex-col gap-3 rounded-xl bg-card p-5 shadow-sm" aria-labelledby="bm-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="bm-title" className="text-[17px] font-semibold">{t('batches.membersTitle')}</h2>
            {canManage && b.status !== 'completed' && (
              <Button variant="outline" disabled={pending || !b.members.length} onClick={() => run(async () => {
                if (!window.confirm(t('batches.completeConfirm', { pct: b.minAttendancePct }))) return { ok: true };
                return completeBatchAction({ batchId: b.id });
              }, t('batches.closed'))}>
                <CheckCheckIcon aria-hidden /> {t('batches.complete')}
              </Button>
            )}
          </div>
          {canManage && (
            <div className="flex flex-col gap-2">
              <Input aria-label={t('batches.addPeople')} placeholder={t('batches.addPeople')} value={q} onChange={(e) => setQ(e.target.value)} />
              {found.map((p) => (
                <button key={p.id} type="button" className="flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-left text-sm hover:bg-secondary" disabled={pending}
                  onClick={() => run(() => saveMembersAction({ batchId: b.id, add: [p.id], remove: [] }), t('batches.added'))}>
                  <UserPlusIcon className="size-4" aria-hidden /> <span className="flex-1">{p.name}</span><span className="font-mono text-xs text-muted-foreground">{p.code}</span>
                </button>
              ))}
            </div>
          )}
          {b.members.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('batches.noMembers')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {b.members.map((m) => (
                <li key={m.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                  <Link href={`/program/beneficiaries/${m.beneficiaryId}`} className="flex-1 font-medium">{m.name}</Link>
                  <span className="font-mono text-xs text-muted-foreground">{m.code}</span>
                  <span className={`font-mono ${m.sessions && m.pct < b.minAttendancePct ? 'text-warn-fg' : ''}`}>{attLine(m)}</span>
                  <StatusChip status={m.status} label={t(`memberStatuses.${m.status}`)} />
                  {canManage && m.status === 'enrolled' && (
                    <Button size="icon" variant="ghost" aria-label={t('batches.remove', { name: m.name })} disabled={pending}
                      onClick={() => run(() => saveMembersAction({ batchId: b.id, add: [], remove: [m.beneficiaryId] }), t('batches.removed'))}>
                      <UserMinusIcon aria-hidden />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="flex h-fit flex-col gap-3 rounded-xl bg-card p-5 shadow-sm">
          <h2 className="font-semibold">{t('batches.sessions')}</h2>
          {b.sessions.length === 0 && <p className="text-sm text-muted-foreground">{t('batches.noSessions')}</p>}
          <ul className="flex flex-col gap-1 text-sm">
            {b.sessions.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <Link href={`/program/services/sessions?session=${s.id}`} className="flex-1">{s.title}</Link>
                <span className="text-muted-foreground">{formatDate(s.date, lc)}</span>
              </li>
            ))}
          </ul>
          <Button asChild variant="outline" className="self-start">
            <Link href={`/program/services/sessions?batch=${b.id}`} className="no-underline">{t('batches.planSession')}</Link>
          </Button>
          {b.scheduleNote && <p className="text-sm text-muted-foreground">{b.scheduleNote}</p>}
        </aside>
      </div>
    </div>
  );
}
