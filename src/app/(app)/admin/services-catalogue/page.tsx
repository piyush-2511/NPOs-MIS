import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { programOptions } from '@/features/programs/queries';
import { listCatalogue } from '@/features/services/queries';
import { CatalogueEditor } from '@/features/services/components/CatalogueEditor';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('catalogue.title') };
}

export default async function ServicesCataloguePage() {
  await requireUser('/admin/services-catalogue');
  const active = await requirePermission('program.catalogue.manage');
  const orgId = active.organization.id;
  const [rows, programs, t] = await Promise.all([listCatalogue(orgId), programOptions(orgId, true), getTranslations('program')]);
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">{t('catalogue.crumb')}</p>
        <h1 className="text-2xl font-bold">{t('catalogue.title')}</h1>
        <p className="text-muted-foreground">{t('catalogue.intro')}</p>
      </div>
      <CatalogueEditor rows={rows} programs={programs.map((p) => ({ id: p.id, name: p.name }))} />
    </>
  );
}
