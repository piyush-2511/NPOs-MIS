import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { requireUser } from '@/lib/auth/user';
import { getActiveOrg } from '@/lib/org/active-org';
import { userNames } from '@/lib/org/people';
import { getPhoto, listActivityTypes, listThemes } from '@/features/field-media/queries';
import { PhotoDetail } from '@/features/field-media/components/PhotoDetail';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('media'))('detail.title') };
}

export default async function PhotoPage({ params }: Props) {
  const { id } = await params;
  const user = await requireUser(`/media/photos/${id}`);
  const active = await getActiveOrg();
  if (!active || !/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const orgId = active.organization.id;
  // RLS: uploaders see their own; others need media.view with the program in scope.
  const photo = await getPhoto(orgId, id);
  if (!photo) notFound();
  const [types, themes, names, t] = await Promise.all([listActivityTypes(orgId, true), listThemes(orgId, true), userNames([photo.uploadedBy]), getTranslations('media')]);
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">
          <Link href="/media/gallery">{t('gallery.title')}</Link>
        </p>
        <h1 className="text-2xl font-bold">{photo.report.placePath.split(' › ').slice(-2).join(' › ')}</h1>
      </div>
      <PhotoDetail photo={photo} types={types} themes={themes} uploader={names[photo.uploadedBy] ?? '—'} canEditOwn={photo.uploadedBy === user.id} />
    </>
  );
}
