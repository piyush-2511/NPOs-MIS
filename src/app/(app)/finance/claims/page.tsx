import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { ClaimsList } from '@/features/claims/components/ClaimsList';
import { PeopleToPay } from '@/features/claims/components/PeopleToPay';
import { StatusTabs } from '@/features/claims/components/StatusTabs';
import { claimCounts, listClaims, peopleToPay } from '@/features/claims/queries';
import { programNames } from '@/features/program-list/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { colleagues } from '@/lib/org/colleagues';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.claims'))('title') };
}

export default async function ClaimsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/finance/claims');
  const me = await requirePermission('finance.view');
  const org = me.organization.id;
  const q = parseListQuery(await searchParams, { filters: ['status', 'person_id', 'program_id'], sorts: [] });
  const [list, counts, toPay, people, programs, canPay, t, tf, tc] = await Promise.all([
    listClaims(me, q, 'all'), claimCounts(org), peopleToPay(org), colleagues(org), programNames(org), can('finance.claim.pay'), getTranslations('finance.claims'), getTranslations('finance'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tf('crumb') }]} title={t('title')}>
        <Button asChild><Link href="/claims/new" className="no-underline">{t('new')}</Link></Button>
      </PageHead>
      <SearchForm
        fields={[
          { param: 'q', label: t('claim'), type: 'text' },
          { param: 'f_person_id', label: t('claimedBy'), type: 'select', options: people.map((p) => ({ value: p.memberId, label: p.name })) },
          { param: 'f_program_id', label: t('program'), type: 'select', options: programs.map((p) => ({ value: p.id, label: p.name })) },
        ]}
      />
      <StatusTabs counts={counts} current={q.filters.status?.[0]} />
      <ClaimsList {...list} page={q.page} pageSize={q.size} withPerson />
      <Card>
        <CardBar>{t('peopleToPay')}</CardBar>
        <PeopleToPay rows={toPay} canPay={canPay} />
      </Card>
    </>
  );
}
