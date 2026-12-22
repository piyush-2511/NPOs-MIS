'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { FieldError, Form, FormGrid, FormSection, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { PhotoPicker } from '@/features/photos/components/PhotoPicker';
import type { PickPhoto } from '@/features/photos/queries';
import { activeOptions } from '@/lib/forms/options';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import type { ListValue } from '@/lib/org/lists';
import { deleteStoryAction, saveStoryAction } from '../actions';
import type { Story, StoryChoices, StoryRow } from '../queries';

export function StoryList({ choices, canEdit, ...table }: { rows: StoryRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; choices: StoryChoices; canEdit: boolean }) {
  const t = useTranslations('mkt.story');
  const locale = useLocale() as Locale;
  const label = (k: keyof StoryChoices['lists'], v: string) => choices.lists[k].find((x) => x.id === v)?.label ?? '';
  const badge = (s: StoryRow) => { const b = choices.lists.story_status.find((x) => x.id === s.status_id)?.behaviour; return <Badge tone={b === 'published' ? 'ok' : b === 'ready' ? 'info' : 'neutral'}>{label('story_status', s.status_id)}</Badge>; };
  const columns: Column<StoryRow>[] = [
    { key: 'title', label: t('title'), cell: (s) => <><Link href={`/marketing/stories/${s.id}`} className="font-medium">{s.title}</Link>{s.summary && <span className="line-clamp-2 text-xs text-muted-foreground">{s.summary}</span>}</>, sortable: true, locked: true },
    { key: 'kind', label: t('kind_id'), cell: (s) => label('story_kind', s.kind_id) }, { key: 'language', label: t('language_id'), cell: (s) => label('story_language', s.language_id) },
    { key: 'photos', label: t('photos'), cell: (s) => s.photos, align: 'right' }, { key: 'updated_at', label: t('changed'), cell: (s) => formatDate(s.updated_at, locale), sortable: true }, { key: 'status', label: t('status_id'), cell: badge, locked: true },
  ];
  return (
    <DataTable {...table} columns={columns} rowKey={(s) => s.id} viewKey="stories" empty={t('none')} mobileTitle={(s) => <span className="flex flex-wrap items-center gap-2">{s.title} {badge(s)}</span>} mobileSubtitle={(s) => label('story_kind', s.kind_id)}
      toolbar={canEdit && <Button asChild><Link href="/marketing/stories/new" className="no-underline"><PlusIcon aria-hidden /> {t('add')}</Link></Button>} />
  );
}

function Ticks({ name, legend, list, start, error }: { name: string; legend: string; list: ListValue[]; start: string[]; error?: string }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-[13px] text-muted-foreground">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {list.filter((x) => x.active || start.includes(x.id)).map((x) => (
          <label key={x.id} className="flex min-h-10 cursor-pointer items-center gap-2 rounded-md border border-border px-3 text-sm has-checked:bg-muted">
            <input type="checkbox" name={name} value={x.id} defaultChecked={start.includes(x.id)} className="size-4 accent-primary" />{x.label}
          </label>
        ))}
      </div>
      <FieldError code={error} />
    </fieldset>
  );
}

