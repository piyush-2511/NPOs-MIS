import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Button } from '@/components/ui/button';
import { ClaimsList } from '@/features/claims/components/ClaimsList';
import { claimRules, listClaims } from '@/features/claims/queries';
import { requireUser } from '@/lib/auth/user';
import { requireOrgModule } from '@/lib/authz/can';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.claims'))('mine') };
}

/** For everyone, also without the Finance module: their own claims and, for the claim supervisor, what waits for them. */
export default async function MyClaimsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireUser('/claims');
  const me = await requireOrgModule('finance');
  const q = parseListQuery(await searchParams, { filters: [], sorts: [] });
  const [mine, rules, t, tc] = await Promise.all([listClaims(me, q, 'mine'), claimRules(me.organization.id), getTranslations('finance.claims'), getTranslations('admin')]);
  const waiting = rules.i_supervise ? await listClaims(me, { ...q, page: 1, size: 100 }, 'supervise') : null;
  return (
    <>
      <PageHead home={tc('home')} title={t('mine')}>
        <Button asChild><Link href="/claims/new" className="no-underline">{t('new')}</Link></Button>
      </PageHead>
      {waiting && waiting.rows.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-bold">{t('waitingForYou')}</h2>
          <ClaimsList {...waiting} page={1} pageSize={100} paged={false} withPerson />
          <h2 className="mt-3 text-lg font-bold">{t('mine')}</h2>
        </section>
      )}
      <ClaimsList {...mine} page={q.page} pageSize={q.size} empty={t('noClaims')} />
    </>
  );
}
