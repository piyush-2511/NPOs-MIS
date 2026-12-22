import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { userNames } from '@/lib/org/people';
import { listOwnPlaces, listSuggestions } from '@/features/places/queries';
import { PlacesAdmin } from '@/features/places/components/PlacesAdmin';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('places'))('admin.title') };
}

export default async function PlacesAdminPage() {
  await requireUser('/admin/places');
  const active = await requirePermission('places.manage');
  const orgId = active.organization.id;
  const [suggestions, own, t] = await Promise.all([listSuggestions(orgId), listOwnPlaces(orgId), getTranslations('places')]);
  const names = await userNames(suggestions.map((s) => s.createdBy ?? ''));
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('admin.crumb')}</p>
        <h1 className="text-2xl font-bold">{t('admin.title')}</h1>
        <p className="text-muted-foreground">{t('admin.intro')}</p>
      </div>
      <PlacesAdmin suggestions={suggestions} own={own} names={names} />
    </>
  );
}
