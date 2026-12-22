import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { CheckIcon } from 'lucide-react';
import { getLocale, getTranslations } from 'next-intl/server';
import { publicEnv } from '@/config/env';
import { PageHead } from '@/components/patterns/PageHead';
import { Card, CardBar } from '@/components/ui/card';
import { EmployeeTab, LoginBox, PayTab, PrivateTab } from '@/features/employees/components/EmployeeTabs';
import { employeeChoices, employeeEntries, employeeLogin, employeeNames, employeePay, employeePrivate, getEmployee, missingPapers } from '@/features/employees/queries';
import { FinishBox, JobStep, NextStep, PersonStep, PoliciesStep } from '@/features/inductions/components/InductionViews';
import { getInduction } from '@/features/inductions/queries';
import { staffPage } from '@/features/staff/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { shownSections } from '@/lib/forms/flex-values';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('hr.ind'))('one') };
}

const STEPS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export default async function InductionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ step?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  await requireUser(`/hr/inductions/${id}`);
  const me = await requirePermission('hr.employee.view');
  const org = me.organization.id;
  const [e, found, choices, canEdit, priv, seePay, editPay, users, t, tc] = await Promise.all([
    getEmployee(org, id), getInduction(id), employeeChoices(org, await getLocale()), can('hr.employee.edit'), can('hr.employee.private'), can('hr.pay.view'), can('hr.pay.edit'), can('admin.users'), getTranslations('hr.ind'), getTranslations('admin'),
  ]);
  if (!e || !found) notFound();
  if (e.code) redirect(`/hr/employees/${id}?tab=induction`);
  const induction = found;
  const [entries, bank, pay, missing] = await Promise.all([employeeEntries(id), priv ? employeePrivate(id) : null, seePay ? employeePay(id) : [], missingPapers(org)]);

  const main = shownSections(choices.form, 'main', e.type_id);
  const tabs = shownSections(choices.form, 'tabs', e.type_id);
  const first = main.filter((s) => s.key === 'personal_details');
  const pages: Record<number, typeof main> = {
    1: first.length ? first : main.slice(0, 1), 2: first.length ? main.filter((s) => s.key !== 'personal_details') : main.slice(1),
    6: tabs.filter((s) => s.key === 'family'), 7: tabs.filter((s) => !['family', 'papers', 'notes'].includes(s.key)), 8: tabs.filter((s) => s.key === 'papers'),
  };
  // A tab that is filled in once and has needed fields must have been saved.
  const filled = (step: number) => pages[step]!.filter((s) => s.storage === 'single' && s.fields.some((f) => f.required)).every((s) => entries.some((x) => x.section_id === s.id));
  const ticked = (n: number) => induction.done.includes(n);
  const hidden = (step: number) => pages[step]!.some((s) => s.isPrivate) && !priv;
  const unpaid = e.pay_basis === 'unpaid';
  const complete: Record<number, boolean> = {
    1: ticked(1), 2: ticked(2), 3: !!e.designation_id && !!e.department_id,
    4: unpaid || (seePay ? pay.length > 0 : ticked(4)), 5: unpaid || (priv ? !!bank?.account_last4 : ticked(5)),
    6: ticked(6) && (hidden(6) || filled(6)), 7: ticked(7) && (hidden(7) || filled(7)), 8: !missing.has(id),
    9: choices.lists.staff_policy.filter((p) => p.active).every((p) => induction.policies.includes(p.id)),
  };
  const wanted = Number(sp.step);
  const step = STEPS.find((n) => n === wanted) ?? STEPS.find((n) => !complete[n]) ?? 9;
  const noRight = <Card className="space-y-3"><CardBar>{t(`steps.${step}`)}</CardBar><p className="text-sm text-muted-foreground">{t('noRight')}</p></Card>;
  const next = (satisfied: boolean, note: string) => canEdit && <NextStep id={id} step={step} satisfied={satisfied} note={note} />;

  async function body() {
    switch (step) {
      case 1:
      case 2:
        return <PersonStep key={step} employee={e!} step={step} sections={pages[step]!} readOnly={!canEdit} />;
      case 3:
        return <JobStep employee={e!} choices={choices} names={await employeeNames(org)} today={todayIST()} readOnly={!canEdit} />;
      case 4:
        return <>{seePay ? <PayTab employeeId={id} rows={pay} canEdit={editPay} startMonth={e!.joined_on.slice(0, 7)} /> : noRight}{next(complete[4]!, t('needPay'))}</>;
      case 5:
        return <>{priv ? <PrivateTab employeeId={id} data={bank} canEdit={canEdit} name={e!.name} /> : noRight}{next(complete[5]!, t('needBank'))}</>;
      case 6:
      case 7:
      case 8: {
        const shown = pages[step]!.filter((s) => !s.isPrivate || priv);
        return (
          <>
            {step === 8 && missing.has(id) && <p role="status" className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">{t('papersNeeded', { list: missing.get(id)!.map((m) => choices.lists.staff_document.find((d) => d.id === m)?.label).join(', ') })}</p>}
            {shown.length ? shown.map((s) => <EmployeeTab key={s.id} employeeId={id} section={s} entries={entries.filter((x) => x.section_id === s.id)} canEdit={canEdit} />) : hidden(step) ? noRight : null}
            {next(step === 8 ? complete[8]! : hidden(step) ? ticked(step) : filled(step), step === 8 ? t('needPapers') : t('needForm'))}
          </>
        );
      }
      default: {
        const [login, staff] = await Promise.all([employeeLogin(org, e!), users && !e!.member_id ? staffPage(me) : null]);
        return (
          <>
            <PoliciesStep id={id} policies={choices.lists.staff_policy.filter((p) => p.active)} accepted={induction.policies} readOnly={!canEdit} />
            <LoginBox employee={{ id, name: e!.name, email: e!.email }} login={login} canEdit={canEdit} options={staff?.options ?? null} loginUrl={`${publicEnv.NEXT_PUBLIC_APP_URL}/login`} />
            {canEdit && <FinishBox id={id} name={e!.name} open={STEPS.filter((n) => !complete[n])} />}
          </>
        );
      }
    }
  }

  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/hr/inductions' }]} title={t('of', { name: e.name })} />
      <div className="grid items-start gap-3.5 lg:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label={t('stepsLabel')} className="overflow-hidden rounded-lg bg-card shadow-sm">
          <h2 className="bg-bar px-4 py-3 text-[15px] font-semibold text-white">{t('stepsLabel')}</h2>
          <ol className="flex gap-1 overflow-x-auto p-2 lg:flex-col">
            {STEPS.map((n) => (
              <li key={n} className="shrink-0">
                <Link href={`/hr/inductions/${id}?step=${n}`} aria-current={n === step ? 'step' : undefined} className={cn('flex items-center gap-2 rounded-md px-3 py-2 text-sm no-underline hover:bg-muted', n === step ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground')}>
                  <span className={cn('grid size-5 shrink-0 place-items-center rounded-full text-xs', complete[n] ? 'bg-ok-bg text-ok-fg' : 'border border-border')}>{complete[n] ? <CheckIcon className="size-3.5" aria-label={t('done')} /> : n}</span>
                  {t(`steps.${n}`)}
                </Link>
              </li>
            ))}
          </ol>
        </nav>
        <div className="flex min-w-0 flex-col gap-3.5">{await body()}</div>
      </div>
    </>
  );
}
