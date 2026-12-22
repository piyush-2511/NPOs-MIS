'use client';

import { useTranslations } from 'next-intl';
import { SelectField, TextField } from '@/components/patterns/Form';

const COLUMNS = ['address_1', 'address_2', 'address_3', 'country', 'state', 'district', 'city', 'pin_code', 'contact_person', 'phone', 'fax', 'email'] as const;
export type Address = { [K in (typeof COLUMNS)[number]]?: string | null };

/** Address and contact boxes, the same for the NGO and for a branch. */
export function AddressFields({ value, states, errors }: { value: Address; states: string[]; errors: Record<string, string> }) {
  const t = useTranslations('admin');
  // A state saved earlier stays selectable, even after it is taken out of the list.
  const options = value.state && !states.includes(value.state) ? [value.state, ...states] : states;
  return COLUMNS.map((c) =>
    c === 'state' && options.length ? (
      <SelectField key={c} name={c} label={t(`address.${c}`)} options={options.map((s) => ({ value: s, label: s }))} empty={t('choose')} defaultValue={value.state ?? ''} error={errors[c]} />
    ) : (
      <TextField key={c} name={c} label={t(`address.${c}`)} type={c === 'email' ? 'email' : c === 'phone' ? 'tel' : 'text'} maxLength={160} defaultValue={value[c] ?? (c === 'country' ? 'India' : '')} error={errors[c]} />
    ),
  );
}
