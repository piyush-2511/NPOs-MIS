'use client';

import { useEffect, useId, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { XIcon } from 'lucide-react';
import { FieldError, TextField } from '@/components/patterns/Form';
import { Label } from '@/components/ui/label';
import { findDonorsAction } from '../actions';

export type ChosenDonor = { id: string; name: string; tax_status_id?: string };

/**
 * Finds donors by name, number, phone or email and sends `name` for each one chosen. With `fixed` the donor is shown
 * and cannot be changed. With `many`, several donors can be chosen.
 */
export function DonorPicker({ name = 'donor_id', label, fixed, start, many, required, error, hint, onChange }: {
  name?: string; label: string; fixed?: ChosenDonor | null; start?: ChosenDonor[]; many?: boolean; required?: boolean; error?: string; hint?: string; onChange?: (list: ChosenDonor[]) => void;
}) {
  const t = useTranslations('fund.donor');
  const [list, setList] = useState<ChosenDonor[]>(fixed ? [fixed] : (start ?? []));
  const [text, setText] = useState('');
  const [found, setFound] = useState<{ id: string; name: string; file_no: string; phone: string | null; tax_status_id: string }[]>([]);
  const [pending, go] = useTransition();
  const uid = useId();
  const typing = text.trim().length >= 2;

  useEffect(() => {
    if (text.trim().length < 2) return;
    const timer = setTimeout(() => go(async () => {
      const res = await findDonorsAction({ q: text });
      setFound(res.ok ? res.data : []);
    }), 300);
    return () => clearTimeout(timer);
  }, [text]);

  const change = (next: ChosenDonor[]) => { setList(next); setText(''); onChange?.(next); };
  const inputs = list.map((d) => <input key={d.id} type="hidden" name={name} value={d.id} />);
  if (fixed) return <>{inputs}<TextField name={`${name}_shown`} label={label} value={fixed.name} readOnly /></>;
  const open = many || !list.length;
  return (
    <div className="relative flex min-w-0 flex-col gap-1.5">
      {inputs}
      <Label htmlFor={`${uid}-q`} className="gap-1 text-[13px] font-normal text-muted-foreground">{label}{required && <span aria-hidden className="text-destructive">*</span>}</Label>
      {list.length > 0 && (
        <ul className="flex flex-wrap gap-1.5">
          {list.map((d) => (
            <li key={d.id} className="flex min-h-9 items-center gap-1 rounded-md bg-muted px-2.5 text-sm">
              {d.name}
              <button type="button" className="grid size-7 place-items-center rounded hover:bg-card" aria-label={t('takeAway', { name: d.name })} onClick={() => change(list.filter((x) => x.id !== d.id))}><XIcon className="size-3.5" aria-hidden /></button>
            </li>
          ))}
        </ul>
      )}
      {open && (
        <input
          id={`${uid}-q`} role="combobox" aria-expanded={typing} aria-controls={uid} aria-autocomplete="list" autoComplete="off" aria-invalid={!!error} aria-describedby={error ? `${uid}-e` : undefined}
          className="h-11 rounded-md border border-input bg-background px-3 text-sm" placeholder={t('find')} value={text} onChange={(e) => setText(e.target.value)}
        />
      )}
      {open && typing && (
        <ul id={uid} role="listbox" aria-label={label} className="absolute top-full z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-border bg-card shadow-md">
          {pending && <li className="px-3 py-2 text-sm text-muted-foreground">{t('searching')}</li>}
          {!pending && !found.length && <li className="px-3 py-2 text-sm text-muted-foreground">{t('noneFound')}</li>}
          {found.filter((d) => !list.some((x) => x.id === d.id)).map((d) => (
            <li key={d.id} role="option" aria-selected={false}>
              <button type="button" className="block w-full px-3 py-2 text-left text-sm hover:bg-muted"
                onClick={() => { const c = { id: d.id, name: `${d.name} (${d.file_no})`, tax_status_id: d.tax_status_id }; change(many ? [...list, c] : [c]); }}>
                <span className="font-medium">{d.name}</span> <span className="text-muted-foreground">{[d.file_no, d.phone].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <FieldError id={`${uid}-e`} code={error} />
    </div>
  );
}
