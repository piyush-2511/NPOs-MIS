import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { listThemes } from '@/features/field-media/queries';
import { ColouredListEditor } from '@/features/field-media/components/ThemePicker';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('media'))('lists.problemThemes.title') };
}

export default async function Page() {
  await requireUser('/admin/problem-themes');
  const active = await requirePermission('media.manage');
  const [items, t] = await Promise.all([listThemes(active.organization.id, true), getTranslations('media')]);
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('lists.crumb')}</p>
        <h1 className="text-2xl font-bold">{t('lists.problemThemes.title')}</h1>
        <p className="text-muted-foreground">{t('lists.problemThemes.intro')}</p>
      </div>
      <ColouredListEditor kind="theme" items={items} />
    </>
  );
}
