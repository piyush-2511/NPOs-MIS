import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card, CardBar } from '@/components/ui/card';
import { menuFor } from '@/config/modules';
import { myFlashUpdates } from '@/features/flash-updates/queries';
import { HomeCarousel } from '@/features/home/components/HomeCarousel';
import { ModuleTiles } from '@/features/home/components/ModuleTiles';
import { myModules } from '@/features/home/queries';
import { homePhotos } from '@/features/photos/queries';
import { getProfile, requireUser } from '@/lib/auth/user';
import { getPermissions } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { getActiveOrg } from '@/lib/org/active-org';

/** Home ("/" on the app host): a greeting, the person's modules and today's updates. Phase 9 replaces it with the full design. */
export default async function HomePage() {
  await requireUser('/');
  const me = await getActiveOrg();
  if (!me) redirect('/setup-org');
  const org = me.organization;
  const [t, locale, profile, modules, permissions, updates, photos] = await Promise.all([
    getTranslations('common.home'), getLocale(), getProfile(), myModules(me), getPermissions(org.id), myFlashUpdates(org.id), homePhotos(org.id),
  ]);
  const menu = menuFor(permissions);
  const today = new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'full', timeZone: 'Asia/Kolkata' }).format(new Date());
  return (
    <>
      <div className="flex flex-col gap-1 rounded-lg bg-bar px-5 py-6 text-white shadow-sm sm:px-7">
        <p className="text-sm text-white/80">{today}</p>
        <h1 className="text-2xl font-bold">{t('welcome', { name: profile?.full_name ?? '' })}</h1>
        <p className="text-white/90">{org.name}</p>
      </div>
      {photos.length > 0 && <HomeCarousel photos={photos} programLinks={hasPermission(permissions, 'program.program.view')} />}
      <h2 className="mt-1 text-lg font-bold">{t('modules')}</h2>
      {modules.length ? (
        <ModuleTiles modules={modules.map((key) => ({ key, href: menu.find((m) => m.id === key)?.pages?.[0]?.href }))} />
      ) : (
        <Card className="text-muted-foreground">{t('noModules')}</Card>
      )}
      {updates.length > 0 && (
        <Card>
          <CardBar>{t('updates')}</CardBar>
          <ul className="flex flex-col divide-y divide-border">
            {updates.map((u) => (
              <li key={u.id} className="py-3 first:pt-0 last:pb-0">
                <p className="font-semibold">{u.name}</p>
                <p className="whitespace-pre-line break-words text-sm text-muted-foreground">{u.description}</p>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
