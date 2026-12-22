import { createElement } from 'react';
import { getLocale, getTranslations } from 'next-intl/server';
import { NextResponse, type NextRequest } from 'next/server';
import { employeeChoices, getEmployee } from '@/features/employees/queries';
import { can } from '@/lib/authz/can';
import { fileUser, openableFile } from '@/lib/files/access';
import { getActiveOrg } from '@/lib/org/active-org';
import { letterhead } from '@/lib/org/letterhead';
import { renderPdf } from '@/lib/pdf/render';
import { StaffCard } from '@/lib/pdf/templates/StaffCard';
import { storageOf } from '@/lib/storage';

const FORMAT: Record<string, 'jpg' | 'png'> = { 'image/jpeg': 'jpg', 'image/png': 'png' };

/** The ID card of an employee as a PDF in card size. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await fileUser())) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const me = await getActiveOrg();
  const e = me && (await can('hr.employee.view')) ? await getEmployee(me.organization.id, (await params).id) : null;
  if (!me || !e?.code) return NextResponse.json({ error: 'notFound' }, { status: 404 });
  const locale = (await getLocale()) === 'hi' ? 'hi' : 'en';
  const [c, head, t] = await Promise.all([employeeChoices(me.organization.id, locale), letterhead(me), getTranslations('hr.card')]);
  const file = e.photo_file_id ? await openableFile(e.photo_file_id) : null;
  const bytes = file && FORMAT[file.mime] ? await (await storageOf(file.storage_key)).get(file.storage_key) : null;
  const blood = c.form.sections.flatMap((s) => s.fields).find((f) => f.key === 'blood_group')?.options.find((o) => o.value === e.data.blood_group)?.label;
  const pdf = await renderPdf(createElement(StaffCard, {
    locale, org: head.orgName, address: head.lines.join(' · '), photo: bytes && file ? { data: new Uint8Array(bytes), format: FORMAT[file.mime]! } : null,
    name: e.name, code: e.code, designation: c.lists.designation.find((x) => x.id === e.designation_id)?.label ?? '', branch: c.branches.find((x) => x.id === e.branch_id)?.name ?? '', phone: e.phone, bloodGroup: blood ?? null,
    labels: { title: t('title'), code: t('code'), branch: t('branch'), phone: t('phone'), blood: t('blood'), found: t('found') },
  }));
  return new NextResponse(Buffer.from(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="id-card-${e.code.replace(/[^A-Za-z0-9-]/g, '-')}.pdf"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' } });
}
