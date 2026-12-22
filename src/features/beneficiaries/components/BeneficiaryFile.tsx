'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { LockIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatDate } from '@/lib/i18n/format';
import type { BeneficiarySection, Json } from '@/lib/legacy/database.types';
import { saveSectionAction } from '../actions';
import { SECTIONS, SENSITIVE_SECTIONS } from '../schema';
import { EducationSection } from './sections/Education';
import { DemographicsSection } from './sections/Demographics';
import { DisabilitySection } from './sections/Disability';
import { EmploymentSection } from './sections/Employment';
import { SocialBenefitsSection } from './sections/SocialBenefits';
import { MedicalSection } from './sections/Medical';
import { BankSection } from './sections/Bank';
import { SkillsSection } from './sections/Skills';
import { NeedsSection } from './sections/Needs';
import { PlacementSection } from './sections/Placement';

// ───────────────────────────── shared section form ─────────────────────────────

type Scalar = string | number | boolean | null;
export type SectionData = Record<string, Scalar | string[] | Record<string, Scalar>[]>;
export type FieldSpec =
  | { key: string; type: 'text' | 'number' | 'date' | 'textarea' | 'boolean'; wide?: boolean }
  | { key: string; type: 'select' | 'multiselect'; options: readonly string[]; group?: string; wide?: boolean }
  | { key: string; type: 'list'; list: 'religions' | 'languages'; multiple?: boolean; wide?: boolean }
  | { key: string; type: 'rows'; columns: FieldSpec[]; wide?: boolean };

export type ListOptions = Record<'religions' | 'languages', { key: string; en: string; hi: string | null }[]>;
export type SectionProps = {
  beneficiaryId: string;
  data: SectionData;
  canEdit: boolean;
  lists: ListOptions;
  services: { id: string; label: string }[];
};

const selectCls = 'min-h-11 w-full rounded-lg border border-input bg-card px-3';

function FieldInput({
  section,
  spec,
  value,
  onChange,
  lists,
  idPrefix,
}: {
  section: BeneficiarySection;
  spec: FieldSpec;
  value: unknown;
  onChange: (v: unknown) => void;
  lists: ListOptions;
  idPrefix: string;
}) {
  const t = useTranslations('program');
  const hi = useLocale() === 'hi';
  const id = `${idPrefix}-${spec.key}`;
  const label = t(`file.${section}.${spec.key}`);
  const optLabel = (group: string, o: string) => t(`file.options.${group}.${o}`);
  if (spec.type === 'boolean')
    return (
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
        {label}
      </label>
    );
  if (spec.type === 'rows') {
    const rows = Array.isArray(value) ? (value as Record<string, Scalar>[]) : [];
    return (
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium">{label}</legend>
        {rows.map((r, i) => (
          <div key={i} className="grid items-end gap-2 rounded-lg bg-secondary p-3 sm:grid-cols-[repeat(auto-fit,minmax(140px,1fr))_auto]">
            {spec.columns.map((c) => (
              <FieldInput
                key={c.key}
                section={section}
                spec={c}
                value={r[c.key]}
                lists={lists}
                idPrefix={`${id}-${i}`}
                onChange={(v) => onChange(rows.map((x, j) => (j === i ? { ...x, [c.key]: v as Scalar } : x)))}
              />
            ))}
            <Button type="button" variant="ghost" size="icon" aria-label={t('file.removeRow')} onClick={() => onChange(rows.filter((_, j) => j !== i))}>
              <Trash2Icon aria-hidden />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" className="self-start" onClick={() => onChange([...rows, {}])} disabled={rows.length >= 50}>
          <PlusIcon aria-hidden /> {t('file.addRow')}
        </Button>
      </fieldset>
    );
  }
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {spec.type === 'select' ? (
        <select id={id} className={selectCls} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || null)}>
          <option value="">—</option>
          {spec.options.map((o) => (
            <option key={o} value={o}>
              {optLabel(spec.group ?? spec.key, o)}
            </option>
          ))}
        </select>
      ) : spec.type === 'multiselect' ? (
        <div className="flex flex-wrap gap-2" role="group" aria-labelledby={id}>
          <span id={id} className="sr-only">
            {label}
          </span>
          {spec.options.map((o) => {
            const arr = Array.isArray(value) ? (value as string[]) : [];
            const on = arr.includes(o);
            return (
              <label key={o} className="flex min-h-11 items-center gap-2 rounded-full border border-border px-3 text-sm">
                <input type="checkbox" className="size-4" checked={on} onChange={() => onChange(on ? arr.filter((x) => x !== o) : [...arr, o])} />
                {optLabel(spec.group ?? spec.key, o)}
              </label>
            );
          })}
        </div>
      ) : spec.type === 'list' ? (
        spec.multiple ? (
          <div className="flex flex-wrap gap-2" role="group" aria-label={label}>
            {lists[spec.list].map((o) => {
              const arr = Array.isArray(value) ? (value as string[]) : [];
              const on = arr.includes(o.key);
              return (
                <label key={o.key} className="flex min-h-11 items-center gap-2 rounded-full border border-border px-3 text-sm">
                  <input type="checkbox" className="size-4" checked={on} onChange={() => onChange(on ? arr.filter((x) => x !== o.key) : [...arr, o.key])} />
                  {(hi && o.hi) || o.en}
                </label>
              );
            })}
          </div>
        ) : (
          <select id={id} className={selectCls} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value || null)}>
            <option value="">—</option>
            {lists[spec.list].map((o) => (
              <option key={o.key} value={o.key}>
                {(hi && o.hi) || o.en}
              </option>
            ))}
          </select>
        )
      ) : spec.type === 'textarea' ? (
        <Textarea id={id} value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} maxLength={2000} />
      ) : (
        <Input
          id={id}
          type={spec.type === 'date' ? 'date' : 'text'}
          inputMode={spec.type === 'number' ? 'decimal' : undefined}
          value={value === null || value === undefined ? '' : String(value)}
          onChange={(e) => onChange(spec.type === 'number' ? (e.target.value === '' ? null : Number(e.target.value.replace(/[^0-9.]/g, ''))) : e.target.value)}
        />
      )}
    </div>
  );
}

