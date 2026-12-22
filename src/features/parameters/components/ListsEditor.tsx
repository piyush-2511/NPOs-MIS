'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Form, FormDialog, FormGrid, selectClass, SelectField, TextField, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { localName } from '@/lib/i18n/label';
import { cn } from '@/lib/utils';
import { saveListAction, saveValueAction } from '../actions';
import type { ListRow, ListsSetup, ValueRow } from '../queries';
import { HiddenBadge, RowButtons } from './parts';

const href = (id: string) => `/admin/parameters/lists?list=${id}`;

/** Every dropdown list of the NGO on the left, and the values of the opened one on the right. */
export function ListsEditor({ lists, open, values, usedBy }: ListsSetup) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [list, setList] = useState<ListRow | 'new' | null>(null);
  const [value, setValue] = useState<ValueRow | null>(null);
  const listSave = useSave();
  const add = useSave();
  const edit = useSave();
  const nameOf = (l: { name: string; name_hi: string | null }) => localName(locale, l.name, l.name_hi);
  const q = search.trim().toLowerCase();
  const found = lists.filter((l) => !q || `${l.name} ${l.name_hi ?? ''}`.toLowerCase().includes(q));
  const ids = values.map((v) => v.id);
  const behaves = (b: string) => (t.has(`params.behaviour.${b}`) ? t(`params.behaviour.${b}`) : b);
  const behaviours = (open?.behaviours ?? []).map((b) => ({ value: b, label: behaves(b) }));
  const current = list === 'new' ? null : list;

  return (
    <div className="grid items-start gap-3.5 lg:grid-cols-[300px_minmax(0,1fr)]">
      <Card className="flex flex-col gap-3">
        <CardBar className="mb-0">{t('params.lists')}</CardBar>
        <Button onClick={() => setList('new')}><PlusIcon aria-hidden /> {t('params.addList')}</Button>
        <select aria-label={t('params.lists')} className={cn(selectClass, 'lg:hidden')} value={open?.id ?? ''} onChange={(e) => router.push(href(e.target.value), { scroll: false })}>
          {lists.map((l) => <option key={l.id} value={l.id}>{nameOf(l)}</option>)}
        </select>
        <div className="hidden flex-col gap-2 lg:flex">
          <Input type="search" aria-label={t('params.searchLists')} placeholder={t('params.searchLists')} value={search} onChange={(e) => setSearch(e.target.value)} />
          <ul className="max-h-[60vh] overflow-y-auto">
            {found.map((l) => (
              <li key={l.id}>
                <Link href={href(l.id)} scroll={false} aria-current={l.id === open?.id ? 'true' : undefined} className={cn('flex min-h-10 items-center justify-between gap-2 rounded-md px-3 py-1.5 text-sm text-foreground no-underline hover:bg-secondary', l.id === open?.id && 'bg-selected font-semibold')}>
                  {nameOf(l)} <span className="text-xs font-normal text-muted-foreground">{l.values}</span>
                </Link>
              </li>
            ))}
            {!found.length && <li className="p-3 text-sm text-muted-foreground">{t('params.noList')}</li>}
          </ul>
        </div>
      </Card>

      {open && (
        <Card className="flex min-w-0 flex-col gap-4">
          <CardBar className="mb-0">
            {nameOf(open)}
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/15" onClick={() => setList(open)} aria-label={t('editNamed', { name: nameOf(open) })}><PencilIcon aria-hidden /> {t('params.rename')}</Button>
          </CardBar>
          <p className="text-sm text-muted-foreground">
            {usedBy.length ? t('params.usedBy', { fields: [...new Set(usedBy.map((f) => localName(locale, f.label, f.label_hi)))].join(', ') }) : t('params.notUsed')}
            {behaviours.length > 0 && <> {t('params.behaviourIntro')}</>}
          </p>
          {/* The key empties the boxes after each added value. */}
          <Form
            key={`${open.id}-${values.length}`} error={add.error === 'invalid' ? undefined : add.error}
            onSubmit={(v) => add.save(() => saveValueAction({ ...v, list_id: open.id }), () => toast.success(t('saved', { name: String(v.label) })))}
          >
            <div className="grid items-start gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
              <TextField name="label" label={t('params.newValue')} required maxLength={160} error={add.fields.label} />
              <TextField name="label_hi" label={t('params.inHindi')} lang="hi" maxLength={160} error={add.fields.label_hi} />
              {behaviours.length > 0 ? <SelectField name="behaviour" label={t('params.behavesLike')} required empty={t('choose')} options={behaviours} defaultValue="" error={add.fields.behaviour} /> : <span className="hidden xl:block" />}
              <Button type="submit" className="xl:mt-[22px]" disabled={add.pending}>{t('add')}</Button>
            </div>
          </Form>
          <ul className="divide-y divide-border/60 rounded-md border border-border">
            {values.map((v, i) => {
              const name = localName(locale, v.label, v.label_hi);
              return (
                <li key={v.id} className="flex flex-wrap items-center gap-x-3 px-3 py-1">
                  <span className="flex min-w-40 flex-1 flex-wrap items-center gap-2 text-sm font-medium">
                    {name}
                    {v.behaviour && <Badge tone="info">{behaves(v.behaviour)}</Badge>}
                    <HiddenBadge active={v.active} />
                  </span>
                  <span className="flex flex-wrap">
                    <Button variant="ghost" size="sm" onClick={() => setValue(v)} aria-label={t('editNamed', { name })}><PencilIcon aria-hidden /> {t('edit')}</Button>
                    <RowButtons table="lookup_values" ids={ids} index={i} name={name} active={v.active} />
                  </span>
                </li>
              );
            })}
            {!values.length && <li className="p-4 text-center text-sm text-muted-foreground">{t('params.noValues')}</li>}
          </ul>
        </Card>
      )}

      {list && (
        <FormDialog
          title={current ? t('params.rename') : t('params.addList')} onClose={() => { listSave.clear(); setList(null); }} error={listSave.error} pending={listSave.pending} submitLabel={t('submit')}
          onSubmit={(v) =>
            listSave.save(() => saveListAction({ ...v, id: current?.id }), ({ id }) => {
              toast.success(t('saved', { name: String(v.name) }));
              setList(null);
              if (!current) router.push(href(id), { scroll: false });
            })
          }
        >
          <FormGrid narrow>
            <TextField name="name" label={t('params.listName')} required maxLength={80} defaultValue={current?.name} error={listSave.fields.name} />
            <TextField name="name_hi" label={t('params.inHindi')} lang="hi" maxLength={80} defaultValue={current?.name_hi ?? ''} error={listSave.fields.name_hi} />
          </FormGrid>
        </FormDialog>
      )}
      {open && value && (
        <FormDialog
          title={t('params.editValue')} intro={nameOf(open)} onClose={() => { edit.clear(); setValue(null); }} error={edit.error} pending={edit.pending} submitLabel={t('submit')}
          onSubmit={(v) => edit.save(() => saveValueAction({ ...v, id: value.id, list_id: open.id }), () => { toast.success(t('saved', { name: String(v.label) })); setValue(null); })}
        >
          <p className="text-sm text-muted-foreground">{t('params.editValueHint')}</p>
          <FormGrid narrow>
            <TextField name="label" label={t('params.value')} required maxLength={160} defaultValue={value.label} error={edit.fields.label} />
            <TextField name="label_hi" label={t('params.inHindi')} lang="hi" maxLength={160} defaultValue={value.label_hi ?? ''} error={edit.fields.label_hi} />
            <TextField name="code" label={t('params.code')} hint={t('params.codeHint')} maxLength={20} defaultValue={value.code ?? ''} error={edit.fields.code} />
          </FormGrid>
        </FormDialog>
      )}
    </div>
  );
}
