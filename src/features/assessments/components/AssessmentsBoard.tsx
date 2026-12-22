'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ClipboardListIcon } from 'lucide-react';
import { EmptyState } from '@/components/patterns/EmptyState';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate } from '@/lib/i18n/format';
import type { AssessmentRow, Tool } from '../queries';

type Change = { toolId: string; pairs: number; improved: number; avgBaseline: number | null; avgLatest: number | null; avgChange: number | null };

/** Per tool: baseline vs latest averages and share improved; below, the latest assessments. */
export function AssessmentsBoard({ tools, changes, rows }: { tools: Tool[]; changes: Change[]; rows: AssessmentRow[] }) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  if (!tools.length) return <EmptyState icon={ClipboardListIcon} title={t('assessments.noToolsTitle')} body={t('assessments.noToolsBody')} action={<Link href="/program/assessments/tools">{t('assessments.openTools')}</Link>} />;
  return (
    <div className="flex flex-col gap-6">
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {tools.map((tool) => {
          const c = changes.find((x) => x.toolId === tool.id);
          return (
            <li key={tool.id} className="flex flex-col gap-2 rounded-xl bg-card p-5 shadow-sm">
              <h2 className="font-semibold">{tool.name}</h2>
              {c && c.pairs > 0 ? (
                <>
                  <div className="flex items-end gap-3">
                    <span className="text-sm text-muted-foreground">{t('assessments.baseline')}</span>
                    <span className="font-mono text-lg">{c.avgBaseline}%</span>
                    <span className="text-sm text-muted-foreground">{t('assessments.latest')}</span>
                    <span className="font-mono text-lg font-semibold">{c.avgLatest}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary" aria-hidden>
                    <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, c.avgLatest ?? 0))}%` }} />
                  </div>
                  <p className="text-sm">{t('assessments.improved', { n: c.improved, of: c.pairs, change: c.avgChange ?? 0 })}</p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">{t('assessments.noPairs')}</p>
              )}
            </li>
          );
        })}
      </ul>
      <section className="rounded-xl bg-card shadow-sm" aria-labelledby="as-recent">
        <h2 id="as-recent" className="px-5 pt-4 text-[17px] font-semibold">{t('assessments.recent')}</h2>
        {rows.length === 0 ? (
          <p className="px-5 pb-5 text-sm text-muted-foreground">{t('assessments.none')}</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-2 text-sm">
                <span className="w-24 text-muted-foreground">{formatDate(r.date, lc)}</span>
                {r.person ? <Link href={`/program/beneficiaries/${r.person.id}`} className="flex-1 font-medium">{r.person.name}</Link> : <span className="flex-1">—</span>}
                <span className="text-muted-foreground">{r.toolName}</span>
                <StatusChip status={r.stage} label={t(`stages.${r.stage}`)} />
                <span className="w-16 text-right font-mono">{r.scorePct}%</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
