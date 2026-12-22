'use server';

import { createElement } from 'react';
import QRCode from 'qrcode';
import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations } from 'next-intl/server';
import { action, check, must, type ActionContext } from '@/lib/legacy/action';
import { ActionError } from '@/lib/actions/errors';
import { encryptSecret, decryptSecret } from '@/lib/crypto/encrypt';
import { buildExport } from '@/lib/export/build';
import type { ResolvedField } from '@/lib/fields/types';
import { ageOn, aadhaarHash, aadhaarLast4, cleanPhone, dobFromAge, duplicateDecision, isMinor } from '@/lib/program/dedupe';
import { beneficiaryQrUrl, nextBeneficiaryCode } from '@/lib/program/beneficiary-id';
import { renderPdf } from '@/lib/pdf/render';
import { BeneficiaryCard } from '@/lib/pdf/templates/BeneficiaryCard';
import { storageFor } from '@/lib/storage';
import type { Json } from '@/lib/legacy/database.types';
import { parseListQuery } from '@/lib/views/filters';
import {
  CONSENT_VERSION,
  SENSITIVE_SECTIONS,
  addConsentSchema,
  beneficiaryIdSchema,
  duplicateCheckSchema,
  enrolSchema,
  exitEnrolmentSchema,
  exportBeneficiariesSchema,
  idCardSchema,
  ifscSchema,
  locationSchema,
  registerSchema,
  sectionSchema,
  updateSchema,
  withdrawConsentSchema,
} from './schema';
import { BENEFICIARY_SORTS, listBeneficiaries } from './queries';

const MODULE = 'program';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const refresh = (id?: string) => {
  revalidatePath('/program/beneficiaries');
  if (id) {
    revalidatePath(`/program/beneficiaries/${id}`);
    revalidatePath(`/program/beneficiaries/${id}/file`);
  }
};

async function findDuplicates(
  ctx: ActionContext,
  p: { fullName: string; dob?: string | null; phone?: string | null; aadhaar?: string | null; excludeId?: string },
) {
  const { data } = await ctx.supabase.rpc('find_beneficiary_duplicates', {
    p_org: ctx.orgId,
    p_name: p.fullName,
    p_dob: p.dob || null,
    p_phone: cleanPhone(p.phone),
    p_aadhaar_hash: p.aadhaar ? aadhaarHash(ctx.orgId, p.aadhaar) : null,
    p_exclude: p.excludeId ?? null,
  });
  return (data ?? []).map((d) => ({ id: d.id, code: d.code, name: d.full_name, place: d.place_path, reason: d.reason, score: d.score, visible: d.visible }));
}

/** Live duplicate check on the registration form (name + DOB + phone, and the Aadhaar hash). */
export const checkDuplicatesAction = action(
  { permission: 'program.beneficiary.create', module: MODULE, schema: duplicateCheckSchema },
  async (input, ctx) => {
    const dob = input.dob || (input.ageYears !== undefined ? dobFromAge(input.ageYears, today()) : null);
    return findDuplicates(ctx, { ...input, dob });
  },
);

/**
 * Quick registration (phone, under two minutes): ID from the number series, duplicate check, consent in the same
 * step (guardian consent for minors), enrolment and location history are opened by the database.
 */
