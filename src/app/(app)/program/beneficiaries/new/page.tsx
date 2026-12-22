import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { EmptyState } from '@/components/patterns/EmptyState';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { supabaseServer } from '@/lib/legacy/supabase';
import { todayIST } from '@/lib/dates';
import { listBranchOptions } from '@/features/branches/queries';
import { programOptions } from '@/features/programs/queries';
import { homeState } from '@/features/places/queries';
import { QuickRegister } from '@/features/beneficiaries/components/QuickRegister';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('beneficiaries.register') };
}

export default async function RegisterBeneficiaryPage() {
  await requireUser('/program/beneficiaries/new');
  const active = await requirePermission('program.beneficiary.create');
  const orgId = active.organization.id;
  const { data: org } = await (await supabaseServer()).from('organizations').select('state').eq('id', orgId).maybeSingle();
  const [programs, branches, state, t] = await Promise.all([programOptions(orgId), listBranchOptions(orgId), homeState(org?.state), getTranslations('program')]);
  return (
    <>
      <div className="mx-auto w-full max-w-xl">
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{t('beneficiaries.register')}</h1>
        <p className="text-muted-foreground">{t('register.intro')}</p>
      </div>
      {programs.length === 0 ? (
        <EmptyState title={t('register.noProgramsTitle')} body={t('register.noProgramsBody')} />
      ) : (
        <QuickRegister programs={programs} branches={branches} homeState={state} today={todayIST()} />
      )}
    </>
  );
}
