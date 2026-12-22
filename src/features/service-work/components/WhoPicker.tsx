'use client';

import { useEffect, useId, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { FieldError, SelectField, TextField } from '@/components/patterns/Form';
import { Label } from '@/components/ui/label';
import { findBeneficiariesAction } from '@/features/beneficiary-file/actions';
import { cn } from '@/lib/utils';

export type Chosen = { kind: 'beneficiary' | 'batch'; id: string; name: string; branch_id: string };
type Batch = { id: string; name: string; branch_id: string; active: boolean };

/**
 * Who a service or session is for: a beneficiary, found by name, file number or phone, or an open batch.
 * Sends `for` and `who`. When the page already knows who it is, `fixed` shows the name and nothing can be changed.
 */
export function WhoPicker({ fixed, batches, allowBatch = true, error, onChange }: {
  fixed?: Chosen | null; batches: Batch[]; allowBatch?: boolean; error?: string; onChange?: (c: Chosen | null) => void;
}) {
  const t = useTranslations('work.svc');
  const tc = useTranslations('admin');
  const [kind, setKind] = useState<'beneficiary' | 'batch'>(fixed?.kind ?? 'beneficiary');
  const [chosen, setChosen] = useState<Chosen | null>(fixed ?? null);
  const [text, setText] = useState('');
  const [found, setFound] = useState<{ id: string; name: string; file_no: string; phone: string | null; branch_id: string }[]>([]);
  const [pending, start] = useTransition();
  const listId = useId();

  useEffect(() => {
    if (fixed || kind !== 'beneficiary' || text.trim().length < 2) return;
    const timer = setTimeout(() => start(async () => {
      const res = await findBeneficiariesAction({ q: text });
      setFound(res.ok ? res.data : []);
    }), 300);
    return () => clearTimeout(timer);
  }, [text, kind, fixed]);

  const pick = (c: Chosen | null) => { setChosen(c); onChange?.(c); };

  if (fixed) {
    return (
      <>
        <input type="hidden" name="for" value={fixed.kind} />
        <input type="hidden" name="who" value={fixed.id} />
        <TextField name="who_shown" label={fixed.kind === 'batch' ? t('batch') : t('beneficiary')} value={fixed.name} readOnly />
      </>
    );
  }
  return (
    <>
      <input type="hidden" name="for" value={kind} />
      <input type="hidden" name="who" value={chosen?.id ?? ''} />
      {allowBatch && (
        <fieldset className="flex flex-col gap-1.5">
          <legend className="text-sm font-medium">{t('forWhom')}</legend>
          <div className="flex min-h-11 items-center gap-4">
            {(['beneficiary', 'batch'] as const).map((k) => (
              <label key={k} className="flex items-center gap-2 text-sm">
                <input type="radio" name="for_choice" value={k} checked={kind === k} onChange={() => { setKind(k); pick(null); }} className="size-4 accent-primary" />
                {t(k)}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {kind === 'batch' ? (
        <SelectField
          name="batch_choice" label={t('batch')} required options={batches.filter((b) => b.active).map((b) => ({ value: b.id, label: b.name }))} empty={tc('choose')}
          value={chosen?.id ?? ''} error={error}
          onChange={(e) => { const b = batches.find((x) => x.id === e.target.value); pick(b ? { kind: 'batch', id: b.id, name: b.name, branch_id: b.branch_id } : null); }}
        />
      ) : (
        <div className="relative flex flex-col gap-1.5">
          <Label htmlFor={`${listId}-q`}>{t('beneficiary')} <span aria-hidden className="text-bad-fg">*</span></Label>
          <input
            id={`${listId}-q`} role="combobox" aria-expanded={!chosen && found.length > 0} aria-controls={listId} aria-autocomplete="list" autoComplete="off"
            aria-invalid={!!error} aria-describedby={error ? `${listId}-e` : undefined}
            className="h-11 rounded-md border border-input bg-background px-3 text-sm"
            placeholder={t('findBeneficiary')} value={chosen ? chosen.name : text}
            onChange={(e) => { setText(e.target.value); if (chosen) pick(null); }}
          />
          {!chosen && text.trim().length >= 2 && (
            <ul id={listId} role="listbox" aria-label={t('beneficiary')} className="absolute top-full z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-border bg-card shadow-md">
              {pending && <li className="px-3 py-2 text-sm text-muted-foreground">{t('searching')}</li>}
              {!pending && !found.length && <li className="px-3 py-2 text-sm text-muted-foreground">{t('noneFound')}</li>}
              {found.map((b) => (
                <li key={b.id} role="option" aria-selected={false}>
                  <button type="button" className={cn('block w-full px-3 py-2 text-left text-sm hover:bg-muted')}
                    onClick={() => pick({ kind: 'beneficiary', id: b.id, name: `${b.name} (${b.file_no})`, branch_id: b.branch_id })}>
                    <span className="font-medium">{b.name}</span> <span className="text-muted-foreground">{b.file_no}{b.phone ? ` · ${b.phone}` : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <FieldError id={`${listId}-e`} code={error} />
        </div>
      )}
    </>
  );
}
