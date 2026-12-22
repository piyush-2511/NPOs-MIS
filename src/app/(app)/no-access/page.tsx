import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { requireUser } from '@/lib/auth/user';
import { getActiveOrg } from '@/lib/org/active-org';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('admin.noAccess'))('title') };
}

/** Shown when someone opens a page of a module, or with a permission, that they do not have. */
export default async function NoAccessPage({ searchParams }: { searchParams: Promise<{ module?: string }> }) {
  await requireUser('/');
  const [active, t, { module }] = await Promise.all([getActiveOrg(), getTranslations('admin'), searchParams]);
  const name = module && t.has(`staff.module.${module}`) ? t(`staff.module.${module}`) : null;
  const hasModule = !!module && (active?.role.fullAccess || active?.modules.includes(module));
  return (
    <Card className="flex max-w-xl flex-col items-start gap-3">
      <h1 className="text-xl font-bold">{name && !hasModule ? t('noAccess.module', { module: name }) : t('noAccess.title')}</h1>
      <p className="text-muted-foreground">{name && !hasModule ? t('noAccess.moduleHelp') : t('noAccess.roleHelp')}</p>
      <Button asChild variant="outline"><Link href="/">{t('noAccess.home')}</Link></Button>
    </Card>
  );
}
