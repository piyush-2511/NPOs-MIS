import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { todayIST } from '@/lib/dates';
import { programOptions } from '@/features/programs/queries';
import { breakdown, reportData } from '@/features/program-reports/queries';
import { ProgramReportBuilder } from '@/features/program-reports/components/ProgramReportBuilder';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('reports.title') };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export default async function ProgramReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('/program/reports');
  const active = await requirePermission('program.report.view');
  const orgId = active.organization.id;
  const sp = await searchParams;
  const today = todayIST();
  // Default period: the financial year so far (April–today).
  const fyStart = `${Number(today.slice(5, 7)) >= 4 ? today.slice(0, 4) : Number(today.slice(0, 4)) - 1}-04-01`;
  const from = sp.from && DATE.test(sp.from) ? sp.from : fyStart;
  const to = sp.to && DATE.test(sp.to) ? sp.to : today;
  const programs = await programOptions(orgId, true);
  const programId = programs.some((p) => p.id === sp.program) ? sp.program! : '';
  const [d, t] = await Promise.all([reportData(orgId, programId || null, from, to), getTranslations('program')]);
  const label = (dim: string, k: string) =>
    dim === 'sex'
      ? t(`sexes.${k}`)
      : dim === 'disability'
        ? k === 'true'
          ? t('reports.withDisability')
          : t('reports.withoutDisability')
        : dim === 'caste_category'
          ? t(`file.options.caste_category.${k === 'unknown' ? 'not_stated' : k}`)
          : k === 'unknown'
            ? t('reports.unknown')
            : k;
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{t('reports.title')}</h1>
        <p className="text-muted-foreground">{t('reports.intro')}</p>
      </div>
      <ProgramReportBuilder
        programs={programs}
        programId={programId}
        from={from}
        to={to}
        preview={{
          people: d.people,
          newRegistrations: d.newRegistrations,
          servicesGiven: d.services.reduce((a, s) => a + s.times, 0),
          activities: d.activities.length,
          breakdowns: (['sex', 'age_band', 'caste_category', 'disability'] as const).map((dim) => ({
            key: dim,
            rows: breakdown(d.reach, dim).map((r) => ({ label: label(dim, r.key), n: r.n, share: r.share })),
          })),
          services: d.services.map((s) => ({ name: s.name, people: s.people, times: s.times })),
        }}
      />
    </>
  );
}
