'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { action, type ActionContext } from '@/lib/actions/action';
import { tableFile, type TableCell } from '@/lib/export/table';
import type { Locale } from '@/lib/i18n/config';
import { localName } from '@/lib/i18n/label';
import { colleagues } from '@/lib/org/colleagues';
import { letterhead } from '@/lib/org/letterhead';
import { reportSchema, type ReportKey } from './schema';

type Filter = { from: string; to: string; branch: string | null };
type Built = { headers: string[]; rows: TableCell[][]; amounts?: number[] };
const day = (v: string | null | undefined) => (v ? new Date(`${v}T00:00:00Z`) : null);
const LIMIT = 20000;

/** Names for the ids a report shows, read once. */
async function names(ctx: ActionContext, locale: Locale) {
  const s = ctx.supabase;
  const org = ctx.orgId;
  const [values, branches, departments, services, providers, programs, people] = await Promise.all([
    s.from('lookup_values').select('id, key, label, label_hi, list:lookup_lists!inner(key)').eq('organization_id', org),
    s.from('branches').select('id, name').eq('organization_id', org),
    s.from('departments').select('id, name').eq('organization_id', org),
    s.from('services').select('id, name').eq('organization_id', org),
    s.from('service_providers').select('id, name').eq('organization_id', org),
    s.from('programs').select('id, name').eq('organization_id', org),
    colleagues(org),
  ]);
  for (const r of [values, branches, departments, services, providers, programs]) if (r.error) throw r.error;
  const map = (rows: { id: string; name: string }[]) => new Map(rows.map((r) => [r.id, r.name]));
  const byKey = new Map(values.data!.map((v) => [`${v.list.key}:${v.key}`, localName(locale, v.label, v.label_hi)]));
  const value = new Map(values.data!.map((v) => [v.id, localName(locale, v.label, v.label_hi)]));
  return {
    value: (id: string | null) => (id ? (value.get(id) ?? '') : ''),
    key: (list: string, k: unknown) => (typeof k === 'string' && k ? (byKey.get(`${list}:${k}`) ?? k) : ''),
    branch: map(branches.data!), department: map(departments.data!), service: map(services.data!), provider: map(providers.data!), program: map(programs.data!),
    person: new Map(people.map((p) => [p.memberId, p.name])),
  };
}

type Names = Awaited<ReturnType<typeof names>>;
type T = Awaited<ReturnType<typeof getTranslations<'work.report'>>>;
type Who = { beneficiary: { name: string; file_no: string } | null; batch: { name: string } | null };
const whoName = (r: Who) => r.beneficiary?.name ?? r.batch?.name ?? '';