export const registerBeneficiaryAction = action(
  { permission: 'program.beneficiary.create', module: MODULE, schema: registerSchema },
  async (input, ctx) => {
    const now = today();
    const dob = input.dob || dobFromAge(input.ageYears ?? 0, now);
    const minor = isMinor(dob, now);
    if (minor && !input.guardianName) throw new ActionError('invalid', undefined, { guardianName: 'guardianRequiredMinor' });
    if (minor && input.consent.givenBy !== 'guardian') throw new ActionError('invalid', undefined, { consent: 'guardianConsentMinor' });
    const dups = await findDuplicates(ctx, { fullName: input.fullName, dob, phone: input.phone, aadhaar: input.aadhaar });
    const decision = duplicateDecision(dups);
    if (decision === 'block') throw new ActionError('duplicateAadhaar');
    if (decision === 'warn' && !input.confirmDuplicate) throw new ActionError('possibleDuplicate');
    const code = await nextBeneficiaryCode(ctx.supabase, ctx.orgId);
    const row = must(
      await ctx.supabase
        .from('beneficiaries')
        .insert({
          organization_id: ctx.orgId,
          code,
          full_name: input.fullName,
          sex: input.sex,
          dob,
          dob_estimated: !input.dob,
          guardian_name: input.guardianName || null,
          guardian_relation: input.guardianRelation || null,
          phone: input.phone || null,
          place_id: input.placeId,
          address: input.address || null,
          primary_program_id: input.programId,
          branch_id: input.branchId || null,
          photo_file_id: input.photoFileId || null,
          aadhaar_last4: input.aadhaar ? aadhaarLast4(input.aadhaar) : null,
          aadhaar_hash: input.aadhaar ? aadhaarHash(ctx.orgId, input.aadhaar) : null,
        })
        .select('id')
        .single(),
    );
    const c = input.consent;
    check(
      await ctx.supabase.from('beneficiary_consents').insert({
        organization_id: ctx.orgId,
        beneficiary_id: row.id,
        version: CONSENT_VERSION,
        language: c.language,
        items: c.items as Json,
        given_by: c.givenBy,
        guardian_name: c.givenBy === 'guardian' ? c.guardianName || input.guardianName || null : null,
        guardian_relation: c.givenBy === 'guardian' ? c.guardianRelation || input.guardianRelation || null : null,
        method: c.method,
        file_id: c.fileId || null,
      }),
    );
    refresh();
    return { id: row.id, code };
  },
);

export const updateBeneficiaryAction = action(
  { permission: 'program.beneficiary.update', module: MODULE, schema: updateSchema },
  async (input, ctx) => {
    check(
      await ctx.supabase
        .from('beneficiaries')
        .update({
          full_name: input.fullName,
          sex: input.sex,
          dob: input.dob || null,
          dob_estimated: input.dobEstimated,
          guardian_name: input.guardianName || null,
          guardian_relation: input.guardianRelation || null,
          phone: input.phone || null,
          primary_program_id: input.primaryProgramId,
          branch_id: input.branchId || null,
          status: input.status,
          photo_file_id: input.photoFileId || null,
        })
        .eq('id', input.beneficiaryId)
        .eq('organization_id', ctx.orgId),
    );
    refresh(input.beneficiaryId);
    return null;
  },
);

/** Save one Beneficiary File section. Sensitive sections need pii.medical.view; bank needs pii.bank.reveal. */
export const saveSectionAction = action(
  { permission: 'program.beneficiary.update', module: MODULE, schema: sectionSchema },
  async (input, ctx) => {
    if ((SENSITIVE_SECTIONS as readonly string[]).includes(input.section) && !ctx.can('pii.medical.view')) throw new ActionError('forbidden');
    if (input.section === 'bank' && !ctx.can('pii.bank.reveal')) throw new ActionError('forbidden');
    const data: Record<string, unknown> = { ...input.data };
    let secret: string | undefined;
    if (input.section === 'bank') {
      delete data.account_number;
      if (input.bankAccount) {
        secret = await encryptSecret(input.bankAccount);
        data.account_last4 = input.bankAccount.slice(-4);
      }
    }
    if (input.section === 'medical') {
      const h = Number(data.height_cm);
      const w = Number(data.weight_kg);
      data.bmi = h > 0 && w > 0 ? Math.round((w / (h / 100) ** 2) * 10) / 10 : null;
    }
    const { data: existing } = await ctx.supabase
      .from('beneficiary_sections')
      .select('id')
      .eq('beneficiary_id', input.beneficiaryId)
      .eq('section', input.section)
      .maybeSingle();
    const values = { data: data as Json, ...(secret ? { secret_enc: secret } : {}) };
    if (existing) check(await ctx.supabase.from('beneficiary_sections').update(values).eq('id', existing.id));
    else
      check(
        await ctx.supabase
          .from('beneficiary_sections')
          .insert({ organization_id: ctx.orgId, beneficiary_id: input.beneficiaryId, section: input.section, ...values }),
      );
    refresh(input.beneficiaryId);
    return null;
  },
);

/** Full bank account number, decrypted on the server after the reveal is logged in the activity log. */
export const revealBankAction = action(
  { permission: 'pii.bank.reveal', module: MODULE, schema: beneficiaryIdSchema },
  async (input, ctx) => {
    const enc = check(await ctx.supabase.rpc('reveal_beneficiary_secret', { p_beneficiary: input.beneficiaryId }));
    return { account: enc ? await decryptSecret(enc) : null };
  },
);

