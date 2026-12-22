'use client';

import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { FieldError } from './Form';
import { FileField, type StoredFile } from './FileField';

/** A bill: a PDF, or a photo that is made smaller before it is sent. On a phone this also offers the camera. */
export function BillField({ label, hint, error, value, onChange, onBusy }: {
  label: string; hint?: string; error?: string; value: StoredFile | null; onChange: (f: StoredFile | null) => void; onBusy: (busy: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="text-[13px] font-normal text-muted-foreground">{label}</Label>
      <FileField id={id} purpose="bill" accept="application/pdf,image/*" value={value} onChange={onChange} onBusy={onBusy} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <FieldError code={error} />
    </div>
  );
}
