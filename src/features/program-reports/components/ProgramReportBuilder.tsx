'use client';

import { useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { FileDownIcon, SheetIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { KpiCards } from '@/components/patterns/KpiCards';
import { downloadBase64 } from '@/components/patterns/ExportMenu';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { programReportAction } from '../actions';

type Preview = {
  people: number;
  newRegistrations: number;
  servicesGiven: number;
  activities: number;
  breakdowns: { key: string; rows: { label: string; n: number; share: number }[] }[];
  services: { name: string; people: number; times: number }[];
};

/** Program report: choose program and period, see the numbers, add a note, download PDF or Excel. */
export function ProgramReportBuilder({
  programs,
  programId,
  from,
  to,
  preview,
}: {
  programs: { id: string; name: string }[];
  programId: string;
  from: string;
  to: string;
  preview: Preview;
}) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const go = (patch: Record<string, string>) => {
    const p = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    router.push(`/program/reports?${p.toString()}`);
  };
  const download = (format: 'pdf' | 'xlsx', narrative: string) =>
    start(async () => {
      const res = await programReportAction({ programId, from, to, narrative, format });
      if (!res.ok) return void toast.error(t(`errors.${Object.values(res.fieldErrors ?? {})[0] ?? res.error}`));
      downloadBase64(res.data);
    });
  return (
    <div className="flex flex-col gap-6">
      <section className="grid gap-4 rounded-xl bg-card p-5 shadow-sm sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rp-program">{t('beneficiaries.program')}</Label>
          <select id="rp-program" className="min-h-11 rounded-lg border border-input bg-card px-3" value={programId} onChange={(e) => go({ program: e.target.value })}>
            <option value="">{t('reports.allPrograms')}</option>
            {programs.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rp-from">{t('reports.from')}</Label>
          <Input id="rp-from" type="date" value={from} onChange={(e) => go({ from: e.target.value })} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rp-to">{t('reports.to')}</Label>
          <Input id="rp-to" type="date" value={to} onChange={(e) => go({ to: e.target.value })} />
        </div>
      </section>
      <KpiCards
        items={[
          { label: t('reports.peopleReached'), value: formatNumber(preview.people, lc), note: `${formatDate(from, lc)} – ${formatDate(to, lc)}` },
          { label: t('reports.newRegistrations'), value: formatNumber(preview.newRegistrations, lc) },
          { label: t('reports.servicesGiven'), value: formatNumber(preview.servicesGiven, lc) },
          { label: t('reports.activitiesHeld'), value: formatNumber(preview.activities, lc) },
        ]}
      />
      <div className="grid gap-4 md:grid-cols-2">
        {preview.breakdowns.map((b) => (
          <section key={b.key} className="rounded-xl bg-card p-5 shadow-sm">
            <h2 className="mb-3 font-semibold">{t(`reports.by.${b.key}`)}</h2>
            {b.rows.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('reports.noData')}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {b.rows.map((r) => (
                  <li key={r.label} className="grid grid-cols-[120px_1fr_60px] items-center gap-2 text-sm">
                    <span>{r.label}</span>
                    <span className="h-2 rounded-full bg-secondary" aria-hidden>
                      <span className="block h-2 rounded-full bg-primary" style={{ width: `${r.share}%` }} />
                    </span>
                    <span className="text-right font-mono">{formatNumber(r.n, lc)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
      <form
        className="flex flex-col gap-3 rounded-xl bg-card p-5 shadow-sm"
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
          download(submitter?.value === 'xlsx' ? 'xlsx' : 'pdf', String(fd.get('narrative') ?? ''));
        }}
      >
        <Label htmlFor="rp-note">{t('reports.notes')}</Label>
        <Textarea id="rp-note" name="narrative" maxLength={4000} className="min-h-24" placeholder={t('reports.notesHelp')} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" value="pdf" disabled={pending}>
            <FileDownIcon aria-hidden /> {t('reports.pdf')}
          </Button>
          <Button type="submit" value="xlsx" variant="outline" disabled={pending}>
            <SheetIcon aria-hidden /> {t('reports.xlsx')}
          </Button>
        </div>
      </form>
    </div>
  );
}
