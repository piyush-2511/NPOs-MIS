'use client';

import { useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { IdCardIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { downloadBase64 } from '@/components/patterns/ExportMenu';
import { idCardsAction } from '../actions';

/** Print ID card(s): a PDF with photo, ID and a QR code that opens the record for signed-in staff. */
export function IdCardButton({ ids, variant = 'outline', label }: { ids: string[]; variant?: 'outline' | 'default' | 'ghost'; label?: string }) {
  const t = useTranslations('program');
  const [pending, start] = useTransition();
  return (
    <Button
      variant={variant}
      disabled={pending || !ids.length}
      onClick={() =>
        start(async () => {
          const res = await idCardsAction({ beneficiaryIds: ids });
          if (!res.ok) return void toast.error(t(`errors.${res.error}`));
          downloadBase64(res.data);
        })
      }
    >
      <IdCardIcon aria-hidden /> {label ?? (ids.length > 1 ? t('card.printMany', { n: ids.length }) : t('card.print'))}
    </Button>
  );
}
