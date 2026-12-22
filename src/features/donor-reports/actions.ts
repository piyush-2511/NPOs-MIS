'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { action, type ActionContext } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { hasPermission } from '@/lib/authz/permissions';
import { decryptSecret } from '@/lib/crypto/encrypt';
import { tableFile, type TableCell } from '@/lib/export/table';
import type { Locale } from '@/lib/i18n/config';
import { localName } from '@/lib/i18n/label';
import { letterhead } from '@/lib/org/letterhead';
import type { ReceiptFacts } from '@/lib/pdf/templates/DonationReceipt';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { allRows } from '@/lib/supabase/all-rows';
import { donorReportSchema, type DonorReport } from './schema';

type Input = { from: string; to: string; type: string | null; above: number };
type Built = { headers: string[]; rows: TableCell[][]; amounts?: number[] };
type T = Awaited<ReturnType<typeof getTranslations<'fund.report'>>>;
const day = (v: string | null | undefined) => (v ? new Date(`${v}T00:00:00Z`) : null);
const text = (v: unknown) => (typeof v === 'string' ? v : '');

/** The NGO's own words for ids and keys, read once. */
async function words(ctx: ActionContext, locale: Locale) {
  const s = ctx.supabase;
  const [values, types] = await Promise.all([
    allRows(s.from('lookup_values').select('id, key, label, label_hi, list:lookup_lists!inner(key)').eq('organization_id', ctx.orgId).order('id')),
    s.from('record_types').select('id, name, name_hi').eq('organization_id', ctx.orgId).eq('entity', 'donor'),
  ]);
  if (types.error) throw types.error;
  const byId = new Map(values.map((v) => [v.id, localName(locale, v.label, v.label_hi)]));
  const byKey = new Map(values.map((v) => [`${v.list.key}:${v.key}`, localName(locale, v.label, v.label_hi)]));
  const type = new Map(types.data.map((t) => [t.id, localName(locale, t.name, t.name_hi)]));
  return { value: (id: string | null) => (id ? (byId.get(id) ?? '') : ''), key: (list: string, k: unknown) => (text(k) ? (byKey.get(`${list}:${text(k)}`) ?? text(k)) : ''), type: (id: string) => type.get(id) ?? '' };
}
type Words = Awaited<ReturnType<typeof words>>;

