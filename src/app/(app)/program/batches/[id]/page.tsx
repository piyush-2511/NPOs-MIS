import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { BatchHead, MemberList } from '@/features/batch-work/components/BatchViews';
import { batchNames } from '@/features/batch-work/names';
import { batchMembers, batchWork, getBatch } from '@/features/batch-work/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.batch'))('batch') };
}

export default async function BatchPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/program/batches/${id}`);
  const me = await requirePermission('program.batch.view');
  const [batch, names, members, work, canEdit, addService, seeService, addAssessment, t, tc] = await Promise.all([
    getBatch(me.organization.id, id), batchNames(me.organization.id), batchMembers(id), batchWork(id), can('program.batch.edit'),
    can('program.service.add'), can('program.service.view'), can('program.assessment.add'), getTranslations('work.batch'), getTranslations('admin'),
  ]);
  if (!batch) notFound();
  const today = todayIST();
  const open = !batch.closed_on;
  const links = [
    seeService && { href: `/program/services/scheduled?f_batch_id=${id}`, label: t('work.scheduled', { n: work.scheduled }) },
    seeService && { href: `/program/services/availed?f_batch_id=${id}`, label: t('work.availed', { n: work.availed }) },
    seeService && { href: `/program/services/sessions?f_batch_id=${id}`, label: t('work.sessions', { n: work.sessions }) },
    { href: `/program/assessments?f_batch_id=${id}`, label: t('work.assessments', { n: work.assessments }) },
  ].filter((x): x is { href: string; label: string } => !!x);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/batches' }]} title={batch.name}>
        {open && addService && <Button asChild><Link href={`/program/services/scheduled/new?batch=${id}`} className="no-underline">{t('scheduleService')}</Link></Button>}
        {open && addService && <Button asChild variant="quiet"><Link href={`/program/services/availed/new?batch=${id}`} className="no-underline">{t('availService')}</Link></Button>}
        {open && addAssessment && <Button asChild variant="quiet"><Link href={`/program/assessments/new?batch=${id}`} className="no-underline">{t('addAssessment')}</Link></Button>}
      </PageHead>
      <BatchHead batch={batch} names={names} today={today} canEdit={canEdit} />
      <MemberList batch={batch} members={members} canEdit={canEdit} today={today} />
      <Card>
        <CardBar>{t('workTitle')}</CardBar>
        <ul className="flex flex-wrap gap-2">
          {links.map((l) => <li key={l.href}><Button asChild variant="quiet" size="sm"><Link href={l.href} className="no-underline">{l.label}</Link></Button></li>)}
        </ul>
      </Card>
    </>
  );
}
