import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { Details } from '@/components/patterns/SidePanel';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { BudgetBars } from '@/features/budgets/components/BudgetBars';
import { programMoney } from '@/features/budgets/queries';
import { PhotoGrid } from '@/features/photos/components/PhotoGrid';
import { newestPhotos } from '@/features/photos/queries';
import { getProgram, programChoices } from '@/features/program-list/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { listValues } from '@/lib/org/lists';
import { supabaseServer } from '@/lib/supabase/server';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('finance.programs'))('program') };
}

export default async function ProgramPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/program/programs/${id}`);
  const me = await requirePermission('program.program.view');
  const locale = (await getLocale()) as Locale;
  const supabase = await supabaseServer();
  const [program, choices, canEdit, seesMoney, numbers, photos, activities, t, tw, tp, tc] = await Promise.all([
    getProgram(me, id), programChoices(me, locale), can('program.program.edit'), can('finance.view'), supabase.rpc('program_numbers', { p_program: id }), newestPhotos(me.organization.id, 6, id), listValues(me.organization.id, ['photo_activity'], locale),
    getTranslations('finance.programs'), getTranslations('work.programWork'), getTranslations('mkt.dash'), getTranslations('admin'),
  ]);
  if (numbers.error) throw numbers.error;
  if (!program) notFound();
  const money = seesMoney ? (await programMoney(me.organization.id)).get(id) : undefined;
  const label = (list: { id: string; label?: string; name?: string }[], x: string) => { const v = list.find((i) => i.id === x); return v?.label ?? v?.name; };
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/programs' }]} title={program.name}>
        {canEdit && <Button asChild><Link href={`/program/programs/${id}/edit`} className="no-underline">{tc('edit')}</Link></Button>}
      </PageHead>
      <Card>
        <CardBar>{program.name}</CardBar>
        <Details
          items={[
            [t('theme'), label(choices.themes, program.theme_id)], [t('funder'), program.funder], [t('manager'), label(choices.people, program.manager_id)],
            [t('branch'), label(choices.branches, program.branch_id)], [t('status'), label(choices.statuses, program.status_id)],
            [t('dates'), program.ends_on ? t('fromTo', { from: formatDate(program.starts_on, locale), to: formatDate(program.ends_on, locale) }) : t('fromOn', { from: formatDate(program.starts_on, locale) })],
            [t('target'), program.target_beneficiaries === null ? null : formatNumber(program.target_beneficiaries, locale)], [t('description'), program.description && <span className="whitespace-pre-line">{program.description}</span>],
          ]}
        />
      </Card>
      <Card>
        <CardBar>{tw('title')}</CardBar>
        {/* Counted from what this person may see: a field worker sees the work of their own locations. */}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {(['beneficiaries', 'scheduled', 'availed', 'batches', 'camps', 'external'] as const).map((k) => {
            const n = numbers.data.find((x) => x.key === k)?.n ?? 0;
            const tile = (
              <>
                <span className="block text-2xl font-bold tabular-nums">{formatNumber(n, locale)}</span>
                <span className="text-sm text-muted-foreground">{tw(k)}</span>
                {k === 'beneficiaries' && program.target_beneficiaries ? <span className="block text-xs text-muted-foreground">{tw('ofTarget', { target: formatNumber(program.target_beneficiaries, locale) })}</span> : null}
              </>
            );
            return (
              <li key={k} className="rounded-lg border border-border p-3">
                {k === 'beneficiaries' ? <Link href={`/program/beneficiaries?f_program=${id}`} className="block text-foreground no-underline hover:underline">{tile}</Link> : tile}
              </li>
            );
          })}
        </ul>
      </Card>
      {photos.length > 0 && <Card><CardBar>{tp('newest')}</CardBar><PhotoGrid photos={photos} activities={activities.photo_activity} empty="" /></Card>}
      {money && (
        <Card>
          <CardBar>{t('moneyUsed')} <Button asChild size="sm" variant="quiet"><Link href={`/finance/budgets/${id}`} className="text-white no-underline">{t('utilisation')}</Link></Button></CardBar>
          <BudgetBars items={[{ id, name: program.name, spent: money.spent, budget: program.sanctioned_amount }]} />
        </Card>
      )}
    </>
  );
}
