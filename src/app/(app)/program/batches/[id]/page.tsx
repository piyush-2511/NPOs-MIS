import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PencilIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusChip } from '@/components/patterns/StatusChip';
import { getPermissions, requirePermission } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { requireUser } from '@/lib/auth/user';
import { formatDate } from '@/lib/i18n/format';
import { listBranchOptions } from '@/features/branches/queries';
import { memberOptions, programOptions } from '@/features/programs/queries';
import { getBatch } from '@/features/batches/queries';
import { BatchDetailView } from '@/features/batches/components/BatchDetailView';
import { BatchForm } from '@/features/batches/components/BatchForm';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('batches.title') };
}

export default async function BatchPage({ params }: Props) {
  const { id } = await params;
  await requireUser(`/program/batches/${id}`);
  const active = await requirePermission('program.view');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const orgId = active.organization.id;
  const b = await getBatch(orgId, id);
  if (!b) notFound();
  const [perms, t, locale] = await Promise.all([getPermissions(orgId), getTranslations('program'), getLocale()]);
  const lc = locale === 'hi' ? 'hi' : 'en';
  const crumb = [t('batches.title'), b.programName].join(' · ');
  const canManage = hasPermission(perms, 'program.batches.manage');
  const [programs, branches, members] = canManage ? await Promise.all([programOptions(orgId), listBranchOptions(orgId), memberOptions(orgId)]) : [[], [], []];
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted-foreground">{crumb}</p>
          <h1 className="text-2xl font-bold">{b.name}</h1>
          <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
            <span className="font-mono text-sm">{b.code}</span>
            <span>{formatDate(b.startDate, lc)}{b.endDate ? ` – ${formatDate(b.endDate, lc)}` : ''}</span>
            {b.placePath && <span>{b.placePath.split(' › ').slice(-2).join(' › ')}</span>}
            <StatusChip status={b.status} label={t(`batchStatuses.${b.status}`)} />
          </p>
        </div>
        {canManage && <BatchForm batch={b} programs={programs.map((p) => ({ id: p.id, name: p.name }))} branches={branches} members={members} trigger={<Button variant="outline"><PencilIcon aria-hidden /> {t('batches.edit')}</Button>} />}
      </div>
      <BatchDetailView b={b} />
    </>
  );
}
