import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ClipboardPenIcon, SettingsIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getPermissions, requirePermission } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { requireUser } from '@/lib/auth/user';
import { todayIST } from '@/lib/dates';
import { listAssessments, listTools, toolChange } from '@/features/assessments/queries';
import { AssessmentsBoard } from '@/features/assessments/components/AssessmentsBoard';
import { RecordAssessment } from '@/features/assessments/components/RecordAssessment';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('assessments.title') };
}

export default async function AssessmentsPage() {
  await requireUser('/program/assessments');
  const active = await requirePermission('program.beneficiary.view');
  const orgId = active.organization.id;
  const [tools, rows, perms, t] = await Promise.all([listTools(orgId), listAssessments(orgId, { limit: 50 }), getPermissions(orgId), getTranslations('program')]);
  const changes = await Promise.all(tools.map(async (tool) => ({ toolId: tool.id, ...(await toolChange(orgId, tool.id)) })));
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
          <h1 className="text-2xl font-bold">{t('assessments.title')}</h1>
          <p className="text-muted-foreground">{t('assessments.intro')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {hasPermission(perms, 'program.assessments.tools') && (
            <Button asChild variant="outline"><Link href="/program/assessments/tools" className="no-underline"><SettingsIcon aria-hidden /> {t('assessments.tools')}</Link></Button>
          )}
          {hasPermission(perms, 'program.assessments.record') && tools.length > 0 && (
            <RecordAssessment tools={tools} today={todayIST()} trigger={<Button><ClipboardPenIcon aria-hidden /> {t('assessments.record')}</Button>} />
          )}
        </div>
      </div>
      <AssessmentsBoard tools={tools} changes={changes} rows={rows} />
    </>
  );
}
