import type { Metadata } from 'next';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { UploadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getPermissions, requirePermission } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { requireUser } from '@/lib/auth/user';
import { GALLERY_PAGE, galleryTree, listActivityTypes, listGallery, listThemes } from '@/features/field-media/queries';
import { GalleryTree } from '@/features/field-media/components/GalleryTree';
import { GalleryFilters } from '@/features/field-media/components/GalleryFilters';
import { PhotoGrid } from '@/features/field-media/components/PhotoGrid';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('media'))('gallery.title') };
}

const ID = /^[0-9a-f-]{36}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const KEYS = (v?: string) => (v ?? '').split(',').filter((k) => /^[a-z][a-z0-9_]{1,40}$/.test(k)).slice(0, 20);

export default async function GalleryPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('/media/gallery');
  const active = await requirePermission('media.view');
  const orgId = active.organization.id;
  const sp = await searchParams;
  const id = (k: string) => (sp[k] && ID.test(sp[k]!) ? sp[k] : undefined);
  const page = Math.max(1, Number(sp.page) || 1);
  const consent = ['yes', 'no', 'not_asked'].includes(sp.consent ?? '') ? (sp.consent as 'yes' | 'no' | 'not_asked') : undefined;
  const [tree, types, themes, { photos, total }, perms, t] = await Promise.all([
    galleryTree(orgId),
    listActivityTypes(orgId, true),
    listThemes(orgId, true),
    listGallery(orgId, {
      program: id('program'),
      district: id('district'),
      panchayat: id('panchayat'),
      village: id('village'),
      types: KEYS(sp.type),
      themes: KEYS(sp.theme),
      from: sp.from && DATE.test(sp.from) ? sp.from : undefined,
      to: sp.to && DATE.test(sp.to) ? sp.to : undefined,
      unused: sp.unused === '1',
      accepted: sp.accepted === '1',
      consent,
      page,
    }),
    getPermissions(orgId),
    getTranslations('media'),
  ]);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
          <h1 className="text-2xl font-bold">{t('gallery.title')}</h1>
          <p className="text-muted-foreground">{t('gallery.intro', { n: total })}</p>
        </div>
        {hasPermission(perms, 'media.upload') && (
          <Button asChild>
            <Link href="/media/upload" className="no-underline">
              <UploadIcon aria-hidden /> {t('upload.title')}
            </Link>
          </Button>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        <GalleryTree tree={tree} />
        <div className="flex min-w-0 flex-col gap-4">
          <GalleryFilters types={types} themes={themes} />
          <PhotoGrid photos={photos} types={types} page={page} hasMore={page * GALLERY_PAGE < total} />
        </div>
      </div>
    </>
  );
}
