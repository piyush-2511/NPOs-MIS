'use client';

import { useId } from 'react';
import { Label } from '@/components/ui/label';
import { FieldError } from './Form';
import { FileField, type StoredFile } from './FileField';

/** An upload with its label, whose file is kept by the form around it. `FileBox` is the simpler one that keeps the file itself. */
export function FileUpload({ label, hint, error, purpose = 'document', accept = 'application/pdf,image/jpeg,image/png,image/webp', ...rest }: {
  label: string; hint?: string; error?: string; purpose?: string; accept?: string; value: StoredFile | null; onChange: (f: StoredFile | null) => void; onBusy?: (b: boolean) => void; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="col-span-full flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="text-[13px] font-normal text-muted-foreground">{label}</Label>
      <FileField id={id} purpose={purpose} accept={accept} {...rest} />
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      <FieldError code={error} />
    </div>
  );
}
