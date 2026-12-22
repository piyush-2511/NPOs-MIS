import { toPaise } from './money';

/**
 * Tally Prime import files, the same as in Accounts-Recorder. Two files, imported in this order:
 *   1. ledgers.xml   makes the ledgers that are missing (Tally skips the ones it has)
 *   2. vouchers.xml  the vouchers
 * As in Tally's own files, a debit is a negative amount with ISDEEMEDPOSITIVE Yes and a credit a positive amount with No.
 */
export type VoucherType = 'Payment' | 'Receipt' | 'Journal';
/** The ledgers of an entry, copied when it was exported. */
export type VoucherSnapshot = { type: VoucherType; ledger: string; group: string; source_ledger: string; source_group: string };
export type TallyEntry = { id: string; kind: string; entry_date: string; amount: number; narration: string; voucher_no: string; voucher: VoucherSnapshot };
export type TallyVoucher = { id: string; date: string; type: VoucherType; number: string; narration: string; lines: { ledger: string; debit: boolean; paise: number }[] };
export type Ledger = { name: string; parent: string };

/** Spending debits the category and credits the account; income the other way round. */
export function toVoucher(e: TallyEntry): TallyVoucher {
  const paise = toPaise(e.amount);
  const [debit, credit] = e.kind === 'expense' ? [e.voucher.ledger, e.voucher.source_ledger] : [e.voucher.source_ledger, e.voucher.ledger];
  return {
    id: e.id, date: e.entry_date, type: e.voucher.type, number: e.voucher_no, narration: e.narration,
    lines: [{ ledger: debit, debit: true, paise }, { ledger: credit, debit: false, paise }],
  };
}

/** Every ledger once. Tally does not see a difference between small and capital letters. */
export function ledgersOf(entries: readonly { voucher: Omit<VoucherSnapshot, 'type'> }[]): Ledger[] {
  const byName = new Map<string, Ledger>();
  for (const { voucher: v } of entries) {
    for (const l of [{ name: v.ledger, parent: v.group }, { name: v.source_ledger, parent: v.source_group }]) {
      const key = l.name.trim().toLowerCase();
      if (!byName.has(key)) byName.set(key, { name: l.name.trim(), parent: l.parent.trim() });
    }
  }
  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Ledgers that are under two different groups. Tally can keep a ledger in one group only. */
export function ledgerClashes(entries: readonly { voucher: Omit<VoucherSnapshot, 'type'> }[]): string[] {
  const parents = new Map<string, string>();
  const clashes = new Set<string>();
  for (const { voucher: v } of entries) {
    for (const [name, parent] of [[v.ledger, v.group], [v.source_ledger, v.source_group]] as const) {
      const key = name.trim().toLowerCase();
      const group = parent.trim().toLowerCase();
      if (parents.has(key) && parents.get(key) !== group) clashes.add(name.trim());
      parents.set(key, group);
    }
  }
  return [...clashes];
}

// Characters that XML does not allow, and halves of broken emoji.
const INVALID = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;
const MARKS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
/** Text on one line, safe inside XML. */
export const xmlText = (s: string) => s.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().replace(INVALID, '').replace(/[&<>"']/g, (c) => MARKS[c]!);
const plain = (paise: number) => `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`;

const envelope = (report: string, company: string, messages: string[]) => `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
 <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
 <BODY>
  <IMPORTDATA>
   <REQUESTDESC>
    <REPORTNAME>${report}</REPORTNAME>
    <STATICVARIABLES>${company.trim() ? `<SVCURRENTCOMPANY>${xmlText(company)}</SVCURRENTCOMPANY>` : ''}</STATICVARIABLES>
   </REQUESTDESC>
   <REQUESTDATA>
${messages.join('\n')}
   </REQUESTDATA>
  </IMPORTDATA>
 </BODY>
</ENVELOPE>
`;

export const ledgersXml = (ledgers: Ledger[], company: string) => envelope('All Masters', company, ledgers.map((l) => `    <TALLYMESSAGE xmlns:UDF="TallyUDF">
     <LEDGER NAME="${xmlText(l.name)}" ACTION="Create">
      <NAME.LIST><NAME>${xmlText(l.name)}</NAME></NAME.LIST>
      <PARENT>${xmlText(l.parent)}</PARENT>
     </LEDGER>
    </TALLYMESSAGE>`));

export const vouchersXml = (vouchers: TallyVoucher[], company: string) => envelope('Vouchers', company, vouchers.map((v) => {
  const date = v.date.replace(/-/g, '');
  // The other side of the bank or cash: the credit of a receipt, otherwise the debit.
  const party = v.lines.find((l) => l.debit !== (v.type === 'Receipt'))!;
  return `    <TALLYMESSAGE xmlns:UDF="TallyUDF">
     <VOUCHER REMOTEID="${xmlText(v.id)}" VCHTYPE="${v.type}" ACTION="Create" OBJVIEW="Accounting Voucher View">
      <DATE>${date}</DATE>
      <GUID>${xmlText(v.id)}</GUID>
      <VOUCHERTYPENAME>${v.type}</VOUCHERTYPENAME>
      <VOUCHERNUMBER>${xmlText(v.number)}</VOUCHERNUMBER>
      <PARTYLEDGERNAME>${xmlText(party.ledger)}</PARTYLEDGERNAME>
      <NARRATION>${xmlText(v.narration)}</NARRATION>
      <PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>
      <EFFECTIVEDATE>${date}</EFFECTIVEDATE>
${v.lines.map((l) => `      <ALLLEDGERENTRIES.LIST>
       <LEDGERNAME>${xmlText(l.ledger)}</LEDGERNAME>
       <ISDEEMEDPOSITIVE>${l.debit ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>
       <AMOUNT>${l.debit ? '-' : ''}${plain(l.paise)}</AMOUNT>
      </ALLLEDGERENTRIES.LIST>`).join('\n')}
     </VOUCHER>
    </TALLYMESSAGE>`;
}));

/** Older Tally releases read only UTF-16, which starts with a mark for the byte order. */
export function xmlBytes(xml: string, utf16: boolean): Uint8Array {
  return utf16 ? new Uint8Array(Buffer.from(`\uFEFF${xml.replace('encoding="UTF-8"', 'encoding="UTF-16"')}`, 'utf16le')) : new TextEncoder().encode(xml);
}
