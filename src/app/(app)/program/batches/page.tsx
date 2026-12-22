import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getPermissions, requirePermission } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { requireUser } from '@/lib/auth/user';
import { listBranchOptions } from '@/features/branches/queries';
import { memberOptions, programOptions } from '@/features/programs/queries';
import { listBatches } from '@/features/batches/queries';
import { BatchesList } from '@/features/batches/components/BatchesList';
import { BatchForm } from '@/features/batches/components/BatchForm';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('batches.title') };
}

export default async function BatchesPage() {
  await requireUser('/program/batches');
  const active = await requirePermission('program.view');
  const orgId = active.organization.id;
  const [rows, perms, t] = await Promise.all([listBatches(orgId), getPermissions(orgId), getTranslations('program')]);
  const canManage = hasPermission(perms, 'program.batches.manage');
  const [programs, branches, members] = canManage ? await Promise.all([programOptions(orgId), listBranchOptions(orgId), memberOptions(orgId)]) : [[], [], []];
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
          <h1 className="text-2xl font-bold">{t('batches.title')}</h1>
          <p className="text-muted-foreground">{t('batches.intro')}</p>
        </div>
        {canManage && programs.length > 0 && (
          <BatchForm programs={programs.map((p) => ({ id: p.id, name: p.name }))} branches={branches} members={members} trigger={<Button><PlusIcon aria-hidden /> {t('batches.add')}</Button>} />
        )}
      </div>
      <BatchesList rows={rows} />
    </>
  );
}
