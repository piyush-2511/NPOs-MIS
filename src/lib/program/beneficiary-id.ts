/**
 * Beneficiary IDs come from the organisation's gap-free number series (public.next_number): BEN-000001, BEN-000002…
 * The ID is fixed at registration (the database refuses updates) and printed on the ID card with a QR code.
 */
export const BENEFICIARY_SERIES = 'beneficiary';
export const BENEFICIARY_PREFIX = 'BEN-';
export const BENEFICIARY_PAD = 6;
export const BENEFICIARY_CODE_RE = /^BEN-\d{6,}$/;

type RpcClient = {
  rpc: (
    fn: 'next_number',
    args: { p_org: string; p_series: string; p_period?: string; p_prefix?: string; p_pad?: number },
  ) => PromiseLike<{ data: string | null; error: { code?: string; message?: string } | null }>;
};

export async function nextBeneficiaryCode(db: RpcClient, orgId: string): Promise<string> {
  const { data, error } = await db.rpc('next_number', {
    p_org: orgId,
    p_series: BENEFICIARY_SERIES,
    p_period: '',
    p_prefix: BENEFICIARY_PREFIX,
    p_pad: BENEFICIARY_PAD,
  });
  if (error || !data) throw error ?? new Error('next_number returned nothing');
  return data;
}

/** What the ID card's QR code holds: a link that opens the person's record for signed-in staff (no personal data). */
export function beneficiaryQrUrl(appUrl: string, beneficiaryId: string): string {
  return `${appUrl.replace(/\/$/, '')}/program/beneficiaries/${beneficiaryId}`;
}
