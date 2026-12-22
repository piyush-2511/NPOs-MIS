import { getLocale, getTranslations } from 'next-intl/server';
import { KpiCards } from '@/components/patterns/KpiCards';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import type { ProgramDetail as Program } from '../queries';

/** Program header facts and headline numbers (server component). */
export async function ProgramDetail({
  program,
  stats,
  focusLabel,
  branchNames,
}: {
  program: Program;
  stats: { enrolled: number; availed: number; scheduled: number; activities: number };
  focusLabel: string | null;
  branchNames: string[];
}) {
  const t = await getTranslations('program');
  const lc = (await getLocale()) === 'hi' ? 'hi' : 'en';
  const facts: [string, string][] = [
    [t('programs.coordinator'), program.coordinator ?? '—'],
    [
      t('programs.dates'),
      program.startDate
        ? `${formatDate(program.startDate, lc)} – ${program.endDate ? formatDate(program.endDate, lc) : t('programs.ongoing')}`
        : '—',
    ],
    [t('programs.focus'), [focusLabel, program.subFocus].filter(Boolean).join(' · ') || '—'],
    [t('programs.donors'), [program.donorNames, program.grantRef].filter(Boolean).join(' · ') || '—'],
    [t('programs.milestones'), t(`intervals.${program.milestoneInterval}`)],
    [t('programs.branches'), branchNames.join(', ') || '—'],
  ];
  return (
    <>
      <KpiCards
        items={[
          { label: t('programs.kpi.enrolled'), value: formatNumber(stats.enrolled, lc), href: `/program/beneficiaries?f_program=${program.id}` },
          { label: t('programs.kpi.availed'), value: formatNumber(stats.availed, lc), href: `/program/services/availed?f_program=${program.id}` },
          { label: t('programs.kpi.scheduled'), value: formatNumber(stats.scheduled, lc), href: `/program/services/scheduled?f_program=${program.id}` },
          { label: t('programs.kpi.activities'), value: formatNumber(stats.activities, lc), href: `/program/activities?f_program=${program.id}` },
        ]}
      />
      <section className="rounded-xl bg-card p-5 shadow-sm">
        <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="text-[13px] text-muted-foreground">{k}</dt>
              <dd className="font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        {program.objectives && <p className="mt-4 whitespace-pre-wrap text-sm">{program.objectives}</p>}
        {program.fcFunded && <p className="mt-3 rounded-lg bg-info-bg px-3 py-2 text-sm text-info-fg">{t('programs.fcNote')}</p>}
      </section>
    </>
  );
}
