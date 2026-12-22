import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { KpiCards } from '@/components/patterns/KpiCards';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import type { programOverview } from '../queries';

/** Program › Overview: people, services and activities at a glance, with what needs attention. */
export async function ProgramOverview({ data }: { data: Awaited<ReturnType<typeof programOverview>> }) {
  const t = await getTranslations('program');
  const lc = (await getLocale()) === 'hi' ? 'hi' : 'en';
  return (
    <>
      <KpiCards
        items={[
          { label: t('overview.people'), value: formatNumber(data.people, lc), href: '/program/beneficiaries' },
          { label: t('overview.programs'), value: formatNumber(data.activePrograms, lc), href: '/program/programs' },
          { label: t('overview.availed'), value: formatNumber(data.availedThisMonth, lc), href: '/program/services/availed' },
          { label: t('overview.activities'), value: formatNumber(data.activitiesThisMonth, lc), href: '/program/activities' },
        ]}
      />
      {(data.consentMissing > 0 || data.overdue > 0) && (
        <ul className="flex flex-col gap-2">
          {data.consentMissing > 0 && (
            <li className="rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn-fg">
              <Link href="/program/beneficiaries?f_consent=missing,withdrawn" className="text-warn-fg">
                {t('overview.consentMissing', { n: data.consentMissing })}
              </Link>
            </li>
          )}
          {data.overdue > 0 && (
            <li className="rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn-fg">
              <Link href="/program/services/scheduled" className="text-warn-fg">
                {t('overview.overdue', { n: data.overdue })}
              </Link>
            </li>
          )}
        </ul>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl bg-card p-5 shadow-sm">
          <h2 className="mb-3 text-[17px] font-semibold">{t('overview.recent')}</h2>
          {data.recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('overview.noneYet')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {data.recent.map((b) => (
                <li key={b.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                  <Link href={`/program/beneficiaries/${b.id}`} className="flex-1 font-medium">
                    {b.name}
                  </Link>
                  <span className="text-muted-foreground">{b.place?.split(' › ').pop()}</span>
                  <span className="text-muted-foreground">{formatDate(b.registeredOn, lc)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="rounded-xl bg-card p-5 shadow-sm">
          <h2 className="mb-3 text-[17px] font-semibold">{t('overview.upcoming')}</h2>
          {data.upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('overview.noSessions')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {data.upcoming.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                  <Link href={`/program/services/sessions?session=${s.id}`} className="flex-1 font-medium">
                    {s.title}
                  </Link>
                  <span className="text-muted-foreground">{s.program}</span>
                  <span className="text-muted-foreground">{formatDate(s.date, lc)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
