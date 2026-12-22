'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ChevronLeftIcon, ChevronRightIcon, PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { FormDialog, FormGrid, SelectField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatMonth } from '@/lib/i18n/format';
import { localName } from '@/lib/i18n/label';
import { cn } from '@/lib/utils';
import { saveDayAction, setDayAction } from '../actions';
import { daysBetween, lastDay, moveMonth, weeksOf, type SpecialDay } from '../month';
import type { PostChoices, PostRow } from '../queries';
import { postTone } from './tone';

/** A month with its posts and special days. On a phone only the days with something in them are listed. */
export function MonthView({ month, today, posts, days, canEdit }: { month: string; today: string; posts: PostRow[]; days: SpecialDay[]; canEdit: boolean }) {
  const t = useTranslations('mkt.calendar');
  const locale = useLocale() as Locale;
  const special = daysBetween(days, `${month}-01`, lastDay(month));
  const weekday = new Intl.DateTimeFormat(locale === 'hi' ? 'hi-IN' : 'en-IN', { weekday: 'short', timeZone: 'UTC' });
  // 1 January 2024 was a Monday.
  const names = Array.from({ length: 7 }, (_, i) => weekday.format(new Date(Date.UTC(2024, 0, 1 + i))));
  const move = (by: number, Icon: typeof ChevronLeftIcon, label: string) => <Button asChild variant="quiet"><Link href={`/marketing/calendar?month=${moveMonth(month, by)}`} aria-label={label} className="no-underline"><Icon aria-hidden /></Link></Button>;
  const cell = (d: string) => ({ posts: posts.filter((p) => p.publish_on === d), special: special.filter((s) => s.date === d) });
  return (
    <Card>
      <div className="flex items-center justify-between gap-2">{move(-1, ChevronLeftIcon, t('previous'))}<h2 className="text-lg font-bold">{formatMonth(`${month}-01`, locale)}</h2>{move(1, ChevronRightIcon, t('next'))}</div>
      <table className="w-full table-fixed border-collapse max-md:block">
        <caption className="sr-only">{formatMonth(`${month}-01`, locale)}</caption>
        <thead className="max-md:hidden"><tr>{names.map((n) => <th key={n} scope="col" className="p-1.5 text-left text-xs text-muted-foreground">{n}</th>)}</tr></thead>
        <tbody className="max-md:flex max-md:flex-col max-md:gap-2">
          {weeksOf(month).map((week, i) => (
            <tr key={i} className="max-md:contents">
              {week.map((d, j) => {
                if (!d) return <td key={j} className="border border-border bg-muted/40 max-md:hidden" />;
                const { posts: own, special: sp } = cell(d);
                return (
                  <td key={d} className={cn('h-24 border border-border p-1.5 align-top text-sm max-md:block max-md:h-auto max-md:rounded-md', d === today && 'outline-2 -outline-offset-2 outline-green', !own.length && !sp.length && d !== today && 'max-md:hidden')}>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{Number(d.slice(8))}<span className="md:hidden"> {names[j]}</span>{d === today && <span className="sr-only"> {t('today')}</span>}</span>
                      {canEdit && <Link href={`/marketing/calendar/new?date=${d}`} aria-label={t('addOn', { date: formatDate(d, locale) })} className="grid size-7 place-items-center rounded text-muted-foreground hover:bg-muted"><PlusIcon className="size-4" aria-hidden /></Link>}
                    </div>
                    {sp.map((s) => <p key={s.id} className="text-xs text-muted-foreground">{localName(locale, s.name, s.name_hi)}</p>)}
                    {own.map((p) => <Link key={p.id} href={`/marketing/calendar/${p.id}`} className="mt-1 block truncate rounded bg-info-bg px-1.5 py-1 text-xs text-info-fg" title={p.title}>{p.title}</Link>)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

export function PostTable({ posts, choices }: { posts: PostRow[]; choices: PostChoices }) {
  const t = useTranslations('mkt.post');
  const tl = useTranslations('mkt.calendar');
  const locale = useLocale() as Locale;
  const label = (k: keyof PostChoices['lists'], v: string | null) => choices.lists[k].find((x) => x.id === v)?.label ?? '';
  return (
    <Card>
      <CardBar>{tl('list')}</CardBar>
      <PlainTable caption={tl('list')} empty={tl('none')} headers={[t('publish_on'), t('title'), t('platform_id'), t('format_id'), t('stage_id'), t('photos'), t('status_id')]}
        rows={posts.map((p) => ({ key: p.id, cells: [p.publish_on ? formatDate(p.publish_on, locale) : tl('noDate'), <Link key="t" href={`/marketing/calendar/${p.id}`} className="font-medium">{p.title}</Link>, label('platform', p.platform_id), label('content_format', p.format_id), label('production_stage', p.stage_id), p.photos || '',
          <Badge key="s" tone={postTone(choices.lists.post_status.find((s) => s.id === p.status_id)?.behaviour)}>{label('post_status', p.status_id)}</Badge>] }))} />
    </Card>
  );
}

/** The days the NGO plans around. Moving festivals get a year; the others come back every year. */
export function DaysCard({ days, month, canEdit }: { days: SpecialDay[]; month: string; canEdit: boolean }) {
  const t = useTranslations('mkt.days');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [editing, setEditing] = useState<SpecialDay | 'new' | null>(null);
  const { pending: switching, run } = useQuickSave();
  const { pending, error, fields, save } = useSave();
  const now = Number(month.slice(5));
  const own = days.filter((d) => d.month === now && (d.year === null || d.year === Number(month.slice(0, 4))));
  const item = editing === 'new' ? undefined : (editing ?? undefined);
  return (
    <Card>
      <CardBar>{t('title')}{canEdit && <Button size="sm" variant="quiet" onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('add')}</Button>}</CardBar>
      <PlainTable caption={t('title')} empty={t('none')} headers={[t('date'), t('name'), tc('status'), ...(canEdit ? [tc('actions')] : [])]}
        rows={own.map((d) => ({ key: d.id, cells: [`${d.day} ${formatMonth(`2024-${String(d.month).padStart(2, '0')}-01`, locale, true)}${d.year ? ` ${d.year}` : ''}`, localName(locale, d.name, d.name_hi), <Badge key="b" tone={d.active ? 'ok' : 'neutral'}>{d.active ? tc('active') : tc('inactive')}</Badge>,
          ...(canEdit ? [<div key="a" className="flex gap-1"><Button size="sm" variant="ghost" aria-label={tc('editNamed', { name: d.name })} onClick={() => setEditing(d)}><PencilIcon aria-hidden /></Button><Button size="sm" variant="ghost" disabled={switching} onClick={() => run(() => setDayAction({ id: d.id, active: !d.active }), () => toast.success(tc('savedShort')))}>{d.active ? tc('switchOff') : tc('switchOn')}</Button></div>] : [])] }))} />
      {editing && (
        <FormDialog title={item ? t('edit') : t('add')} intro={t('intro')} onClose={() => setEditing(null)} pending={pending} error={error} submitLabel={tc('save')} onSubmit={(v) => save(() => saveDayAction({ ...v, id: item?.id }), () => { toast.success(tc('savedShort')); setEditing(null); })}>
          <FormGrid narrow>
            <TextField name="name" label={t('name')} required maxLength={160} defaultValue={item?.name} error={fields.name} />
            <TextField name="name_hi" lang="hi" label={t('nameHi')} maxLength={160} defaultValue={item?.name_hi ?? ''} error={fields.name_hi} />
            <TextField name="day" type="number" min={1} max={31} label={t('day')} required defaultValue={item?.day} error={fields.day} />
            <SelectField name="month" label={t('month')} required options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: formatMonth(`2024-${String(i + 1).padStart(2, '0')}-01`, locale).replace(/ ?2024/, '') }))} defaultValue={item?.month ?? now} error={fields.month} />
            <TextField name="year" inputMode="numeric" label={t('year')} hint={t('yearHint')} defaultValue={item?.year ?? ''} error={fields.year} />
          </FormGrid>
        </FormDialog>
      )}
    </Card>
  );
}
