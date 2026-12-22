'use client';

import { useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { DownloadIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ActionResult } from '@/lib/actions/result';
import { downloadBase64, type FilePayload } from './ExportMenu';

/** Asks the server to make a file and saves it on the computer. */
export function DownloadButton({ label, make, variant = 'quiet', size }: {
  label: string; make: () => Promise<ActionResult<FilePayload>>; variant?: 'quiet' | 'outline' | 'ghost' | 'default'; size?: 'sm';
}) {
  const t = useTranslations('engine.export');
  const tError = useTranslations('admin.errors');
  const [pending, start] = useTransition();
  return (
    <Button
      type="button" variant={variant} size={size} disabled={pending}
      onClick={() => start(async () => {
        const res = await make();
        if (res.ok) downloadBase64(res.data);
        else toast.error(tError(res.error));
      })}
    >
      <DownloadIcon aria-hidden /> {pending ? t('preparing') : label}
    </Button>
  );
}