/** Bank details from an IFSC (public Razorpay IFSC directory; only the code is sent). */
export const lookupIfscAction = action({ permission: 'program.beneficiary.update', module: MODULE, schema: ifscSchema }, async (input) => {
  try {
    const res = await fetch(`https://ifsc.razorpay.com/${input.ifsc}`, { signal: AbortSignal.timeout(5000), cache: 'force-cache' });
    if (!res.ok) throw new ActionError('ifscNotFound');
    const j = (await res.json()) as { BANK?: string; BRANCH?: string; CITY?: string };
    return { bank: j.BANK ?? '', branch: [j.BRANCH, j.CITY].filter(Boolean).join(', ') };
  } catch (e) {
    if (e instanceof ActionError) throw e;
    throw new ActionError('ifscUnavailable');
  }
});

export const addConsentAction = action(
  { permission: 'program.beneficiary.update', module: MODULE, schema: addConsentSchema },
  async (input, ctx) => {
    const { data: b } = await ctx.supabase.from('beneficiaries').select('dob').eq('id', input.beneficiaryId).maybeSingle();
    if (b?.dob && ageOn(b.dob, today()) < 18 && input.givenBy !== 'guardian') throw new ActionError('invalid', undefined, { givenBy: 'guardianConsentMinor' });
    check(
      await ctx.supabase.from('beneficiary_consents').insert({
        organization_id: ctx.orgId,
        beneficiary_id: input.beneficiaryId,
        version: CONSENT_VERSION,
        language: input.language,
        items: input.items as Json,
        given_by: input.givenBy,
        guardian_name: input.guardianName || null,
        guardian_relation: input.guardianRelation || null,
        method: input.method,
        file_id: input.fileId || null,
      }),
    );
    refresh(input.beneficiaryId);
    return null;
  },
);

export const withdrawConsentAction = action(
  { permission: 'program.beneficiary.update', module: MODULE, schema: withdrawConsentSchema, audit: (i) => ({ action: 'program.consent_withdrawn', table: 'beneficiary_consents', rowId: i.consentId }) },
  async (input, ctx) => {
    const row = must(
      await ctx.supabase
        .from('beneficiary_consents')
        .update({ withdrawn_at: new Date().toISOString(), withdraw_reason: input.reason })
        .eq('id', input.consentId)
        .is('withdrawn_at', null)
        .select('beneficiary_id')
        .single(),
    );
    refresh(row.beneficiary_id);
    return null;
  },
);

export const changeLocationAction = action(
  { permission: 'program.beneficiary.update', module: MODULE, schema: locationSchema },
  async (input, ctx) => {
    check(
      await ctx.supabase.rpc('change_beneficiary_location', {
        p_beneficiary: input.beneficiaryId,
        p_place: input.placeId,
        p_address: input.address || null,
        p_from: input.fromDate,
        p_reason: input.reason || null,
      }),
    );
    refresh(input.beneficiaryId);
    return null;
  },
);

export const enrolAction = action({ permission: 'program.beneficiary.update', module: MODULE, schema: enrolSchema }, async (input, ctx) => {
  check(
    await ctx.supabase
      .from('enrolments')
      .insert({ organization_id: ctx.orgId, beneficiary_id: input.beneficiaryId, program_id: input.programId, enrolled_on: input.enrolledOn }),
  );
  refresh(input.beneficiaryId);
  return null;
});

export const exitEnrolmentAction = action(
  { permission: 'program.beneficiary.update', module: MODULE, schema: exitEnrolmentSchema },
  async (input, ctx) => {
    const row = must(
      await ctx.supabase
        .from('enrolments')
        .update({ status: input.status, exited_on: input.exitedOn, exit_reason: input.reason || null })
        .eq('id', input.enrolmentId)
        .eq('status', 'active')
        .select('beneficiary_id')
        .single(),
    );
    refresh(row.beneficiary_id);
    return null;
  },
);

