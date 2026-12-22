import 'server-only';
import { createElement } from 'react';
import { renderPdf } from '@/lib/pdf/render';
import { Payslip } from '@/lib/pdf/templates/Payslip';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { supabaseServer } from '@/lib/supabase/server';
import type { PayFacts } from './queries';

const COLUMNS = 'id, organization_id, employee_id, month, facts, days, unpaid_days, basic, hra, other_allowance, gross, addition, deduction, adjust_note, pf, esi, professional_tax, tds, net, pf_employer, esi_employer, run:payroll_runs(status, paid_on)' as const;

/** A payslip the signed-in person may see, or null. */
export async function readPayslip(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data: mine, error } = await (await supabaseServer()).from('payroll_lines').select('id').eq('id', id).maybeSingle();
  if (error) throw error;
  if (!mine) return null;
  // The person may see it. The date of payment stands in the payroll, which most people cannot open.
  const { data } = await supabaseAdmin().from('payroll_lines').select(COLUMNS).eq('id', id).single().throwOnError();
  return data;
}
export type PayslipRecord = NonNullable<Awaited<ReturnType<typeof readPayslip>>>;

export async function payslipPdf(p: PayslipRecord, lang: 'en' | 'hi'): Promise<Uint8Array> {
  const { data: d } = await supabaseAdmin().from('organization_details').select('address_1, address_2, address_3, city, district, state, pin_code').eq('organization_id', p.organization_id).single().throwOnError();
  const address = [...new Set([d.address_1, d.address_2, d.address_3, d.city, d.district, d.state, d.pin_code].filter(Boolean))].join(', ');
  const n = (k: 'basic' | 'hra' | 'other_allowance' | 'gross' | 'addition' | 'deduction' | 'pf' | 'esi' | 'professional_tax' | 'tds' | 'net' | 'pf_employer' | 'esi_employer') => Number(p[k]);
  return renderPdf(createElement(Payslip, {
    lang, address, facts: p.facts as unknown as PayFacts, month: p.month.slice(0, 7), days: p.days, unpaidDays: Number(p.unpaid_days), paidOn: p.run?.paid_on ?? null, draft: p.run?.status === 'draft', note: p.adjust_note,
    basic: n('basic'), hra: n('hra'), other: n('other_allowance'), gross: n('gross'), addition: n('addition'), deduction: n('deduction'), pf: n('pf'), esi: n('esi'), professionalTax: n('professional_tax'), tds: n('tds'), net: n('net'), pfEmployer: n('pf_employer'), esiEmployer: n('esi_employer'),
  }));
}
export const payslipFileName = (code: string, month: string) => `payslip-${month}-${code.replace(/[^A-Za-z0-9-]+/g, '-')}.pdf`;
