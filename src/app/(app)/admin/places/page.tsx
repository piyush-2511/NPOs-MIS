import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { PlaceList } from '@/features/place-list/components/PlaceList';
import { placeChain, placesUnder } from '@/features/place-list/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.places'))('title') };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The NGO's own list of places: states come ready, the rest the NGO adds where it works. */
export default async function PlacesPage({ searchParams }: { searchParams: Promise<{ parent?: string; q?: string }> }) {
  await requireUser('/admin/places');
  const me = await requirePermission('admin.places');
  const sp = await searchParams;
  const parent = sp.parent && UUID.test(sp.parent) ? sp.parent : null;
  const q = (sp.q ?? '').slice(0, 100);
  const [chain, places, t, tc] = await Promise.all([
    placeChain(me.organization.id, parent), placesUnder(me.organization.id, parent, q), getTranslations('work.places'), getTranslations('admin'),
  ]);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: tc('crumb') }]} title={t('title')} intro={t('intro')} />
      <SearchForm fields={[{ param: 'q', label: t('search'), type: 'text' }]} />
      <PlaceList chain={chain} places={places} searching={!!q.trim()} canEdit />
    </>
  );
}
