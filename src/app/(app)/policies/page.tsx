import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { MyPolicies } from '@/features/policies/components/PolicyViews';
import { myPolicies } from '@/features/policies/queries';
import { requireUser } from '@/lib/auth/user';
import { requireOrgModule } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('gov.mine'))('title') };
}

/** The policies of the NGO, for every user. No permission is needed. */
export default async function MyPoliciesPage() {
  await requireUser('/policies');
  const me = await requireOrgModule('governance');
  const [rows, t, tc] = await Promise.all([myPolicies(me.organization.id), getTranslations('gov.mine'), getTranslations('admin')]);
  return <><PageHead home={tc('home')} title={t('title')} intro={t('intro')} /><MyPolicies rows={rows} /></>;
}
