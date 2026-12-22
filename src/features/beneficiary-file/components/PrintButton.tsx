'use client';

import { useTranslations } from 'next-intl';
import { PrinterIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function PrintButton() {
  const t = useTranslations('work');
  return <Button type="button" onClick={() => window.print()}><PrinterIcon aria-hidden /> {t('print')}</Button>;
}
