import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getPermissions, requirePermission } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { requireUser } from '@/lib/auth/user';
import { supabaseServer } from '@/lib/legacy/supabase';
import { parseListQuery } from '@/lib/views/filters';
import { programOptions } from '@/features/programs/queries';
import { ACTIVITY_SORTS, listActivities } from '@/features/activities/queries';
import { ActivitiesTable } from '@/features/activities/components/ActivitiesTable';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('activities.title') };
}

export default async function ActivitiesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('/program/activities');
  const active = await requirePermission('program.view');
  const orgId = active.organization.id;
  const q = parseListQuery(await searchParams, { filters: ['program', 'type', 'status', 'date'], sorts: ACTIVITY_SORTS });
  const supabase = await supabaseServer();
  const [{ rows, total }, programs, perms, t, locale, { data: types }] = await Promise.all([
    listActivities(orgId, q),
    programOptions(orgId, true),
    getPermissions(orgId),
    getTranslations('program'),
    getLocale(),
    supabase.rpc('lookup_list', { p_org: orgId, p_list: 'activity_types' }),
  ]);
  const canCreate = hasPermission(perms, 'program.activity.manage');
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
          <h1 className="text-2xl font-bold">{t('activities.title')}</h1>
          <p className="text-muted-foreground">{t('activities.intro')}</p>
        </div>
        {canCreate && (
          <Button asChild>
            <Link href="/program/activities/new" className="no-underline">
              <PlusIcon aria-hidden /> {t('activities.add')}
            </Link>
          </Button>
        )}
      </div>
      <ActivitiesTable
        rows={rows}
        total={total}
        page={q.page}
        size={q.size}
        programs={programs}
        types={(types ?? []).map((x) => ({ key: x.value_key, label: (locale === 'hi' && x.label_hi) || x.label_en }))}
        canExport={hasPermission(perms, 'data.export')}
        canCreate={canCreate}
      />
    </>
  );
}