async function build(report: ReportKey, f: Filter, ctx: ActionContext, n: Names, t: T): Promise<Built> {
  const s = ctx.supabase;
  const org = ctx.orgId;
  const nm = (m: Map<string, string>, id: string | null) => (id ? (m.get(id) ?? '') : '');
  switch (report) {
    case 'registrations': {
      let q = s.from('beneficiaries').select('file_no, name, type_id, branch_id, status_id, registered_on, phone, data, type:record_types(name)').eq('organization_id', org).is('trashed_at', null)
        .gte('registered_on', f.from).lte('registered_on', f.to);
      if (f.branch) q = q.eq('branch_id', f.branch);
      const { data, error } = await q.order('registered_on').limit(LIMIT);
      if (error) throw error;
      return {
        headers: [t('h.fileNo'), t('h.name'), t('h.type'), t('h.branch'), t('h.status'), t('h.registered'), t('h.phone'), t('h.gender'), t('h.dob'), t('h.purpose')],
        rows: data.map((b) => {
          const d = (b.data ?? {}) as Record<string, unknown>;
          return [b.file_no, b.name, (b.type as { name: string } | null)?.name ?? '', nm(n.branch, b.branch_id), n.value(b.status_id), day(b.registered_on), b.phone,
            n.key('gender', d.gender), day(typeof d.date_of_birth === 'string' ? d.date_of_birth : null), n.key('purpose_of_visit', d.purpose_of_visit)];
        }),
      };
    }
    case 'scheduled': {
      let q = s.from('service_schedules').select('scheduled_on, status, service_id, department_id, provider_id, branch_id, program_id, cost, beneficiary:beneficiaries(name, file_no), batch:batches(name)')
        .eq('organization_id', org).gte('scheduled_on', f.from).lte('scheduled_on', f.to);
      if (f.branch) q = q.eq('branch_id', f.branch);
      const { data, error } = await q.order('scheduled_on').limit(LIMIT);
      if (error) throw error;
      return {
        headers: [t('h.date'), t('h.for'), t('h.fileNo'), t('h.service'), t('h.department'), t('h.provider'), t('h.branch'), t('h.program'), t('h.status'), t('h.cost')], amounts: [9],
        rows: (data as unknown as (Who & Record<string, string | number | null>)[]).map((r) => [day(r.scheduled_on as string), whoName(r), r.beneficiary?.file_no ?? '', nm(n.service, r.service_id as string),
          nm(n.department, r.department_id as string | null), nm(n.provider, r.provider_id as string | null), nm(n.branch, r.branch_id as string), nm(n.program, r.program_id as string | null), t(`status.${r.status}`), Number(r.cost ?? 0)]),
      };
    }
    case 'availed':
    case 'availedByBeneficiary': {
      let q = s.from('service_deliveries').select('starts_on, ends_on, service_id, department_id, provider_id, branch_id, program_id, cost, outcome, receipt_no, beneficiary:beneficiaries(name, file_no), batch:batches(name)')
        .eq('organization_id', org).gte('starts_on', f.from).lte('starts_on', f.to);
      if (f.branch) q = q.eq('branch_id', f.branch);
      if (report === 'availedByBeneficiary') q = q.not('beneficiary_id', 'is', null);
      const { data, error } = await q.order('starts_on').limit(LIMIT);
      if (error) throw error;
      let rows = data as unknown as (Who & Record<string, string | number | null>)[];
      if (report === 'availedByBeneficiary') rows = rows.sort((a, b) => (a.beneficiary?.name ?? '').localeCompare(b.beneficiary?.name ?? ''));
      return {
        headers: [t('h.for'), t('h.fileNo'), t('h.start'), t('h.end'), t('h.service'), t('h.department'), t('h.provider'), t('h.branch'), t('h.program'), t('h.outcome'), t('h.receipt'), t('h.cost')], amounts: [11],
        rows: rows.map((r) => [whoName(r), r.beneficiary?.file_no ?? '', day(r.starts_on as string), day(r.ends_on as string | null), nm(n.service, r.service_id as string), nm(n.department, r.department_id as string | null),
          nm(n.provider, r.provider_id as string | null), nm(n.branch, r.branch_id as string), nm(n.program, r.program_id as string | null), r.outcome as string | null, r.receipt_no as string | null, Number(r.cost ?? 0)]),
      };
    }
    case 'departmentMonth': {
      let q = s.from('service_deliveries').select('starts_on, department_id').eq('organization_id', org).gte('starts_on', f.from).lte('starts_on', f.to);
      if (f.branch) q = q.eq('branch_id', f.branch);
      const { data, error } = await q.limit(100000);
      if (error) throw error;
      const months = [...new Set(data.map((r) => r.starts_on.slice(0, 7)))].sort();
      const by = new Map<string, Map<string, number>>();
      for (const r of data) {
        const d = r.department_id ?? '';
        if (!by.has(d)) by.set(d, new Map());
        const m = by.get(d)!;
        m.set(r.starts_on.slice(0, 7), (m.get(r.starts_on.slice(0, 7)) ?? 0) + 1);
      }
      return {
        headers: [t('h.department'), ...months, t('h.total')],
        rows: [...by.entries()].map(([d, m]) => [d ? nm(n.department, d) : t('noDepartment'), ...months.map((x) => m.get(x) ?? 0), [...m.values()].reduce((a, b) => a + b, 0)]),
      };
    }
    case 'batches': {
      let q = s.from('batches').select('name, branch_id, program_id, formed_on, closed_on, members:batch_members(joined_on, left_on, outcome, beneficiary:beneficiaries(name, file_no))')
        .eq('organization_id', org).gte('formed_on', f.from).lte('formed_on', f.to);
      if (f.branch) q = q.eq('branch_id', f.branch);
      const { data, error } = await q.order('formed_on').limit(LIMIT);
      if (error) throw error;
      type M = { joined_on: string; left_on: string | null; outcome: string | null; beneficiary: { name: string; file_no: string } | null };
      return {
        headers: [t('h.batch'), t('h.branch'), t('h.program'), t('h.formed'), t('h.closed'), t('h.name'), t('h.fileNo'), t('h.joined'), t('h.left'), t('h.outcome')],
        rows: data.flatMap((b) => {
          const head = [b.name, nm(n.branch, b.branch_id), nm(n.program, b.program_id), day(b.formed_on), day(b.closed_on)] as TableCell[];
          const ms = b.members as unknown as M[];
          return ms.length ? ms.map((m) => [...head, m.beneficiary?.name ?? '', m.beneficiary?.file_no ?? '', day(m.joined_on), day(m.left_on), m.outcome]) : [[...head, null, null, null, null, null]];
        }),
      };
    }
    case 'camps': {
      let q = s.from('camps').select('name, type_id, branch_id, department_id, provider_id, program_id, starts_on, ends_on, funder, members:camp_members(count)').eq('organization_id', org).gte('starts_on', f.from).lte('starts_on', f.to);
      if (f.branch) q = q.eq('branch_id', f.branch);
      const { data, error } = await q.order('starts_on').limit(LIMIT);
      if (error) throw error;
      return {
        headers: [t('h.camp'), t('h.type'), t('h.branch'), t('h.department'), t('h.provider'), t('h.program'), t('h.start'), t('h.end'), t('h.funder'), t('h.beneficiaries')],
        rows: data.map((c) => [c.name, n.value(c.type_id), nm(n.branch, c.branch_id), nm(n.department, c.department_id), nm(n.provider, c.provider_id), nm(n.program, c.program_id), day(c.starts_on), day(c.ends_on), c.funder,
          (c.members as unknown as { count: number }[])[0]?.count ?? 0]),
      };
    }
    case 'external': {
      let q = s.from('external_programs').select('name, category_id, branch_id, department_id, program_id, location, starts_on, ends_on, participants, trainer, contribution_cash, contribution_kind, outcome, follow_up')
        .eq('organization_id', org).gte('starts_on', f.from).lte('starts_on', f.to);
      if (f.branch) q = q.eq('branch_id', f.branch);
      const { data, error } = await q.order('starts_on').limit(LIMIT);
      if (error) throw error;
      return {
        headers: [t('h.name'), t('h.category'), t('h.branch'), t('h.department'), t('h.program'), t('h.location'), t('h.start'), t('h.end'), t('h.participants'), t('h.trainer'), t('h.cash'), t('h.kind'), t('h.outcome'), t('h.followUp')], amounts: [10],
        rows: data.map((x) => [x.name, n.value(x.category_id), nm(n.branch, x.branch_id), nm(n.department, x.department_id), nm(n.program, x.program_id), x.location, day(x.starts_on), day(x.ends_on), x.participants, x.trainer,
          Number(x.contribution_cash), x.contribution_kind, x.outcome, x.follow_up]),
      };
    }
    case 'goalSheets': {
      const q = s.from('goal_sheets').select('name, starts_on, ends_on, owner_id, status_id, beneficiary:beneficiaries!inner(name, file_no, branch_id), goals(sort, goal, measure, baseline, target, achieved)')
        .eq('organization_id', org).gte('starts_on', f.from).lte('starts_on', f.to);
      const { data, error } = await (f.branch ? q.eq('beneficiary.branch_id', f.branch) : q).order('starts_on').limit(LIMIT);
      if (error) throw error;
      type G = { sort: number; goal: string; measure: string | null; baseline: number | null; target: number | null; achieved: number | null };
      return {
        headers: [t('h.sheet'), t('h.name'), t('h.fileNo'), t('h.start'), t('h.end'), t('h.owner'), t('h.status'), t('h.goal'), t('h.measure'), t('h.baseline'), t('h.target'), t('h.achieved')],
        rows: data.flatMap((g) => {
          const b = g.beneficiary as unknown as { name: string; file_no: string };
          const head = [g.name, b.name, b.file_no, day(g.starts_on), day(g.ends_on), nm(n.person, g.owner_id), n.value(g.status_id)] as TableCell[];
          return (g.goals as unknown as G[]).sort((a, c) => a.sort - c.sort).map((x) => [...head, x.goal, x.measure, x.baseline, x.target, x.achieved]);
        }),
      };
    }
    case 'placements': {
      const q = s.from('placements').select('placed_on, salary, selection_id, offer_id, created_at, opportunity:job_opportunities(name, role, recruiter:recruiters(name)), beneficiary:beneficiaries!inner(name, file_no, branch_id)')
        .eq('organization_id', org).gte('created_at', `${f.from}T00:00:00+05:30`).lte('created_at', `${f.to}T23:59:59+05:30`);
      const { data, error } = await (f.branch ? q.eq('beneficiary.branch_id', f.branch) : q).order('created_at').limit(LIMIT);
      if (error) throw error;
      type P = { placed_on: string | null; salary: number | null; selection_id: string; offer_id: string | null; created_at: string;
        opportunity: { name: string; role: string; recruiter: { name: string } | null } | null; beneficiary: { name: string; file_no: string } };
      return {
        headers: [t('h.name'), t('h.fileNo'), t('h.opportunity'), t('h.role'), t('h.recruiter'), t('h.putForward'), t('h.selection'), t('h.offer'), t('h.placedOn'), t('h.salary')], amounts: [9],
        rows: (data as unknown as P[]).map((p) => [p.beneficiary.name, p.beneficiary.file_no, p.opportunity?.name ?? '', p.opportunity?.role ?? '', p.opportunity?.recruiter?.name ?? '',
          day(p.created_at.slice(0, 10)), n.value(p.selection_id), n.value(p.offer_id), day(p.placed_on), p.salary === null ? null : Number(p.salary)]),
      };
    }
  }
}

/** One of the Program reports for a period, as Excel or PDF. */
export const programReportAction = action({ permission: 'program.report.view', schema: reportSchema }, async ({ report, from, to, branch_id, format }, ctx) => {
  const locale = (await getLocale()) as Locale;
  const [n, t, head] = await Promise.all([names(ctx, locale), getTranslations('work.report'), letterhead(ctx.org)]);
  const built = await build(report, { from, to, branch: branch_id }, ctx, n, t);
  const lines = [t('periodLine', { from: from.split('-').reverse().join('/'), to: to.split('-').reverse().join('/') }), ...(branch_id ? [n.branch.get(branch_id) ?? ''] : [])];
  return tableFile({ title: t(`names.${report}`), fileName: `program-${report}`, format, locale, ...built, orgName: head.orgName, lines: [...head.lines, ...lines] });
});