/** ID cards (one or many) as a PDF with a QR code linking to the record. */
export const idCardsAction = action(
  { permission: 'program.beneficiary.view', module: MODULE, schema: idCardSchema, allowReadOnly: true, audit: (i) => ({ action: 'program.id_cards_printed', note: String(i.beneficiaryIds.length) }) },
  async (input, ctx) => {
    const locale = (await getLocale()) === 'hi' ? 'hi' : 'en';
    const t = await getTranslations('program');
    const { data } = await ctx.supabase
      .from('beneficiaries')
      .select('id, code, full_name, sex, dob, guardian_name, photo_file_id, place:places(name, name_hi), program:programs(name)')
      .in('id', input.beneficiaryIds)
      .eq('organization_id', ctx.orgId);
    if (!data?.length) throw new ActionError('notFound');
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://app.theimpactos.in';
    const now = today();
    const cards = await Promise.all(
      data.map(async (b) => {
        let photo: Uint8Array | null = null;
        if (b.photo_file_id) {
          const { data: f } = await ctx.supabase.from('storage_files').select('*').eq('id', b.photo_file_id).maybeSingle();
          if (f && f.status === 'ready' && /^image\/(jpeg|png)$/.test(f.mime)) {
            const st = await storageFor(f);
            photo = await st.get(f.provider === 'drive' ? f.drive_file_id! : f.object_key!).catch(() => null);
          }
        }
        return {
          code: b.code,
          name: b.full_name,
          guardian: b.guardian_name,
          sexAge: `${t(`sexes.${b.sex}`)}${b.dob ? ` · ${t('beneficiaries.ageYears', { n: ageOn(b.dob, now) })}` : ''}`,
          village: (locale === 'hi' && b.place?.name_hi) || b.place?.name || '—',
          program: b.program?.name ?? '—',
          qrDataUrl: await QRCode.toDataURL(beneficiaryQrUrl(appUrl, b.id), { margin: 1, width: 240 }),
          photo,
        };
      }),
    );
    const bytes = await renderPdf(
      createElement(BeneficiaryCard, {
        locale,
        orgName: ctx.org.organization.name,
        cards,
        labels: {
          title: t('card.title'),
          id: t('card.id'),
          guardian: t('card.guardian'),
          village: t('card.village'),
          program: t('card.program'),
          scan: t('card.scan'),
        },
      }),
    );
    return {
      fileName: cards.length === 1 ? `${cards[0]!.code}-id-card.pdf` : `id-cards-${now}.pdf`,
      mime: 'application/pdf',
      base64: Buffer.from(bytes).toString('base64'),
    };
  },
);

const field = (key: string, label: string, type: ResolvedField['type'] = 'text'): ResolvedField => ({
  key,
  label,
  labels: { en: label, hi: label },
  defaultLabel: label,
  type,
  builtin: true,
  locked: false,
  column: key,
  showInTable: true,
  filterable: false,
  required: false,
  section: 'main',
  sortOrder: 0,
  options: [],
  importable: false,
  unique: false,
});

/** Export of the filtered list. Personal data leaves the system, so the export is audited (row count). */
export const exportBeneficiariesAction = action(
  { permission: 'data.export', module: MODULE, schema: exportBeneficiariesSchema, allowReadOnly: true, audit: (i) => ({ action: 'program.beneficiaries_exported', note: i.format }) },
  async (input, ctx) => {
    if (!ctx.can('program.beneficiary.view')) throw new ActionError('forbidden');
    const locale = (await getLocale()) === 'hi' ? 'hi' : 'en';
    const t = await getTranslations('program');
    const q = parseListQuery(new URLSearchParams(input.query), { filters: ['program', 'sex', 'status', 'consent', 'registered'], sorts: BENEFICIARY_SORTS });
    const { rows } = await listBeneficiaries(ctx.orgId, { ...q, page: 1, size: 20000 });
    return buildExport({
      title: t('beneficiaries.title'),
      baseName: 'beneficiaries',
      fields: [
        field('code', t('beneficiaries.code')),
        field('name', t('beneficiaries.name')),
        field('sex', t('beneficiaries.sex')),
        field('dob', t('beneficiaries.dob'), 'date'),
        field('phone', t('beneficiaries.phone')),
        field('place', t('beneficiaries.village')),
        field('program', t('beneficiaries.program')),
        field('consent', t('beneficiaries.consent')),
        field('status', t('beneficiaries.status')),
        field('registered', t('beneficiaries.registered'), 'date'),
      ],
      rows: rows.map((r) => ({
        code: r.code,
        name: r.fullName,
        sex: t(`sexes.${r.sex}`),
        dob: r.dob,
        phone: r.phone ?? '',
        place: r.placePath ?? '',
        program: r.programName ?? '',
        consent: t(`consentStatuses.${r.consentStatus}`),
        status: t(`beneficiaryStatuses.${r.status}`),
        registered: r.registeredOn,
      })),
      locale,
      format: input.format,
      orgName: ctx.org.organization.name,
    });
  },
);
