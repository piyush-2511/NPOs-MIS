import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { CandidateList, OpportunityHead, SkillList } from '@/features/placement/components/Opportunities';
import { getOpportunity, placementChoices } from '@/features/placement/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.place'))('opportunity') };
}

export default async function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/program/placement/opportunities/${id}`);
  const me = await requirePermission('program.placement.view');
  const [found, choices, canEdit, t, tc] = await Promise.all([
    getOpportunity(me.organization.id, id), placementChoices(me, await getLocale()), can('program.placement.edit'), getTranslations('work.place'), getTranslations('admin'),
  ]);
  if (!found) notFound();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('opportunities'), href: '/program/placement/opportunities' }]} title={found.opportunity.name} />
      <OpportunityHead item={found.opportunity} choices={choices} me={me.memberId} today={todayIST()} canEdit={canEdit} />
      <SkillList opportunityId={id} skills={found.skills} lists={choices.lists} canEdit={canEdit} />
      <CandidateList opportunityId={id} candidates={found.candidates} lists={choices.lists} canEdit={canEdit} />
    </>
  );
}
