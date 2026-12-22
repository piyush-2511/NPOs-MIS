import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ImportWizard } from '@/components/patterns/ImportWizard/ImportWizard';
import { getPermissions, requirePermission } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { requireUser } from '@/lib/auth/user';
import { todayIST } from '@/lib/dates';
import { parseListQuery } from '@/lib/views/filters';
import { BENEFICIARY_SORTS, listBeneficiaries } from '@/features/beneficiaries/queries';
import { serviceOptions } from '@/features/services/queries';
import { BeneficiariesTable } from '@/features/beneficiaries/components/BeneficiariesTable';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('beneficiaries.title') };
}

export default async function BeneficiariesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('/program/beneficiaries');
  const active = await requirePermission('program.beneficiary.view');
  const orgId = active.organization.id;
  const q = parseListQuery(await searchParams, { filters: ['program', 'sex', 'status', 'consent', 'registered'], sorts: BENEFICIARY_SORTS });
  const [{ rows, total }, options, perms, t] = await Promise.all([listBeneficiaries(orgId, q), serviceOptions(orgId), getPermissions(orgId), getTranslations('program')]);
  const canCreate = hasPermission(perms, 'program.beneficiary.create');
  const canImport = canCreate && hasPermission(perms, 'data.import');
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
          <h1 className="text-2xl font-bold">{t('beneficiaries.title')}</h1>
          <p className="text-muted-foreground">{t('beneficiaries.intro')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canImport && <ImportWizard entity="beneficiaries" title={t('beneficiaries.title')} />}
          {canCreate && (
            <Button asChild>
              <Link href="/program/beneficiaries/new" className="no-underline">
                <PlusIcon aria-hidden /> {t('beneficiaries.register')}
              </Link>
            </Button>
          )}
        </div>
      </div>
      <BeneficiariesTable
        rows={rows}
        total={total}
        page={q.page}
        size={q.size}
        programs={options.programs}
        options={options}
        canExport={hasPermission(perms, 'data.export')}
        canCreate={canCreate}
        today={todayIST()}
      />
    </>
  );
}