/** A story, a case study, or a campaign. A campaign also has a plan. */
export function StoryForm({ story, photos = [], choices, readOnly }: { story?: Story; photos?: PickPhoto[]; choices: StoryChoices; readOnly?: boolean }) {
  const t = useTranslations('mkt.story');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const { pending: deleting, run } = useQuickSave();
  const { lists } = choices;
  const [ids, setIds] = useState(photos.map((p) => p.id));
  const [kind, setKind] = useState(story?.kind_id ?? lists.story_kind.find((k) => k.active)?.id ?? '');
  const campaign = lists.story_kind.find((k) => k.id === kind)?.behaviour === 'campaign';
  const published = lists.story_status.find((s) => s.id === story?.status_id)?.behaviour === 'published';
  return (
    <Card>
      <CardBar>{story ? t('edit') : t('add')}</CardBar>
      <Form error={error}
        // The plan of a campaign is kept when its boxes are hidden.
        onSubmit={(v, fd) => save(() => saveStoryAction({ goal: story?.goal, audience: story?.audience, key_messages: story?.key_messages, timeline: story?.timeline, hashtags: story?.hashtags, ...v, id: story?.id, photos: ids, themes: fd.getAll('themes').map(String), channels: campaign ? fd.getAll('channels').map(String) : (story?.channels ?? []) }),
          () => { toast.success(tc('saved', { name: String(v.title) })); router.push('/marketing/stories'); })}>
        <fieldset disabled={readOnly} className="contents">
          <FormSection title={t('story')}>
            <FormGrid>
              <SelectField name="kind_id" label={t('kind_id')} required options={activeOptions(lists.story_kind, (x) => x.label, story?.kind_id)} value={kind} onChange={(e) => setKind(e.target.value)} error={fields.kind_id} />
              <TextField name="title" label={t('title')} required maxLength={160} defaultValue={story?.title} error={fields.title} />
              <SelectField name="language_id" label={t('language_id')} required options={activeOptions(lists.story_language, (x) => x.label, story?.language_id)} defaultValue={story?.language_id} error={fields.language_id} />
              <SelectField name="status_id" label={t('status_id')} required options={activeOptions(lists.story_status, (x) => x.label, story?.status_id)} defaultValue={story?.status_id} error={fields.status_id} />
              <SelectField name="program_id" label={t('program_id')} options={activeOptions(choices.programs, (x) => x.name, story?.program_id)} empty={tc('choose')} defaultValue={story?.program_id ?? ''} error={fields.program_id} />
              <TextField name="published_link" type="url" label={t('published_link')} maxLength={500} defaultValue={story?.published_link ?? ''} error={fields.published_link} />
              <TextAreaField name="summary" label={t('summary')} rows={2} maxLength={1000} defaultValue={story?.summary ?? ''} error={fields.summary} wide />
              <TextAreaField name="story_text" label={t('story_text')} rows={10} maxLength={20000} defaultValue={story?.story_text ?? ''} error={fields.story_text} wide />
            </FormGrid>
            <Ticks name="themes" legend={t('themes')} list={lists.problem_theme} start={story?.themes ?? []} error={fields.themes} />
          </FormSection>
          {campaign && (
            <FormSection title={t('plan')}>
              <FormGrid>
                <TextField name="goal" label={t('goal')} maxLength={300} defaultValue={story?.goal ?? ''} error={fields.goal} />
                <TextField name="timeline" label={t('timeline')} maxLength={300} defaultValue={story?.timeline ?? ''} error={fields.timeline} />
                <TextField name="hashtags" label={t('hashtags')} maxLength={500} defaultValue={story?.hashtags ?? ''} error={fields.hashtags} />
                <TextAreaField name="audience" label={t('audience')} rows={2} maxLength={1000} defaultValue={story?.audience ?? ''} error={fields.audience} wide />
                <TextAreaField name="key_messages" label={t('key_messages')} rows={3} maxLength={2000} defaultValue={story?.key_messages ?? ''} error={fields.key_messages} wide />
              </FormGrid>
              <Ticks name="channels" legend={t('channels')} list={lists.platform} start={story?.channels ?? []} error={fields.channels} />
            </FormSection>
          )}
        </fieldset>
        <FormSection title={t('photos')}><PhotoPicker start={photos} programs={choices.programs} readOnly={readOnly} error={fields.photos} onChange={setIds} /></FormSection>
        {!readOnly && (
          <div className="flex flex-wrap justify-end gap-2">
            {story && !published && <Button type="button" variant="ghost" className="mr-auto" disabled={deleting} onClick={() => window.confirm(t('deleteAsk')) && run(() => deleteStoryAction({ id: story.id }), () => { toast.success(t('deleted')); router.push('/marketing/stories'); })}><Trash2Icon aria-hidden /> {t('delete')}</Button>}
            <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
            <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('submit')}</Button>
          </div>
        )}
      </Form>
    </Card>
  );
}
