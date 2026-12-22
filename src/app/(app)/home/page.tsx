import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { Card, CardBar } from '@/components/ui/card';
import { menuFor, openPages } from '@/config/modules';
import { myFlashUpdates } from '@/features/flash-updates/queries';
import { BoxWaiting } from '@/features/home/components/HomeBox';
import { ImpactCarousel } from '@/features/home/components/ImpactCarousel';
import { BOXES } from '@/features/home/components/ModuleBoxes';
import { ModuleTiles } from '@/features/home/components/ModuleTiles';
import { impactTotals, myModules } from '@/features/home/queries';
import { homePhotos } from '@/features/photos/queries';
import { getProfile, requireUser } from '@/lib/auth/user';
import { getPermissions } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import type { Locale } from '@/lib/i18n/config';
import { formatNumber } from '@/lib/i18n/format';
import { getActiveOrg } from '@/lib/org/active-org';

/**
 * Home ("/" on the app host): the impact of the NGO in pictures, then a box for each module the person has. Every box asks
 * the same function as the page of its module, so the numbers are the same.
 */
export default async function HomePage() {
  await requireUser('/');
  const me = await getActiveOrg();
  if (!me) redirect('/setup-org');
  const org = me.organization;
  const [t, tm, lang, profile, modules, permissions, updates, photos, totals] = await Promise.all([
    getTranslations('common.home'), getTranslations('common.nav'), getLocale(), getProfile(), myModules(me), getPermissions(org.id), myFlashUpdates(org.id), homePhotos(org.id), impactTotals(org.id),
  ]);
  const locale = lang as Locale;
  const open = openPages(permissions);
  const menu = menuFor(permissions);
  const boxes = BOXES.filter((b) => modules.includes(b.module) && b.needs.some((p) => open.has(p)));
  // Everyone may send expense claims, also people who cannot open the accounts.
  const tiles = modules.filter((m) => !boxes.some((b) => b.module === m)).flatMap((key) => {
    const href = menu.find((m) => m.id === key)?.pages?.[0]?.href ?? (key === 'finance' ? '/claims' : null);
    return href ? [{ key, href }] : [];
  });
  const today = new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { dateStyle: 'full', timeZone: 'Asia/Kolkata' }).format(new Date());
  const numbers = (['beneficiaries', 'services', 'programs'] as const).map((k) => ({ value: formatNumber(totals[k], locale), label: t(`totals.${k}`, { count: totals[k] }) }));
  const any = totals.beneficiaries + totals.services + totals.programs > 0;
  return (
    <>
      {(any || photos.length > 0) && <ImpactCarousel totals={any ? { ngo: org.name, numbers } : null} photos={photos} programLinks={hasPermission(permissions, 'program.program.view')} />}
      <div className="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
        <div>
          <p className="text-sm text-muted-foreground">{t('welcome', { name: profile?.full_name ?? '' })}</p>
          <h1 className="text-2xl font-bold">{t('glance', { ngo: org.name })}</h1>
        </div>
        <p className="text-sm text-muted-foreground">{today}</p>
      </div>
      <div className="flex flex-wrap items-stretch gap-3.5">
        {boxes.map(({ module, size, Box }) => (
          <Suspense key={module} fallback={<BoxWaiting size={size} />}>
            <Box org={org.id} title={tm(`${module}.title`)} open={open} />
          </Suspense>
        ))}
        {updates.length > 0 && (
          <Card className="min-w-full flex-1 sm:min-w-[290px]">
            <CardBar>{t('updates')}</CardBar>
            <ul className="flex flex-col divide-y divide-border">
              {updates.map((u) => (
                <li key={u.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="font-semibold">{u.name}</p>
                  <p className="text-sm break-words whitespace-pre-line text-muted-foreground">{u.description}</p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
      {tiles.length > 0 && <ModuleTiles modules={tiles} />}
      {!boxes.length && !tiles.length && <Card className="text-muted-foreground">{t('noModules')}</Card>}
    </>
  );
}