/** Generic editor for one Beneficiary File section; sections declare their fields and may add extras. */
export function SectionForm({
  section,
  fields,
  props,
  extra,
  transform,
  bankAccount,
}: {
  section: BeneficiarySection;
  fields: FieldSpec[];
  props: SectionProps;
  extra?: (data: SectionData, set: (patch: SectionData) => void) => React.ReactNode;
  transform?: (data: SectionData) => SectionData;
  bankAccount?: () => string | undefined;
}) {
  const t = useTranslations('program');
  const router = useRouter();
  const [data, setData] = useState<SectionData>(props.data);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const set = (patch: SectionData) => setData((d) => ({ ...d, ...patch }));
  return (
    <form
      className="flex flex-col gap-4 rounded-xl bg-card p-5 shadow-sm"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          setError(undefined);
          const payload = transform ? transform(data) : data;
          const res = await saveSectionAction({ beneficiaryId: props.beneficiaryId, section, data: payload, bankAccount: bankAccount?.() });
          if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
          toast.success(t('file.saved'));
          router.refresh();
        });
      }}
    >
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(`errors.${error}`)}
        </p>
      )}
      <fieldset disabled={!props.canEdit} className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <div key={f.key} className={f.wide || f.type === 'rows' || f.type === 'multiselect' || (f.type === 'list' && f.multiple) ? 'sm:col-span-2' : undefined}>
            <FieldInput section={section} spec={f} value={data[f.key]} onChange={(v) => set({ [f.key]: v as SectionData[string] })} lists={props.lists} idPrefix={section} />
          </div>
        ))}
        {extra?.(data, set)}
      </fieldset>
      {props.canEdit && (
        <Button type="submit" className="self-start" disabled={pending}>
          {t('file.save')}
        </Button>
      )}
    </form>
  );
}

// ───────────────────────────── the File ─────────────────────────────

const COMPONENTS: Record<BeneficiarySection, (p: SectionProps) => React.ReactNode> = {
  education: EducationSection,
  demographics: DemographicsSection,
  disability: DisabilitySection,
  employment: EmploymentSection,
  social_benefits: SocialBenefitsSection,
  medical: MedicalSection,
  bank: BankSection,
  skills: SkillsSection,
  needs: NeedsSection,
  placement: PlacementSection,
};

/**
 * Beneficiary File: optional sections filled after registration. Medical, disability and demographics need the
 * sensitive-details permission; bank needs the bank-reveal permission (the account number is stored encrypted).
 */
export function BeneficiaryFile({
  beneficiaryId,
  sections,
  canEdit,
  canSensitive,
  canBank,
  lists,
  services,
}: {
  beneficiaryId: string;
  sections: Partial<Record<BeneficiarySection, { data: Record<string, Json>; updatedAt: string }>>;
  canEdit: boolean;
  canSensitive: boolean;
  canBank: boolean;
  lists: ListOptions;
  services: { id: string; label: string }[];
}) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const allowed = (s: BeneficiarySection) =>
    ((SENSITIVE_SECTIONS as readonly string[]).includes(s) ? canSensitive : true) && (s === 'bank' ? canBank || !!sections.bank : true);
  return (
    <Tabs defaultValue="education" className="flex flex-col gap-4">
      <TabsList className="flex h-auto flex-wrap justify-start">
        {SECTIONS.map((s) => (
          <TabsTrigger key={s} value={s} className="min-h-11 gap-1">
            {!allowed(s) && <LockIcon className="size-3.5" aria-label={t('file.locked')} />}
            {t(`file.tabs.${s}`)}
            {sections[s] && <span className="size-2 rounded-full bg-green" aria-label={t('file.filled')} />}
          </TabsTrigger>
        ))}
      </TabsList>
      {SECTIONS.map((s) => {
        const C = COMPONENTS[s];
        return (
          <TabsContent key={s} value={s} className="flex flex-col gap-2">
            {allowed(s) ? (
              <>
                {sections[s] && <p className="text-xs text-muted-foreground">{t('file.updated', { date: formatDate(sections[s]!.updatedAt, lc) })}</p>}
                <C
                  beneficiaryId={beneficiaryId}
                  data={(sections[s]?.data ?? {}) as SectionData}
                  canEdit={canEdit && (s !== 'bank' || canBank)}
                  lists={lists}
                  services={services}
                />
              </>
            ) : (
              <p className="flex items-center gap-2 rounded-xl bg-card p-5 text-sm shadow-sm">
                <LockIcon className="size-4" aria-hidden /> {t('file.noAccess')}
              </p>
            )}
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
