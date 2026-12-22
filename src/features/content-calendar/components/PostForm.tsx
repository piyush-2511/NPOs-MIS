'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { Form, FormGrid, FormSection, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { PhotoPicker } from '@/features/photos/components/PhotoPicker';
import type { PickPhoto } from '@/features/photos/queries';
import { activeOptions } from '@/lib/forms/options';
import { deletePostAction, savePostAction } from '../actions';
import type { Post, PostChoices } from '../queries';

export function PostForm({ post, photos = [], choices, date, dayName, readOnly }: { post?: Post; photos?: PickPhoto[]; choices: PostChoices; date?: string; dayName?: string; readOnly?: boolean }) {
  const t = useTranslations('mkt.post');
  const tc = useTranslations('admin');
  const router = useRouter();
  const { pending, error, fields, save } = useSave();
  const { pending: deleting, run } = useQuickSave();
  const { lists } = choices;
  const [ids, setIds] = useState(photos.map((p) => p.id));
  const [status, setStatus] = useState(post?.status_id ?? lists.post_status.find((s) => s.active && s.behaviour === 'draft')?.id ?? '');
  const behaviour = lists.post_status.find((s) => s.id === status)?.behaviour;
  const saved = lists.post_status.find((s) => s.id === post?.status_id)?.behaviour;
  const month = (d: string) => `/marketing/calendar${d ? `?month=${d.slice(0, 7)}` : ''}`;
  const pick = (name: 'platform_id' | 'format_id' | 'pillar_id' | 'goal_id' | 'stage_id', list: keyof typeof lists, required = false) => (
    <SelectField name={name} label={t(name)} required={required} options={activeOptions(lists[list], (x) => x.label, post?.[name])} empty={tc('choose')} defaultValue={post?.[name] ?? (name === 'stage_id' ? (lists[list].find((x) => x.active)?.id ?? '') : '')} error={fields[name]} />
  );
  return (
    <Card>
      <CardBar>{post ? t('edit') : t('add')}</CardBar>
      <Form error={error} onSubmit={(v) => save(() => savePostAction({ ...v, id: post?.id, photos: ids }), () => { toast.success(tc('saved', { name: String(v.title) })); router.push(month(String(v.publish_on ?? ''))); })}>
        <fieldset disabled={readOnly} className="contents">
          <FormSection title={t('post')}>
            <FormGrid>
              <TextField name="title" label={t('title')} required maxLength={160} defaultValue={post?.title ?? dayName} error={fields.title} />
              <TextField name="publish_on" type="date" label={t('publish_on')} required={behaviour !== 'draft'} defaultValue={post?.publish_on ?? date ?? ''} error={fields.publish_on} />
              {pick('platform_id', 'platform', true)}{pick('format_id', 'content_format', true)}
              <SelectField name="status_id" label={t('status_id')} required options={activeOptions(lists.post_status, (x) => x.label, post?.status_id)} value={status} onChange={(e) => setStatus(e.target.value)} error={fields.status_id} />
              {pick('stage_id', 'production_stage', true)}{pick('pillar_id', 'content_pillar')}{pick('goal_id', 'content_goal')}
              <SelectField name="program_id" label={t('program_id')} options={activeOptions(choices.programs, (x) => x.name, post?.program_id)} empty={tc('choose')} defaultValue={post?.program_id ?? ''} error={fields.program_id} />
              <SelectField name="assigned_to" label={t('assigned_to')} options={activeOptions(choices.people, (x) => x.name, post?.assigned_to)} empty={tc('choose')} defaultValue={post?.assigned_to ?? ''} error={fields.assigned_to} />
              <TextField name="day_name" label={t('day_name')} maxLength={160} defaultValue={post?.day_name ?? dayName ?? ''} error={fields.day_name} />
              {behaviour === 'published' ? <TextField name="link" type="url" label={t('link')} maxLength={500} defaultValue={post?.link ?? ''} error={fields.link} /> : <input type="hidden" name="link" value={post?.link ?? ''} />}
            </FormGrid>
          </FormSection>
          <FormSection title={t('words')}>
            <FormGrid>
              <TextAreaField name="brief" label={t('brief')} rows={3} maxLength={4000} defaultValue={post?.brief ?? ''} error={fields.brief} wide />
              <TextAreaField name="caption" label={t('caption')} rows={4} maxLength={4000} defaultValue={post?.caption ?? ''} error={fields.caption} wide />
              <TextField name="hashtags" label={t('hashtags')} maxLength={500} defaultValue={post?.hashtags ?? ''} error={fields.hashtags} />
              <TextField name="call_to_action" label={t('call_to_action')} maxLength={300} defaultValue={post?.call_to_action ?? ''} error={fields.call_to_action} />
            </FormGrid>
          </FormSection>
        </fieldset>
        <FormSection title={t('photos')}><PhotoPicker start={photos} programs={choices.programs} readOnly={readOnly} error={fields.photos} onChange={setIds} /></FormSection>
        {!readOnly && (
          <div className="flex flex-wrap justify-end gap-2">
            {post && saved !== 'published' && <Button type="button" variant="ghost" className="mr-auto" disabled={deleting} onClick={() => window.confirm(t('deleteAsk')) && run(() => deletePostAction({ id: post.id }), () => { toast.success(t('deleted')); router.push(month(post.publish_on ?? '')); })}><Trash2Icon aria-hidden /> {t('delete')}</Button>}
            <Button type="button" variant="destructive" onClick={() => router.back()}>{tc('cancel')}</Button>
            <Button type="submit" disabled={pending}>{pending ? tc('saving') : tc('submit')}</Button>
          </div>
        )}
      </Form>
    </Card>
  );
}
