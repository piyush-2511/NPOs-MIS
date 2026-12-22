'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Form, FormGrid, TextField } from './Form';

/** From and To above a report. The choice stays in the address, so it can be shared. `children` adds more choices. */
export function PeriodForm({ from, to, button, children }: { from: string; to: string; button: string; children?: React.ReactNode }) {
  const t = useTranslations('finance.reports');
  const router = useRouter();
  const path = usePathname();
  return (
    <Card>
      <Form key={`${from}${to}`} onSubmit={(v) => router.push(`${path}?${new URLSearchParams(Object.entries(v).filter(([, x]) => x) as [string, string][])}`, { scroll: false })}>
        <FormGrid>
          <TextField name="from" type="date" label={t('from')} defaultValue={from} required />
          <TextField name="to" type="date" label={t('to')} defaultValue={to} required />
          {children}
        </FormGrid>
        <div className="flex justify-end"><Button type="submit">{button}</Button></div>
      </Form>
    </Card>
  );
}
