'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { LockIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/i18n/format';
import { useCan } from '@/hooks/useCan';
import { addNoteAction, markFollowUpAction } from '../actions';
import type { Note } from '../queries';
import { NOTE_KINDS } from '../schema';

/** Case notes on a person: visits, calls, incidents, with an optional follow-up date. Confidential notes are restricted. */
export function NotesPanel({ beneficiaryId, notes, names }: { beneficiaryId: string; notes: Note[]; names: Record<string, string> }) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const canWrite = useCan('program.notes.write');
  const [kind, setKind] = useState<(typeof NOTE_KINDS)[number]>('note');
  const [confidential, setConfidential] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      {canWrite && (
        <form className="flex flex-col gap-2 rounded-xl bg-card p-4 shadow-sm" action={(fd) => start(async () => {
          const r = await addNoteAction({ beneficiaryId, kind, body: fd.get('body'), followUpOn: fd.get('followUpOn'), confidential });
          if (!r.ok) return void toast.error(t(`errors.${Object.values(r.fieldErrors ?? {})[0] ?? r.error}`));
          toast.success(t('notes.saved'));
          setConfidential(false);
          router.refresh();
        })}>
          <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={t('notes.kind')}>
            {NOTE_KINDS.map((k) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}
                className={`min-h-9 rounded-full border px-3 text-xs ${kind === k ? 'border-primary bg-primary text-primary-foreground' : 'border-border'}`}>{t(`notes.kinds.${k}`)}</button>
            ))}
          </div>
          <Textarea name="body" aria-label={t('notes.body')} placeholder={t('notes.body')} required maxLength={4000} className="min-h-20" />
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1"><Label htmlFor="nt-fu" className="text-xs">{t('notes.followUpOn')}</Label><Input id="nt-fu" name="followUpOn" type="date" /></div>
            <label className="flex min-h-11 items-center gap-2 text-sm"><Checkbox checked={confidential} onCheckedChange={(v) => setConfidential(v === true)} /> {t('notes.confidential')}</label>
            <Button type="submit" disabled={pending}>{t('notes.add')}</Button>
          </div>
        </form>
      )}
      <ul className="flex flex-col gap-2">
        {notes.length === 0 && <li className="text-sm text-muted-foreground">{t('notes.none')}</li>}
        {notes.map((n) => (
          <li key={n.id} className="rounded-xl bg-card p-4 text-sm shadow-sm">
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{t(`notes.kinds.${n.kind}`)}</span>
              <span>{formatDate(n.createdAt, lc)}</span>
              <span>{names[n.createdBy] ?? ''}</span>
              {n.confidential && <span className="inline-flex items-center gap-1"><LockIcon className="size-3" aria-hidden /> {t('notes.confidential')}</span>}
            </p>
            <p className="mt-1 whitespace-pre-wrap">{n.body}</p>
            {n.followUpOn && (
              <label className="mt-2 flex items-center gap-2 text-xs">
                <Checkbox checked={n.done} onCheckedChange={(v) => start(async () => { await markFollowUpAction({ noteId: n.id, done: v === true }); router.refresh(); })} />
                {t('notes.followUpLine', { date: formatDate(n.followUpOn, lc) })}
              </label>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
