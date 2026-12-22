import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { supabaseServer } from '@/lib/legacy/supabase';
import { todayIST } from '@/lib/dates';
import { listBranchOptions } from '@/features/branches/queries';
import { programOptions } from '@/features/programs/queries';
import { listProviders } from '@/features/services/queries';
import { ActivityForm } from '@/features/activities/components/ActivityForm';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('activities.add') };
}

export default async function NewActivityPage() {
  await requireUser('/program/activities/new');
  const active = await requirePermission('program.activity.manage');
  const orgId = active.organization.id;
  const supabase = await supabaseServer();
  const [programs, branches, providers, t, locale, { data: types }, { data: depts }] = await Promise.all([
    programOptions(orgId),
    listBranchOptions(orgId),
    listProviders(orgId),
    getTranslations('program'),
    getLocale(),
    supabase.rpc('lookup_list', { p_org: orgId, p_list: 'activity_types' }),
    supabase.rpc('lookup_list', { p_org: orgId, p_list: 'departments' }),
  ]);
  const label = (x: { label_en: string; label_hi: string | null }) => (locale === 'hi' && x.label_hi) || x.label_en;
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{t('activities.add')}</h1>
      </div>
      <ActivityForm
        programs={programs}
        branches={branches}
        providers={providers.filter((p) => p.active).map((p) => ({ id: p.id, name: p.name }))}
        types={(types ?? []).map((x) => ({ key: x.value_key, label: label(x) }))}
        departments={(depts ?? []).map((x) => ({ key: x.value_key, label: label(x) }))}
        today={todayIST()}
      />
    </>
  );
}
