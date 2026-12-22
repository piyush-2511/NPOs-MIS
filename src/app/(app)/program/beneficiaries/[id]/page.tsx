import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Details } from '@/components/patterns/SidePanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { BeneficiaryForm } from '@/features/beneficiary-file/components/BeneficiaryForm';
import { BankTab, ConsentsTab, ListTab, ProgramsTab, SingleTab, TrashButton } from '@/features/beneficiary-file/components/FileTabs';
import { assessmentsOf, goalSheetsOf, placementsOf, servicesOf } from '@/features/beneficiary-file/file-tabs';
import { bankDetails, beneficiaryChoices, beneficiaryFile, getBeneficiary } from '@/features/beneficiary-file/queries';
import { ageOf, fieldLabel } from '@/features/beneficiary-file/show';
import { donorsOfBeneficiary } from '@/features/donor-links/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { shownSections } from '@/lib/forms/flex-values';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatINR } from '@/lib/i18n/format';
import { listValues } from '@/lib/org/lists';
import { colleagues } from '@/lib/org/colleagues';
import { cn } from '@/lib/utils';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.ben'))('file') };
}

const FIXED = ['programs', 'services', 'assessments', 'goals', 'placements', 'sponsors', 'bank', 'consents', 'history'] as const;

export default async function BeneficiaryFilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, { tab = 'details' }] = await Promise.all([params, searchParams]);
  await requireUser(`/program/beneficiaries/${id}`);
  const me = await requirePermission('program.beneficiary.view');
  const locale = (await getLocale()) as Locale;
  const [ben, choices, file, edit, priv, seeServices, seeAssess, seePlacement, seeDonors, t, tc] = await Promise.all([
    getBeneficiary(me, id), beneficiaryChoices(me, locale), beneficiaryFile(id), can('program.beneficiary.edit'), can('program.beneficiary.private'),
    can('program.service.view'), can('program.assessment.view'), can('program.placement.view'), can('fundraising.donor.view'), getTranslations('work.ben'), getTranslations('admin'),
  ]);
  if (!ben) notFound();
  const row = ben;
  const { form, statuses, branches, programs } = choices;
  const today = todayIST();
  const canEdit = edit && !ben.trashed_at;
  const tabs = shownSections(form, 'tabs', ben.type_id).filter((s) => !s.isPrivate || priv);
  const fixed = FIXED.filter((k) => (k === 'services' ? seeServices : k === 'assessments' ? seeAssess : k === 'placements' ? seePlacement : k === 'sponsors' ? seeDonors : k === 'bank' ? priv : true));
  const nav = [{ key: 'details', label: t('details') }, ...tabs.map((s) => ({ key: s.key, label: s.name })), ...fixed.map((k) => ({ key: k, label: t(`tabs.${k}`) }))];
  const current = nav.some((n) => n.key === tab) ? tab : 'details';
  const status = statuses.find((s) => s.id === ben.status_id);
  const branchName = branches.find((b) => b.id === ben.branch_id)?.name;
  const age = ageOf(ben.data, today);
  const label = (key: string) => fieldLabel(form, key, ben.data[key]);

  async function body() {
    const section = tabs.find((s) => s.key === current);
    if (section) {
      const entries = file.entries.filter((e) => e.section_id === section.id);
      return section.storage === 'single'
        ? <SingleTab beneficiaryId={id} section={section} entry={entries[0]} canEdit={canEdit} />
        : <ListTab beneficiaryId={id} section={section} entries={entries} canEdit={canEdit} />;
    }
    switch (current) {
      case 'programs':
        return <ProgramsTab beneficiaryId={id} links={file.programs} programs={programs} canEdit={canEdit} today={today} />;
      case 'bank':
        return <BankTab beneficiaryId={id} bank={await bankDetails(id)} canEdit={canEdit} />;
      case 'consents':
        return <ConsentsTab beneficiaryId={id} consents={file.consents} canEdit={canEdit} today={today} />;
      case 'services': {
        const s = await servicesOf(id);
        return (
          <Card>
            <CardBar>{t('tabs.services')}{canEdit && <Button asChild size="sm" variant="quiet"><Link href={`/program/services/scheduled/new?beneficiary=${id}`} className="text-white no-underline">{t('schedule')}</Link></Button>}</CardBar>
            <PlainTable
              caption={t('tabs.services')} empty={t('noServices')} numbers={[5]}
              headers={[t('service'), t('serviceStatus'), t('start'), t('end'), t('provider'), t('contribution')]}
              rows={[
                ...s.planned.map((x) => ({ key: x.id, cells: [x.service?.name, <Badge key="s" tone={x.status === 'cancelled' ? 'neutral' : 'warn'}>{t(`scheduleStatus.${x.status}`)}</Badge>, formatDate(x.scheduled_on, locale), '', x.provider?.name ?? '', ''] })),
                ...s.given.map((x) => ({ key: x.id, cells: [x.service?.name, <Badge key="s" tone="ok">{t('scheduleStatus.availed')}</Badge>, formatDate(x.starts_on, locale), formatDate(x.ends_on, locale), x.provider?.name ?? '', formatINR(x.contribution, locale)] })),
              ]}
            />
          </Card>
        );
      }
      case 'assessments': {
        const rows = await assessmentsOf(id);
        return (
          <Card>
            <CardBar>{t('tabs.assessments')}{canEdit && <Button asChild size="sm" variant="quiet"><Link href={`/program/assessments/new?beneficiary=${id}`} className="text-white no-underline">{t('addAssessment')}</Link></Button>}</CardBar>
            <PlainTable caption={t('tabs.assessments')} empty={t('noAssessments')} headers={[t('template'), t('version'), t('assessedOn'), tc('actions')]}
              rows={rows.map((a) => ({ key: a.id, cells: [a.template?.name, a.template?.version, formatDate(a.assessed_on, locale), <Link key="v" href={`/program/assessments/${a.id}`}>{t('open')}</Link>] }))} />
          </Card>
        );
      }
      case 'goals': {
        const [rows, lists] = await Promise.all([goalSheetsOf(id), listValues(me.organization.id, ['goal_status'], locale)]);
        return (
          <Card>
            <CardBar>{t('tabs.goals')}{canEdit && <Button asChild size="sm" variant="quiet"><Link href={`/program/goal-sheets/new?beneficiary=${id}`} className="text-white no-underline">{t('addGoalSheet')}</Link></Button>}</CardBar>
            <PlainTable caption={t('tabs.goals')} empty={t('noGoals')} headers={[t('goalSheet'), t('start'), t('end'), t('status')]}
              rows={rows.map((g) => ({ key: g.id, cells: [<Link key="n" href={`/program/goal-sheets/${g.id}`}>{g.name}</Link>, formatDate(g.starts_on, locale), formatDate(g.ends_on, locale), lists.goal_status.find((s) => s.id === g.status_id)?.label] }))} />
          </Card>
        );
      }
      case 'placements': {
        const [rows, lists] = await Promise.all([placementsOf(id), listValues(me.organization.id, ['job_sector', 'selection_status', 'offer_status'], locale)]);
        const lv = (k: keyof typeof lists, v: string | null) => lists[k].find((x) => x.id === v)?.label ?? '';
        return (
          <Card>
            <CardBar>{t('tabs.placements')}</CardBar>
            <PlainTable caption={t('tabs.placements')} empty={t('noPlacements')}
              headers={[t('opportunity'), t('recruiter'), t('role'), t('sector'), t('selection'), t('offer')]}
              rows={rows.map((p) => ({ key: p.id, cells: [<Link key="o" href={`/program/placement/opportunities/${p.job?.id}`}>{p.job?.name}</Link>, p.job?.recruiter?.name, p.job?.role, lv('job_sector', p.job?.sector_id ?? null), lv('selection_status', p.selection_id), lv('offer_status', p.offer_id)] }))} />
          </Card>
        );
      }
      case 'sponsors': {
        const rows = await donorsOfBeneficiary(id);
        return (
          <Card>
            <CardBar>{t('tabs.sponsors')}</CardBar>
            <PlainTable caption={t('tabs.sponsors')} empty={t('noSponsors')} headers={[t('sponsor'), t('since'), t('note')]}
              rows={rows.map((l) => ({ key: l.donor_id, cells: [<Link key="d" href={`/fundraising/donors/${l.donor_id}`}>{[l.donor?.name, l.donor?.file_no].join(', ')}</Link>, formatDate(l.since, locale), l.note ?? ''] }))} />
          </Card>
        );
      }
      case 'history': {
        const people = await colleagues(me.organization.id);
        const who = (uid: string | null) => people.find((p) => p.userId === uid)?.name ?? '';
        const st = (sid: string) => statuses.find((s) => s.id === sid)?.label ?? '';
        const br = (bid: string) => branches.find((b) => b.id === bid)?.name ?? '';
        return (
          <>
            <Card>
              <CardBar>{t('statusHistory')}</CardBar>
              <PlainTable caption={t('statusHistory')} empty={t('noChanges')} headers={[t('changedOn'), t('from'), t('to'), t('reason'), t('changedBy')]}
                rows={file.statuses.map((c) => ({ key: c.id, cells: [formatDate(c.changed_on, locale), st(c.from_status_id), st(c.to_status_id), c.reason ?? '', who(c.created_by)] }))} />
            </Card>
            <Card>
              <CardBar>{t('locationHistory')}</CardBar>
              <PlainTable caption={t('locationHistory')} empty={t('noChanges')} headers={[t('changedOn'), t('from'), t('to'), t('reason'), t('changedBy')]}
                rows={file.moves.map((c) => ({ key: c.id, cells: [formatDate(c.changed_on, locale), br(c.from_branch_id), br(c.to_branch_id), c.reason ?? '', who(c.created_by)] }))} />
            </Card>
          </>
        );
      }
      default:
        return <BeneficiaryForm form={form} beneficiary={row} branchName={branchName} today={today} defaults={{}} />;
    }
  }

  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/beneficiaries' }]} title={t('file')} />
      <div className="grid items-start gap-3.5 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label={t('fileTabs')} className="overflow-hidden rounded-lg bg-card shadow-sm">
          <h2 className="bg-bar px-4 py-3 text-[15px] font-semibold text-white">{t('file')}</h2>
          <ul className="flex gap-1 overflow-x-auto p-2 lg:flex-col">
            {nav.map((n) => (
              <li key={n.key} className="shrink-0">
                <Link
                  href={`/program/beneficiaries/${id}?tab=${n.key}`} aria-current={n.key === current ? 'page' : undefined}
                  className={cn('block rounded-md px-3 py-2 text-sm no-underline hover:bg-muted', n.key === current ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground')}
                >
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex min-w-0 flex-col gap-3.5">
          <Card>
            <CardBar>{t('basic')}</CardBar>
            {ben.trashed_at && <p role="status" className="rounded-md bg-bad-bg px-3 py-2 text-sm text-bad-fg">{t('inTrashNote')}</p>}
            <div className="grid gap-4 sm:grid-cols-[96px_minmax(0,1fr)]">
              {ben.photo_file_id
                // eslint-disable-next-line @next/next/no-img-element -- a private file, opened through the app's own address
                ? <img src={`/api/files/${ben.photo_file_id}`} alt={t('photoOf', { name: ben.name })} className="size-24 rounded-md object-cover" />
                : <div className="grid size-24 place-items-center rounded-md bg-muted p-2 text-center text-xs text-muted-foreground">{t('noPhoto')}</div>}
              <div className="grid gap-x-8 gap-y-2 md:grid-cols-2">
                <Details items={[[t('name'), ben.name], [t('fileNo'), ben.file_no], [t('phone'), ben.phone], [t('type'), form.types.find((x) => x.id === ben.type_id)?.name], [t('age'), age === null ? null : t('years', { n: age })]]} />
                <Details items={[[t('status'), <Badge key="s" tone={status?.behaviour === 'closed' ? 'neutral' : 'ok'}>{status?.label}</Badge>], [t('branch'), branchName], [t('gender'), label('gender')], [t('population'), label('population')], [t('purpose'), label('purpose_of_visit')]]} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button asChild size="sm" variant="quiet"><Link href="/program/beneficiaries" className="no-underline">{t('backToSearch')}</Link></Button>
              <Button asChild size="sm" variant="quiet"><Link href={`/program/beneficiaries/${id}/profile`} className="no-underline">{t('profile')}</Link></Button>
              <Button asChild size="sm" variant="quiet"><Link href={`/program/beneficiaries/${id}?tab=history`} className="no-underline">{t('statusHistory')}</Link></Button>
              {edit && <TrashButton id={id} name={ben.name} trashed={!!ben.trashed_at} />}
            </div>
          </Card>
          {await body()}
        </div>
      </div>
    </>
  );
}
