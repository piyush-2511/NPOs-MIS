'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useCan } from '@/hooks/useCan';
import { markAttendanceAction } from '../actions';
import { ATTENDANCE } from '../schema';

/** Attendance roster for a session: tap Present / Absent / Excused per person (present also records the service). */
export function SessionAttendance({
  sessionId,
  title,
  roster,
  locked,
}: {
  sessionId: string;
  title: string;
  roster: { id: string; code: string; name: string; status: string | null }[];
  locked: boolean;
}) {
  const t = useTranslations('program');
  const router = useRouter();
  const canMark = useCan('program.service.manage') && !locked;
  const [marks, setMarks] = useState<Record<string, string | null>>(Object.fromEntries(roster.map((r) => [r.id, r.status])));
  const [q, setQ] = useState('');
  const [, start] = useTransition();
  const shown = roster.filter((r) => !q || r.name.toLowerCase().includes(q.toLowerCase()) || r.code.includes(q.toUpperCase()));
  const present = Object.values(marks).filter((s) => s === 'present').length;
  const mark = (id: string, status: (typeof ATTENDANCE)[number]) =>
    start(async () => {
      const prev = marks[id] ?? null;
      setMarks((m) => ({ ...m, [id]: status }));
      const res = await markAttendanceAction({ sessionId, beneficiaryId: id, status });
      if (!res.ok) {
        setMarks((m) => ({ ...m, [id]: prev }));
        toast.error(t(`errors.${res.error}`));
      } else router.refresh();
    });
  return (
    <section className="flex flex-col gap-3 rounded-xl border-2 border-primary bg-card p-5 shadow-sm" aria-labelledby="att-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="att-title" className="text-[17px] font-semibold">
          {t('attendance.title', { title })}
        </h2>
        <span className="font-mono text-sm" aria-live="polite">
          {t('attendance.summary', { present, total: roster.length })}
        </span>
      </div>
      {locked && <p className="text-sm text-muted-foreground">{t('attendance.future')}</p>}
      <Input aria-label={t('attendance.search')} placeholder={t('attendance.search')} value={q} onChange={(e) => setQ(e.target.value)} />
      {roster.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('attendance.empty')}</p>
      ) : (
        <ul className="flex max-h-[60vh] flex-col divide-y divide-border overflow-y-auto">
          {shown.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-2 py-2">
              <span className="flex min-w-40 flex-1 flex-col text-sm">
                <span className="font-medium">{r.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{r.code}</span>
              </span>
              <span role="radiogroup" aria-label={r.name} className="flex gap-1">
                {ATTENDANCE.map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={marks[r.id] === s}
                    disabled={!canMark}
                    onClick={() => mark(r.id, s)}
                    className={cn(
                      'min-h-11 rounded-lg border px-3 text-sm disabled:opacity-60',
                      marks[r.id] === s
                        ? s === 'present'
                          ? 'border-green bg-green text-navy'
                          : 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card',
                    )}
                  >
                    {t(`attendance.${s}`)}
                  </button>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
