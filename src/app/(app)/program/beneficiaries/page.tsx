import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { SearchForm } from '@/components/patterns/SearchForm';
import { BeneficiaryList } from '@/features/beneficiary-file/components/BeneficiaryList';
import { BENEFICIARY_FILTERS, BENEFICIARY_SORTS, SEARCH_BY, beneficiaryChoices, listBeneficiaries } from '@/features/beneficiary-file/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import { parseListQuery } from '@/lib/views/filters';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.ben'))('title') };
}

type SP = Record<string, string | string[] | undefined>;

export default async function BeneficiariesPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireUser('/program/beneficiaries');
  const me = await requirePermission('program.beneficiary.view');
  const sp = await searchParams;
  const q = parseListQuery(sp, { filters: BENEFICIARY_FILTERS, sorts: BENEFICIARY_SORTS });
  const locale = await getLocale();
  const [{ form, statuses, branches, programs, field }, list, add, move, schedule, assess, report, t, tc] = await Promise.all([
    beneficiaryChoices(me, locale), listBeneficiaries(me, q), can('program.beneficiary.add'), can('program.beneficiary.move'),
    can('program.service.add'), can('program.assessment.add'), can('program.report.view'), getTranslations('work.ben'), getTranslations('admin'),
  ]);
  const options = (key: string) => (field(key)?.options ?? []).filter((o) => o.active).map((o) => ({ value: o.value, label: o.label }));
  const query = new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === 'string' ? [[k, v]] : []))).toString();
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')} />
      <SearchForm
        fields={[
          { param: 'f_by', label: t('searchBy'), type: 'select', options: SEARCH_BY.map((k) => ({ value: k, label: t(`by.${k}`) })) },
          { param: 'q', label: t('searchValue'), type: 'text' },
          { param: 'f_branch_id', label: t('branch'), type: 'select', options: branches.map((b) => ({ value: b.id, label: b.name })) },
          { param: 'f_type_id', label: t('type'), type: 'select', options: form.types.filter((x) => x.active).map((x) => ({ value: x.id, label: x.name })), advanced: true },
          { param: 'f_status_id', label: t('status'), type: 'select', options: statuses.map((s) => ({ value: s.id, label: s.label })), advanced: true },
          { param: 'f_gender', label: t('gender'), type: 'select', options: options('gender'), advanced: true },
          { param: 'f_purpose', label: t('purpose'), type: 'select', options: options('purpose_of_visit'), advanced: true },
          { param: 'f_population', label: t('population'), type: 'select', options: options('population'), advanced: true },
          { param: 'f_program', label: t('program'), type: 'select', options: programs.map((p) => ({ value: p.id, label: p.name })), advanced: true },
          { param: 'f_registered_from', label: t('registeredFrom'), type: 'date', advanced: true },
          { param: 'f_registered_to', label: t('registeredTo'), type: 'date', advanced: true },
          { param: 'f_mine', label: t('mine'), type: 'select', options: [{ value: '1', label: t('onlyMine') }], advanced: true },
          { param: 'f_trash', label: t('trash'), type: 'select', options: [{ value: '1', label: t('inTrash') }], advanced: true },
        ]}
      />
      <BeneficiaryList
        {...list} page={q.page} pageSize={q.size} sort={q.sort} choices={{ form, statuses, branches, programs }} today={todayIST()} query={query}
        can={{ add, move, schedule, assess, export: report }}
      />
    </>
  );
}
