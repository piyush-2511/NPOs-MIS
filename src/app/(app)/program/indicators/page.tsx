import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { todayIST } from '@/lib/dates';
import { programOptions } from '@/features/programs/queries';
import { listCatalogue } from '@/features/services/queries';
import { listTools } from '@/features/assessments/queries';
import { listIndicators } from '@/features/indicators/queries';
import { IndicatorsBoard } from '@/features/indicators/components/IndicatorsBoard';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('indicators.title') };
}

export default async function IndicatorsPage({ searchParams }: { searchParams: Promise<{ program?: string }> }) {
  await requireUser('/program/indicators');
  const active = await requirePermission('program.view');
  const orgId = active.organization.id;
  const sp = await searchParams;
  const today = todayIST();
  const [rows, programs, services, tools, t] = await Promise.all([
    listIndicators(orgId, today, sp.program && /^[0-9a-f-]{36}$/i.test(sp.program) ? sp.program : undefined),
    programOptions(orgId, true),
    listCatalogue(orgId),
    listTools(orgId),
    getTranslations('program'),
  ]);
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{t('indicators.title')}</h1>
        <p className="text-muted-foreground">{t('indicators.intro')}</p>
      </div>
      <IndicatorsBoard
        rows={rows}
        programs={programs.map((p) => ({ id: p.id, name: p.name }))}
        services={services.filter((s) => s.active).map((s) => ({ id: s.id, name: s.nameEn }))}
        tools={tools.map((x) => ({ id: x.id, name: x.name }))}
        today={today}
      />
    </>
  );
}
