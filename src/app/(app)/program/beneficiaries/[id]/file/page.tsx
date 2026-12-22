import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { getPermissions, requirePermission } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { requireUser } from '@/lib/auth/user';
import { supabaseServer } from '@/lib/legacy/supabase';
import { getBeneficiary, getSections } from '@/features/beneficiaries/queries';
import { serviceOptions } from '@/features/services/queries';
import { BeneficiaryFile } from '@/features/beneficiaries/components/BeneficiaryFile';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('program'))('file.title') };
}

export default async function BeneficiaryFilePage({ params }: Props) {
  const { id } = await params;
  await requireUser(`/program/beneficiaries/${id}/file`);
  const active = await requirePermission('program.beneficiary.view');
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const orgId = active.organization.id;
  const b = await getBeneficiary(orgId, id);
  if (!b) notFound();
  const supabase = await supabaseServer();
  const [sections, perms, options, t, { data: religions }, { data: languages }] = await Promise.all([
    getSections(id),
    getPermissions(orgId),
    serviceOptions(orgId),
    getTranslations('program'),
    supabase.rpc('lookup_list', { p_org: orgId, p_list: 'religions' }),
    supabase.rpc('lookup_list', { p_org: orgId, p_list: 'languages' }),
  ]);
  const opt = (rows: { value_key: string; label_en: string; label_hi: string | null }[] | null) =>
    (rows ?? []).map((r) => ({ key: r.value_key, en: r.label_en, hi: r.label_hi }));
  return (
    <>
      <div>
        <p className="text-[13px] text-muted-foreground">
          <Link href={`/program/beneficiaries/${id}`}>{b.fullName}</Link> · <span className="font-mono">{b.code}</span>
        </p>
        <h1 className="text-2xl font-bold">{t('file.title')}</h1>
        <p className="text-muted-foreground">{t('file.intro')}</p>
      </div>
      <BeneficiaryFile
        beneficiaryId={id}
        sections={sections}
        canEdit={hasPermission(perms, 'program.beneficiary.update')}
        canSensitive={hasPermission(perms, 'pii.medical.view')}
        canBank={hasPermission(perms, 'pii.bank.reveal')}
        lists={{ religions: opt(religions), languages: opt(languages) }}
        services={options.services.map((s) => ({ id: s.id, label: s.nameEn }))}
      />
    </>
  );
}
