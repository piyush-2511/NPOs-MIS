import { NextResponse, type NextRequest } from 'next/server';
import { payslipFileName, payslipPdf, readPayslip } from '@/features/payroll/payslip';
import type { PayFacts } from '@/features/payroll/queries';
import { fileUser } from '@/lib/files/access';

/** Opens a payslip as a PDF: for payroll staff, and for the person it belongs to. `?lang=hi` gives it in Hindi. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await fileUser())) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const slip = await readPayslip((await params).id);
  if (!slip) return NextResponse.json({ error: 'notFound' }, { status: 404 });
  const pdf = await payslipPdf(slip, req.nextUrl.searchParams.get('lang') === 'hi' ? 'hi' : 'en');
  return new NextResponse(Buffer.from(pdf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${payslipFileName((slip.facts as unknown as PayFacts).code, slip.month.slice(0, 7))}"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' },
  });
}
