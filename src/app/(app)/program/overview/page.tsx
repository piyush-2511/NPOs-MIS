import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getPermissions, requirePermission } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { requireUser } from '@/lib/auth/user';
import { todayIST } from '@/lib/dates';
import { programOverview } from '@/features/program-overview/queries';
import { ProgramOverview } from '@/features/program-overview/components/ProgramOverview';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('overview.title') };
}

export default async function ProgramOverviewPage() {
  await requireUser('/program/overview');
  const active = await requirePermission('program.view');
  const orgId = active.organization.id;
  const [data, perms, t] = await Promise.all([programOverview(orgId, todayIST()), getPermissions(orgId), getTranslations('program')]);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
          <h1 className="text-2xl font-bold">{t('overview.title')}</h1>
          <p className="text-muted-foreground">{t('overview.intro')}</p>
        </div>
        {hasPermission(perms, 'program.beneficiary.create') && (
          <Button asChild>
            <Link href="/program/beneficiaries/new" className="no-underline">
              <PlusIcon aria-hidden /> {t('beneficiaries.register')}
            </Link>
          </Button>
        )}
      </div>
      <ProgramOverview data={data} />
    </>
  );
}
