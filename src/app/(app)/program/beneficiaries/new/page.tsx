import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { BeneficiaryForm } from '@/features/beneficiary-file/components/BeneficiaryForm';
import { beneficiaryChoices } from '@/features/beneficiary-file/queries';
import { requireUser } from '@/lib/auth/user';
import { requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { supabaseServer } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.ben'))('add') };
}

export default async function NewBeneficiaryPage() {
  await requireUser('/program/beneficiaries/new');
  const me = await requirePermission('program.beneficiary.add');
  const supabase = await supabaseServer();
  const [{ form, statuses, field }, t, tc, mine] = await Promise.all([
    beneficiaryChoices(me, await getLocale()), getTranslations('work.ben'), getTranslations('admin'),
    supabase.from('organization_members').select('main_branch_id').eq('id', me.memberId).maybeSingle(),
  ]);
  const today = todayIST();
  // Sensible starting values: today, the first open status, the person's own branch and the country if there is only one.
  const country = field('country')?.options.filter((o) => o.active);
  const defaults: Record<string, unknown> = {
    registered_on: today,
    status_id: statuses.find((s) => s.active && s.behaviour !== 'closed')?.id,
    branch_id: mine.data?.main_branch_id ?? undefined,
    manager_id: me.memberId,
    country: country?.length === 1 ? country[0]!.value : undefined,
  };
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/beneficiaries' }]} title={t('add')} />
      <BeneficiaryForm form={form} today={today} defaults={defaults} />
    </>
  );
}
