import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { ImageIcon } from 'lucide-react';
import { EmptyState } from '@/components/patterns/EmptyState';
import { StatusChip } from '@/components/patterns/StatusChip';
import { getPermissions, requirePermission } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { requireUser } from '@/lib/auth/user';
import { getActiveOrg } from '@/lib/org/active-org';
import { supabaseServer } from '@/lib/legacy/supabase';
import { formatDate } from '@/lib/i18n/format';
import { todayIST } from '@/lib/dates';
import { listBranchOptions } from '@/features/branches/queries';
import { programOptions } from '@/features/programs/queries';
import { listProviders } from '@/features/services/queries';
import { getPlaceChain } from '@/features/places/queries';
import { getActivity } from '@/features/activities/queries';
import { ActivityForm } from '@/features/activities/components/ActivityForm';
import { ParticipantsPicker } from '@/features/activities/components/ParticipantsPicker';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const active = await getActiveOrg();
  const a = active ? await getActivity(active.organization.id, (await params).id) : null;
  return { title: a?.name ?? (await getTranslations('program'))('activities.title') };
}

export default async function ActivityPage({ params }: Props) {
  const { id } = await params;
  await requireUser(`/program/activities/${id}`);
  const active = await requirePermission('program.view');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const orgId = active.organization.id;
  const activity = await getActivity(orgId, id);
  if (!activity) notFound();
  const supabase = await supabaseServer();
  const [perms, t, locale, programs, branches, providers, chain, { data: types }, { data: depts }] = await Promise.all([
    getPermissions(orgId),
    getTranslations('program'),
    getLocale(),
    programOptions(orgId, true),
    listBranchOptions(orgId),
    listProviders(orgId),
    activity.placeId ? getPlaceChain(activity.placeId) : Promise.resolve([]),
    supabase.rpc('lookup_list', { p_org: orgId, p_list: 'activity_types' }),
    supabase.rpc('lookup_list', { p_org: orgId, p_list: 'departments' }),
  ]);
  const lc = locale === 'hi' ? 'hi' : 'en';
  const label = (x: { label_en: string; label_hi: string | null }) => (lc === 'hi' && x.label_hi) || x.label_en;
  const canManage = hasPermission(perms, 'program.activity.manage');
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{activity.name}</h1>
        <p className="flex flex-wrap items-center gap-2 text-muted-foreground">
          {formatDate(activity.startDate, lc)} · {activity.programName}
          <StatusChip status={activity.status} label={t(`activityStatuses.${activity.status}`)} />
        </p>
      </div>
      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        {canManage ? (
          <ActivityForm
            activity={activity}
            placeChain={chain}
            programs={programs}
            branches={branches}
            providers={providers.map((p) => ({ id: p.id, name: p.name }))}
            types={(types ?? []).map((x) => ({ key: x.value_key, label: label(x) }))}
            departments={(depts ?? []).map((x) => ({ key: x.value_key, label: label(x) }))}
            today={todayIST()}
          />
        ) : (
          <section className="rounded-xl bg-card p-5 shadow-sm">
            <p className="text-sm">{activity.placePath ?? '—'}</p>
            {activity.description && <p className="mt-3 whitespace-pre-wrap text-sm">{activity.description}</p>}
          </section>
        )}
        <div className="flex flex-col gap-6">
          <ParticipantsPicker activity={activity} />
          <EmptyState icon={ImageIcon} title={t('activities.mediaTitle')} body={t('activities.mediaBody')} />
        </div>
      </div>
    </>
  );
}
