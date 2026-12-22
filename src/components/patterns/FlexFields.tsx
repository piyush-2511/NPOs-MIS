'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { inputName, type FlexField } from '@/lib/forms/flex-values';
import { cn } from '@/lib/utils';
import { FieldError, FormGrid, FormSection, selectClass } from './Form';
import { FileField, type StoredFile } from './FileField';

/**
 * The fields of an admin-defined section, drawn inside a normal <Form>. Every input is named `x_<field key>`, so
 * readFlex() can collect them. `values` are the saved values, `errors` the problems from the last save.
 */
export function FlexSectionFields({ title, fields, values, errors, onBusy }: {
  title?: string; fields: FlexField[]; values: Record<string, unknown>; errors: Record<string, string>; onBusy?: (busy: boolean) => void;
}) {
  if (!fields.length) return null;
  const grid = <FormGrid>{fields.map((f) => <FlexInput key={f.id} field={f} value={values[f.key]} error={errors[f.key]} onBusy={onBusy} />)}</FormGrid>;
  return title ? <FormSection title={title}>{grid}</FormSection> : grid;
}

export function FlexInput({ field: f, value, error, onBusy }: { field: FlexField; value: unknown; error?: string; onBusy?: (busy: boolean) => void }) {
  const t = useTranslations('admin');
  const tw = useTranslations('work.form');
  const id = useId();
  const name = inputName(f.key);
  const wide = f.type === 'long_text' || f.type === 'multi_choice';
  const described = [f.help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined;
  const common = { id, name, 'aria-invalid': !!error, 'aria-describedby': described, required: f.required };
  const text = value === null || value === undefined ? '' : String(value);
  // A hidden choice that was saved before stays in the list, so the record can be saved again unchanged.
  const options = f.options.filter((o) => o.active || o.value === value || (Array.isArray(value) && value.includes(o.value)));
  let input: React.ReactNode;
  switch (f.type) {
    case 'long_text':
      input = <Textarea {...common} rows={3} maxLength={5000} defaultValue={text} />;
      break;
    case 'number':
    case 'money':
      input = <Input {...common} inputMode="decimal" autoComplete="off" defaultValue={text} />;
      break;
    case 'date':
      input = <Input {...common} type="date" defaultValue={text} />;
      break;
    case 'phone':
      input = <Input {...common} type="tel" inputMode="tel" autoComplete="off" maxLength={20} defaultValue={text} />;
      break;
    case 'email':
      input = <Input {...common} type="email" autoComplete="off" maxLength={254} defaultValue={text} />;
      break;
    case 'last4':
      input = <Input {...common} inputMode="numeric" autoComplete="off" maxLength={4} pattern="\d{4}" defaultValue={text} />;
      break;
    case 'choice':
    case 'branch':
    case 'staff':
      input = (
        <select {...common} defaultValue={text} className={selectClass}>
          <option value="">{t('choose')}</option>
          {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      );
      break;
    case 'yes_no':
      return (
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="flex min-h-11 items-center gap-3 pt-5">
            <Checkbox id={id} name={name} defaultChecked={value === true} aria-describedby={described} />
            <Label htmlFor={id} className="font-normal">{f.label}</Label>
          </div>
          {f.help && <p id={`${id}-help`} className="text-xs text-muted-foreground">{f.help}</p>}
          <FieldError code={error} id={`${id}-error`} />
        </div>
      );
    case 'multi_choice': {
      const chosen = Array.isArray(value) ? value.map(String) : [];
      input = (
        <fieldset aria-describedby={described} className="flex flex-wrap gap-x-5 gap-y-1">
          <legend className="sr-only">{f.label}</legend>
          {options.map((o) => (
            <label key={o.value} className="flex min-h-11 items-center gap-2 text-sm">
              <Checkbox name={name} value={o.value} defaultChecked={chosen.includes(o.value)} /> {o.label}
            </label>
          ))}
        </fieldset>
      );
      break;
    }
    case 'file':
      input = <FlexFile id={id} name={name} value={text} label={tw('savedFile')} onBusy={onBusy} />;
      break;
    default:
      input = <Input {...common} autoComplete="off" maxLength={500} defaultValue={text} />;
  }
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', wide && 'col-span-full')}>
      <Label htmlFor={id} className="gap-1 text-[13px] font-normal text-muted-foreground">
        {f.label}{f.required && <span className="text-destructive" aria-hidden>*</span>}
      </Label>
      {input}
      {f.help && <p id={`${id}-help`} className="text-xs text-muted-foreground">{f.help}</p>}
      <FieldError code={error} id={`${id}-error`} />
    </div>
  );
}

/** A file field keeps the id of the uploaded file in a hidden input. */
function FlexFile({ id, name, value, label, onBusy }: { id: string; name: string; value: string; label: string; onBusy?: (busy: boolean) => void }) {
  const [file, setFile] = useState<StoredFile | null>(value ? { id: value, name: label } : null);
  return (
    <>
      <FileField id={id} purpose="document" accept="application/pdf,image/jpeg,image/png,image/webp" value={file} onChange={setFile} onBusy={onBusy} />
      <input type="hidden" name={name} value={file?.id ?? ''} />
    </>
  );
}