async function build(report: DonorReport, f: Input, ctx: ActionContext, w: Words, t: T): Promise<Built> {
  const s = ctx.supabase;
  const org = ctx.orgId;
  const address = (d: Record<string, unknown>) => [d.address_first_line, d.address_second_line, d.city_or_taluk, d.district, w.key('state', d.state), d.pin_code, w.key('donor_country', d.country)].map((x) => text(x)).filter(Boolean).join(', ');
  switch (report) {
    case 'registrations':
    case 'contacts': {
      let q = s.from('donors').select('id, file_no, name, type_id, registered_on, status_id, tax_status_id, phone, email, data').eq('organization_id', org).is('trashed_at', null).gte('registered_on', f.from).lte('registered_on', f.to);
      if (f.type) q = q.eq('type_id', f.type);
      const rows = (await allRows(q.order('registered_on').order('id'))).map((d) => ({ ...d, data: (d.data ?? {}) as Record<string, unknown> }));
      if (report === 'contacts') {
        return { headers: [t('h.fileNo'), t('h.name'), t('h.phone'), t('h.email'), t('h.address'), t('h.person')], rows: rows.map((d) => [d.file_no, d.name, d.phone, d.email, address(d.data), [d.data.contact_person, d.data.contact_phone].map(text).filter(Boolean).join(', ')]) };
      }
      return {
        headers: [t('h.fileNo'), t('h.name'), t('h.type'), t('h.registered'), t('h.status'), t('h.taxStatus'), t('h.category'), t('h.source'), t('h.city')],
        rows: rows.map((d) => [d.file_no, d.name, w.type(d.type_id), day(d.registered_on), w.value(d.status_id), w.value(d.tax_status_id), w.key('donor_category', d.data.category), w.key('donor_source', d.data.source), text(d.data.city_or_taluk)]),
      };
    }
    case 'above': {
      const [totals, donors] = await Promise.all([
        allRows(s.rpc('donor_totals', { p_org: org, p_from: f.from, p_to: f.to, p_above: f.above }).order('total', { ascending: false }).order('donor_id')),
        allRows(s.from('donors').select('id, file_no, name, type_id, phone, email').eq('organization_id', org).order('id')),
      ]);
      const by = new Map(donors.map((d) => [d.id, d]));
      return {
        headers: [t('h.fileNo'), t('h.name'), t('h.type'), t('h.phone'), t('h.email'), t('h.gifts'), t('h.last'), t('h.total')], amounts: [7],
        rows: totals.flatMap((x) => { const d = by.get(x.donor_id); return d && (!f.type || d.type_id === f.type) ? [[d.file_no, d.name, w.type(d.type_id), d.phone, d.email, Number(x.n), day(x.last_on), Number(x.total)] as TableCell[]] : []; }),
      };
    }
    case 'donations':
    case 'byPlan': {
      let q = s.from('donations').select('id, donated_on, currency, amount, amount_inr, method_id, reference, plan_id, purpose_id, category_id, status_id, status:lookup_values!donations_organization_id_status_id_fkey(behaviour), donor:donors!inner(name, file_no, type_id), receipts:donation_receipts(number, cancelled_at)')
        .eq('organization_id', org).gte('donated_on', f.from).lte('donated_on', f.to);
      if (f.type) q = q.eq('donor.type_id', f.type);
      const rows = await allRows(q.order('donated_on').order('id'));
      if (report === 'byPlan') {
        const by = new Map<string, { n: number; paise: number }>();
        for (const d of rows) if (d.status?.behaviour === 'received') { const x = by.get(d.plan_id) ?? { n: 0, paise: 0 }; by.set(d.plan_id, { n: x.n + 1, paise: x.paise + Math.round(Number(d.amount_inr) * 100) }); }
        return { headers: [t('h.plan'), t('h.gifts'), t('h.total')], amounts: [2], rows: [...by].sort((a, b) => b[1].paise - a[1].paise).map(([k, x]) => [w.value(k), x.n, x.paise / 100]) };
      }
      return {
        headers: [t('h.date'), t('h.name'), t('h.fileNo'), t('h.method'), t('h.reference'), t('h.currency'), t('h.given'), t('h.category'), t('h.plan'), t('h.purpose'), t('h.receipt'), t('h.status'), t('h.amount')], amounts: [6, 12],
        rows: rows.map((d) => [day(d.donated_on), d.donor.name, d.donor.file_no, w.value(d.method_id), d.reference, d.currency, Number(d.amount), w.value(d.category_id), w.value(d.plan_id), w.value(d.purpose_id), d.receipts.find((r) => !r.cancelled_at)?.number ?? '', w.value(d.status_id), Number(d.amount_inr)]),
      };
    }
    case 'goods': {
      let q = s.from('in_kind_donations').select('id, donated_on, item_id, quantity, unit_id, description, value_inr, donor:donors!inner(name, file_no, type_id), receipts:donation_receipts(number, cancelled_at)')
        .eq('organization_id', org).is('cancelled_at', null).gte('donated_on', f.from).lte('donated_on', f.to);
      if (f.type) q = q.eq('donor.type_id', f.type);
      return {
        headers: [t('h.date'), t('h.name'), t('h.fileNo'), t('h.item'), t('h.quantity'), t('h.unit'), t('h.description'), t('h.receipt'), t('h.value')], amounts: [8],
        rows: (await allRows(q.order('donated_on').order('id'))).map((g) => [day(g.donated_on), g.donor.name, g.donor.file_no, w.value(g.item_id), Number(g.quantity), w.value(g.unit_id), g.description, g.receipts.find((r) => !r.cancelled_at)?.number ?? '', Number(g.value_inr)]),
      };
    }
    case 'use': {
      if (!hasPermission(ctx.permissions, 'program.service.view')) throw new ActionError('needsProgram');
      const [links, services] = await Promise.all([
        allRows(s.from('donor_beneficiaries').select('donor_id, beneficiary_id, donor:donors!inner(name, file_no, type_id), beneficiary:beneficiaries(name, file_no)').eq('organization_id', org).order('donor_id').order('beneficiary_id')),
        allRows(s.from('service_deliveries').select('id, beneficiary_id, starts_on, cost, service:services(name)').eq('organization_id', org).not('beneficiary_id', 'is', null).gte('starts_on', f.from).lte('starts_on', f.to).order('starts_on').order('id')),
      ]);
      const given = new Map<string, typeof services>();
      for (const x of services) given.set(x.beneficiary_id!, [...(given.get(x.beneficiary_id!) ?? []), x]);
      return {
        headers: [t('h.name'), t('h.fileNo'), t('h.beneficiary'), t('h.service'), t('h.date'), t('h.cost')], amounts: [5],
        rows: links.filter((l) => l.beneficiary && (!f.type || l.donor.type_id === f.type)).flatMap((l): TableCell[][] =>
          (given.get(l.beneficiary_id) ?? [null]).map((x) => [l.donor.name, l.donor.file_no, `${l.beneficiary!.name} (${l.beneficiary!.file_no})`, x ? (x.service?.name ?? '') : t('noService'), day(x?.starts_on), x ? Number(x.cost) : null])),
      };
    }
    case 'receipts': {
      const rows = await allRows(s.from('donation_receipts').select('id, number, series, issued_on, gift_on, amount, tax_benefit, tax_reason, cancelled_at, cancel_reason, donor:donors!inner(name, file_no, type_id)').eq('organization_id', org)
        .gte('issued_on', f.from).lte('issued_on', f.to).order('series').order('number').order('id'));
      const tr = await getTranslations('fund.receipt');
      return {
        headers: [t('h.receipt'), t('h.issued'), t('h.date'), t('h.name'), t('h.fileNo'), t('h.tax'), t('h.state'), t('h.amount')], amounts: [7],
        rows: rows.filter((r) => !f.type || r.donor.type_id === f.type).map((r) => [r.number, day(r.issued_on), day(r.gift_on), r.donor.name, r.donor.file_no, r.tax_benefit ? tr('yes') : tr('noBecause', { reason: tr(`reasons.${r.tax_reason}`) }), r.cancelled_at ? `${tr('cancelled')}: ${r.cancel_reason}` : tr('valid'), Number(r.amount)]),
      };
    }
    case 'statement': {
      // What the yearly statement of donations asks for: each valid receipt with tax benefit, with the donor's full ID number.
      if (!hasPermission(ctx.permissions, 'fundraising.donor.private')) throw new ActionError('forbidden');
      const rows = await allRows(supabaseAdmin().from('donation_receipts').select('id, number, gift_on, amount, details, donor_pan_encrypted, donor:donors!inner(type_id, private:donor_private(other_id_type, other_id_encrypted))').eq('organization_id', org)
        .eq('tax_benefit', true).is('cancelled_at', null).gte('gift_on', f.from).lte('gift_on', f.to).order('gift_on').order('id'));
      const out: TableCell[][] = [];
      for (const r of rows) {
        if (f.type && r.donor.type_id !== f.type) continue;
        const facts = r.details as unknown as ReceiptFacts & { gift: { cash?: boolean; kind?: string } };
        // One row for each donor, but the database link is read as a list.
        const other = [r.donor.private].flat()[0];
        const [kind, no] = r.donor_pan_encrypted ? [t('ids.pan'), await decryptSecret(r.donor_pan_encrypted)] : other?.other_id_encrypted ? [t(`ids.${other.other_id_type}`), await decryptSecret(other.other_id_encrypted)] : [t('ids.missing'), ''];
        out.push([kind, no, facts.donor.name, facts.donor.address, r.number, day(r.gift_on), t(`kinds.${facts.gift.kind ?? 'general'}`), facts.gift.cash ? t('modes.cash') : t('modes.bank'), facts.org.reg_80g, Number(r.amount)]);
      }
      return { headers: [t('h.idType'), t('h.idNo'), t('h.name'), t('h.address'), t('h.receipt'), t('h.date'), t('h.donationType'), t('h.mode'), t('h.registration'), t('h.amount')], amounts: [9], rows: out };
    }
  }
}

/** One of the donor reports for a period, as Excel or PDF. */
export const donorReportAction = action({ permission: 'fundraising.report.view', schema: donorReportSchema }, async ({ report, from, to, type_id, above, format }, ctx) => {
  const locale = (await getLocale()) as Locale;
  const [w, t, head] = await Promise.all([words(ctx, locale), getTranslations('fund.report'), letterhead(ctx.org)]);
  const built = await build(report, { from, to, type: type_id, above }, ctx, w, t);
  const show = (d: string) => d.split('-').reverse().join('/');
  return tableFile({ title: t(`names.${report}`), fileName: `donors-${report}`, format, locale, ...built, orgName: head.orgName, lines: [...head.lines, t('periodLine', { from: show(from), to: show(to) })] });
});
