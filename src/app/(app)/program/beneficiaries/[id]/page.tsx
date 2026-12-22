import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { StatusChip } from '@/components/patterns/StatusChip';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { getActiveOrg } from '@/lib/org/active-org';
import { todayIST } from '@/lib/dates';
import { listBranchOptions } from '@/features/branches/queries';
import { programOptions } from '@/features/programs/queries';
import { serviceOptions } from '@/features/services/queries';
import { getBeneficiary } from '@/features/beneficiaries/queries';
import { BeneficiaryProfile } from '@/features/beneficiaries/components/BeneficiaryProfile';
import { supabaseServer } from '@/lib/legacy/supabase';
import { userNames } from '@/lib/org/people';
import { notesFor } from '@/features/case-notes/queries';
import { listAssessments, listTools } from '@/features/assessments/queries';
import { listExternal, listReferrals } from '@/features/referrals/queries';
import { JourneyTabs } from '@/features/case-notes/components/JourneyTabs';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const active = await getActiveOrg();
  const b = active ? await getBeneficiary(active.organization.id, (await params).id) : null;
  return { title: b ? `${b.fullName} · ${b.code}` : (await getTranslations('program'))('beneficiaries.title') };
}

export default async function BeneficiaryPage({ params, searchParams }: Props) {
  const { id } = await params;
  await requireUser(`/program/beneficiaries/${id}`);
  const active = await requirePermission('program.beneficiary.view');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const orgId = active.organization.id;
  // RLS returns nothing outside the user's scope, which is a 404 here.
  const b = await getBeneficiary(orgId, id);
  if (!b) notFound();
  const [programs, branches, options, t, sp, notes, assessments, tools, referrals, externals, memberships] = await Promise.all([
    programOptions(orgId),
    listBranchOptions(orgId),
    serviceOptions(orgId),
    getTranslations('program'),
    searchParams,
    notesFor(id),
    listAssessments(orgId, { beneficiaryId: id }),
    listTools(orgId),
    listReferrals(orgId, { beneficiaryId: id }),
    listExternal(orgId),
    (await supabaseServer()).from('batch_members').select('status, joined_on, batch:batches(id, name)').eq('beneficiary_id', id),
  ]);
  const names = await userNames(notes.map((n) => n.createdBy));
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{b.fullName}</h1>
        <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
          <span className="font-mono text-sm">{b.code}</span>
          <StatusChip
            status={b.consentStatus}
            label={t(`consentStatuses.${b.consentStatus}`)}
            tone={b.consentStatus === 'missing' || b.consentStatus === 'withdrawn' ? 'warn' : 'ok'}
          />
        </p>
      </div>
      <BeneficiaryProfile b={b} programs={programs} branches={branches} options={options} today={todayIST()} editOpen={sp.edit === '1'} />
      <JourneyTabs
        person={{ id: b.id, name: b.fullName }}
        notes={notes}
        names={names}
        assessments={assessments}
        tools={tools}
        referrals={referrals}
        externals={externals}
        batches={(memberships.data ?? []).flatMap((m) => (m.batch ? [{ id: m.batch.id, name: m.batch.name, status: m.status, joinedOn: m.joined_on }] : []))}
        today={todayIST()}
      />
    </>
  );
}
