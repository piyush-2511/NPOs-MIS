import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Details } from '@/components/patterns/SidePanel';
import { Card, CardBar } from '@/components/ui/card';
import { ClaimBills } from '@/features/claims/components/ClaimBills';
import { ClaimButtons } from '@/features/claims/components/ClaimButtons';
import { ClaimStatus } from '@/features/claims/components/ClaimStatus';
import { ClaimSteps } from '@/features/claims/components/ClaimSteps';
import { getClaim } from '@/features/claims/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requireOrgModule } from '@/lib/authz/can';
import { rupees } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.claims'))('claim') };
}

/** Opens for the person who claims, the claim supervisor and Finance. The database hides it from everyone else. */
export default async function ClaimPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/claims/${id}`);
  const me = await requireOrgModule('finance');
  const locale = (await getLocale()) as Locale;
  const [c, finance, t, tf, tc] = await Promise.all([getClaim(me, id, locale), can('finance.view'), getTranslations('finance.claims'), getTranslations('finance'), getTranslations('admin')]);
  if (!c) notFound();
  const trail = finance ? [{ label: tf('crumb') }, { label: t('title'), href: '/finance/claims' }] : [{ label: t('mine'), href: '/claims' }];
  const waits = c.can.approve || c.can.pay ? null : c.status === 'supervisor' ? t('waitingFor', { name: c.rules.supervisor ?? '—' }) : c.status === 'approval' ? t('waitingAdmin') : c.status === 'payment' ? t('waitingPayment') : null;
  return (
    <>
      <PageHead home={tc('home')} trail={trail} title={c.number} />
      <Card>
        <CardBar>{[c.number, c.person].join(', ')}</CardBar>
        <Details
          items={[
            [t('status'), <ClaimStatus key="s" status={c.status} />], [t('purpose'), c.purpose], [t('program'), c.program ?? t('noProgram')], [t('date'), formatDate(c.submitted_on, locale)],
            [t('total'), rupees(c.total, locale)], [t('remarks'), c.remarks],
          ]}
        />
        {c.status !== 'returned' && <ClaimSteps status={c.status} adminAbove={rupees(c.rules.admin_above, locale)} withSupervisor={!!c.rules.supervisor || c.status === 'supervisor'} />}
        {waits && <p className="mt-3 text-sm text-muted-foreground">{waits}</p>}
      </Card>
      <Card>
        <CardBar>{t('bills')}</CardBar>
        <ClaimBills claimId={id} bills={c.bills} canUndo={c.can.undoPayment} />
        <ClaimButtons claim={{ id, number: c.number, total: c.total, person_id: c.person_id, can: c.can, bills: c.bills.map((b) => ({ id: b.id, category: b.category, amount: b.amount, position: b.position })) }} />
      </Card>
      <Card>
        <CardBar>{t('history')}</CardBar>
        <ol className="flex flex-col divide-y divide-border text-sm">
          {c.steps.map((s) => (
            <li key={s.id} className="py-2.5 first:pt-0 last:pb-0">
              <p className="font-medium">{t(`steps.${s.step}`)}{s.amount !== null && <span className="font-mono"> {rupees(s.amount, locale)}</span>}</p>
              <p className="text-muted-foreground">{t('pdf.byOn', { name: s.by ?? '—', date: formatDate(s.at, locale) })}</p>
              {s.note && <p className="whitespace-pre-line break-words">{s.note}</p>}
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
