import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { todayIST } from '@/lib/dates';
import { parseListQuery } from '@/lib/views/filters';
import { supabaseServer } from '@/lib/legacy/supabase';
import { listBranchOptions } from '@/features/branches/queries';
import { listBatches } from '@/features/batches/queries';
import { listSessions, scheduleCounts, serviceOptions, sessionRoster } from '@/features/services/queries';
import { ServicesTabs } from '@/features/services/components/ServicesTabs';
import { SessionsTable } from '@/features/services/components/SessionsTable';
import { SessionAttendance } from '@/features/services/components/SessionAttendance';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('services.tabs.sessions') };
}

export default async function SessionsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('/program/services/sessions');
  const active = await requirePermission('program.view');
  const orgId = active.organization.id;
  const sp = await searchParams;
  const q = parseListQuery(sp, { filters: ['program', 'status', 'date'], sorts: [] });
  const [{ rows, total }, counts, options, branches, batches, t] = await Promise.all([
    listSessions(orgId, q),
    scheduleCounts(orgId),
    serviceOptions(orgId),
    listBranchOptions(orgId),
    listBatches(orgId),
    getTranslations('program'),
  ]);
  const today = todayIST();
  let attendance: React.ReactNode = null;
  if (sp.session && /^[0-9a-f-]{36}$/i.test(sp.session)) {
    const { data: s } = await (await supabaseServer())
      .from('service_sessions')
      .select('id, title, program_id, session_date, status')
      .eq('id', sp.session)
      .eq('organization_id', orgId)
      .maybeSingle();
    if (s)
      attendance = (
        <SessionAttendance sessionId={s.id} title={s.title} roster={await sessionRoster(s.id, s.program_id)} locked={s.session_date > today || s.status === 'cancelled'} />
      );
  }
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{t('services.tabs.sessions')}</h1>
        <p className="text-muted-foreground">{t('sessions.pageIntro')}</p>
      </div>
      <ServicesTabs counts={counts} />
      {attendance}
      <SessionsTable rows={rows} total={total} page={q.page} size={q.size} options={options} branches={branches} batches={batches.filter((b) => b.status !== 'completed' && b.status !== 'cancelled').map((b) => ({ id: b.id, name: b.name, programId: b.programId }))} defaultBatch={sp.batch && /^[0-9a-f-]{36}$/i.test(sp.batch) ? sp.batch : undefined} today={today} />
    </>
  );
}
