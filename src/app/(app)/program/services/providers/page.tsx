import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { memberOptions } from '@/features/programs/queries';
import { listProviders, scheduleCounts, serviceOptions } from '@/features/services/queries';
import { ServicesTabs } from '@/features/services/components/ServicesTabs';
import { ProvidersTable } from '@/features/services/components/ProvidersTable';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('services.tabs.providers') };
}

export default async function ProvidersPage() {
  await requireUser('/program/services/providers');
  const active = await requirePermission('program.view');
  const orgId = active.organization.id;
  const [rows, counts, options, members, t] = await Promise.all([listProviders(orgId), scheduleCounts(orgId), serviceOptions(orgId), memberOptions(orgId), getTranslations('program')]);
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{t('services.tabs.providers')}</h1>
        <p className="text-muted-foreground">{t('providers.pageIntro')}</p>
      </div>
      <ServicesTabs counts={counts} />
      <ProvidersTable rows={rows} options={options} members={members} />
    </>
  );
}
