'use client';

import { useId, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Label } from '@/components/ui/label';
import { FieldError } from './Form';
import { FileField, type StoredFile } from './FileField';

/** One attached file in a normal form: uploads at once and sends the file's id as `name`. */
export function FileBox({ name, label, value, error, onBusy }: { name: string; label: string; value?: string | null; error?: string; onBusy?: (busy: boolean) => void }) {
  const t = useTranslations('work.form');
  const id = useId();
  const [file, setFile] = useState<StoredFile | null>(value ? { id: value, name: t('savedFile') } : null);
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Label htmlFor={id} className="gap-1 text-[13px] font-normal text-muted-foreground">{label}</Label>
      <FileField id={id} purpose="document" accept="application/pdf,image/jpeg,image/png,image/webp" value={file} onChange={setFile} onBusy={onBusy} />
      <input type="hidden" name={name} value={file?.id ?? ''} />
      <FieldError code={error} />
    </div>
  );
}
