import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { EmptyState } from '@/components/patterns/EmptyState';
import { requirePermission } from '@/lib/authz/can';
import { requireUser } from '@/lib/auth/user';
import { supabaseServer } from '@/lib/legacy/supabase';
import { todayIST } from '@/lib/dates';
import { programOptions } from '@/features/programs/queries';
import { homeState } from '@/features/places/queries';
import { listActivityTypes, listThemes, storageQuota } from '@/features/field-media/queries';
import { UploadPage } from '@/features/field-media/components/UploadPage';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('media'))('upload.title') };
}

export default async function MediaUploadPage() {
  await requireUser('/media/upload');
  const active = await requirePermission('media.upload');
  const orgId = active.organization.id;
  const supabase = await supabaseServer();
  const { data: org } = await supabase.from('organizations').select('state').eq('id', orgId).maybeSingle();
  const [programs, types, themes, state, quota, t] = await Promise.all([
    programOptions(orgId),
    listActivityTypes(orgId),
    listThemes(orgId),
    homeState(org?.state),
    storageQuota(orgId),
    getTranslations('media'),
  ]);
  return (
    <>
      <div className="mx-auto w-full max-w-xl">
        <p className="text-[13px] text-muted-foreground">{t('crumb')}</p>
        <h1 className="text-2xl font-bold">{t('upload.title')}</h1>
        <p className="text-muted-foreground">{t('upload.intro')}</p>
      </div>
      {programs.length === 0 ? (
        <EmptyState title={t('upload.noProgramsTitle')} body={t('upload.noProgramsBody')} />
      ) : (
        <UploadPage
          orgId={orgId}
          programs={programs.map((p) => ({ id: p.id, name: p.name }))}
          types={types}
          themes={themes}
          homeState={state}
          today={todayIST()}
          quota={quota}
        />
      )}
    </>
  );
}
