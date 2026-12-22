'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronDownIcon, LockIcon, PencilIcon, PlusIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { localName } from '@/lib/i18n/label';
import { cn } from '@/lib/utils';
import type { Field, FormSetup, Section } from '../queries';
import { FieldDialog, SectionDialog } from './FormDialogs';
import { HiddenBadge, RowButtons } from './parts';

type Open = { kind: 'section'; section?: Section } | { kind: 'field'; section: Section; field?: Field } | null;

/** The tabs of a form and the fields in each, in the order people see them. */
export function FormPanel({ entity, setup }: { entity: string; setup: FormSetup }) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const [shown, setShown] = useState<string | null>(setup.sections[0]?.id ?? null);
  const [open, setOpen] = useState<Open>(null);
  const typeNames = new Map(setup.types.map((x) => [x.id, localName(locale, x.name, x.name_hi)]));
  const listNames = new Map(setup.lists.map((x) => [x.id, localName(locale, x.name, x.name_hi)]));
  const forTypes = (ids: string[]) => (ids.length ? ids.map((x) => typeNames.get(x)).filter(Boolean).join(', ') : t('params.everyType'));
  const sectionIds = setup.sections.map((s) => s.id);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">{t('params.formIntro')}</p>
        <Button onClick={() => setOpen({ kind: 'section' })}><PlusIcon aria-hidden /> {t('params.addSection')}</Button>
      </div>
      {setup.sections.map((s, i) => {
        const name = localName(locale, s.name, s.name_hi);
        const expanded = shown === s.id;
        const fieldIds = s.fields.map((f) => f.id);
        return (
          <Card key={s.id} className="p-0 sm:p-0">
            <div className="flex flex-wrap items-center gap-x-2 p-2">
              <h2 className="min-w-0 flex-1 basis-64">
                <button type="button" aria-expanded={expanded} onClick={() => setShown(expanded ? null : s.id)} className="flex min-h-11 w-full flex-wrap items-center gap-2 rounded-md px-2 text-left font-semibold hover:bg-secondary">
                  <ChevronDownIcon className={cn('size-4 transition-transform', !expanded && '-rotate-90')} aria-hidden />
                  {name}
                  <Badge tone="info">{t(`params.storage.${s.storage}`)}</Badge>
                  {s.is_private && <Badge tone="idea"><LockIcon className="mr-1 size-3" aria-hidden /> {t('params.private')}</Badge>}
                  <HiddenBadge active={s.active} />
                  <span className="text-sm font-normal text-muted-foreground">{t('params.fieldCount', { n: s.fields.length })}</span>
                </button>
              </h2>
              <div className="flex flex-wrap">
                <Button variant="ghost" size="sm" onClick={() => setOpen({ kind: 'section', section: s })} aria-label={t('editNamed', { name })}><PencilIcon aria-hidden /> {t('edit')}</Button>
                <RowButtons table="form_sections" ids={sectionIds} index={i} name={name} active={s.active} canHide={!s.fields.some((f) => f.locked)} />
              </div>
            </div>
            {expanded && (
              <div className="flex flex-col gap-3 border-t border-border p-3">
                {s.types.length > 0 && <p className="text-sm">{t('params.shownFor')}: {forTypes(s.types)}</p>}
                {s.fields.length > 0 && (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t('params.field')}</TableHead>
                        <TableHead>{t('params.fieldType')}</TableHead>
                        <TableHead className="hidden md:table-cell">{t('params.required')}</TableHead>
                        <TableHead className="hidden lg:table-cell">{t('params.shownFor')}</TableHead>
                        <TableHead>{t('actions')}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {s.fields.map((f, n) => {
                        const label = localName(locale, f.label, f.label_hi);
                        return (
                          <TableRow key={f.id}>
                            <TableCell className="font-medium"><span className="flex flex-wrap items-center gap-2">{label} <HiddenBadge active={f.active} /></span></TableCell>
                            <TableCell>{t(`params.types.${f.type}`)}{f.list_id && <span className="block text-xs text-muted-foreground">{listNames.get(f.list_id)}</span>}</TableCell>
                            <TableCell className="hidden md:table-cell">{f.required ? t('params.yes') : t('params.no')}</TableCell>
                            <TableCell className="hidden lg:table-cell">{forTypes(f.types)}</TableCell>
                            <TableCell>
                              <div className="flex flex-wrap">
                                <Button variant="ghost" size="sm" onClick={() => setOpen({ kind: 'field', section: s, field: f })} aria-label={t('editNamed', { name: label })}><PencilIcon aria-hidden /> {t('edit')}</Button>
                                <RowButtons table="form_fields" ids={fieldIds} index={n} name={label} active={f.active} canHide={!f.locked} />
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                )}
                <div><Button variant="outline" onClick={() => setOpen({ kind: 'field', section: s })}><PlusIcon aria-hidden /> {t('params.addField')}</Button></div>
              </div>
            )}
          </Card>
        );
      })}
      {open?.kind === 'section' && <SectionDialog entity={entity} section={open.section} types={setup.types} onClose={() => setOpen(null)} />}
      {open?.kind === 'field' && <FieldDialog entity={entity} section={open.section} field={open.field} setup={setup} onClose={() => setOpen(null)} />}
    </div>
  );
}
