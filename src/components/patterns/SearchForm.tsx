'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { withParams } from '@/lib/views/filters';
import { FormGrid, SelectField, TextField, type SelectOption } from './Form';

/** `param` is the name in the web address: `q` for text, `f_<key>` for a choice, `f_<key>_from` and `_to` for dates. */
export type SearchField = { param: string; label: string; type: 'text' | 'select' | 'date'; options?: SelectOption[]; advanced?: boolean };

/** The search box above every list: fill in, Search, Clear. What was searched stays in the address, so it can be shared. */
export function SearchForm({ fields }: { fields: SearchField[] }) {
  const t = useTranslations('engine.search');
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [more, setMore] = useState(() => fields.some((f) => f.advanced && sp.get(f.param)));
  const go = (values: Record<string, string | undefined>) => router.push(`${path}${withParams(sp.toString(), values)}`, { scroll: false });

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    go(Object.fromEntries(fields.map((f) => [f.param, String(fd.get(f.param) ?? '').trim() || undefined])));
  }
  const shown = fields.filter((f) => more || !f.advanced);
  return (
    <Card>
      {/* A new key after Search or Clear fills the boxes from the address again. */}
      <form key={sp.toString()} role="search" onSubmit={submit} className="flex flex-col gap-3">
        <FormGrid>
          {shown.map((f) =>
            f.type === 'select' ? (
              <SelectField key={f.param} name={f.param} label={f.label} options={f.options ?? []} empty={t('any')} defaultValue={sp.get(f.param) ?? ''} />
            ) : (
              <TextField key={f.param} name={f.param} type={f.type} label={f.label} defaultValue={sp.get(f.param) ?? ''} />
            ),
          )}
        </FormGrid>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="submit">{t('search')}</Button>
          {fields.some((f) => f.advanced) && <Button type="button" variant="quiet" onClick={() => setMore(!more)}>{more ? t('basic') : t('advanced')}</Button>}
          <Button type="button" variant="destructive" onClick={() => go(Object.fromEntries(fields.map((f) => [f.param, undefined])))}>{t('clear')}</Button>
        </div>
      </form>
    </Card>
  );
}
