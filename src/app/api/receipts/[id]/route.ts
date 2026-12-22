import { NextResponse, type NextRequest } from 'next/server';
import { readReceipt, receiptFileName, receiptPdf } from '@/features/donations/receipt';
import { getPermissions } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { fileUser } from '@/lib/files/access';

/** Opens a donation receipt as a PDF. `?lang=hi` gives it in Hindi. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!(await fileUser())) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const receipt = await readReceipt((await params).id);
  // The rights in the receipt's own NGO count, not those in the NGO that is open in the app.
  const mine = receipt ? await getPermissions(receipt.organization_id) : [];
  if (!receipt || !hasPermission(mine, 'fundraising.donation.view')) return NextResponse.json({ error: 'notFound' }, { status: 404 });
  const pdf = await receiptPdf(receipt, req.nextUrl.searchParams.get('lang') === 'hi' ? 'hi' : 'en', hasPermission(mine, 'fundraising.donor.private'));
  return new NextResponse(Buffer.from(pdf), {
    headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${receiptFileName(receipt.number)}"`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store' },
  });
}
