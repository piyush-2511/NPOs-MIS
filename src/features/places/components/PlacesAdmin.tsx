'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CheckIcon, GitMergeIcon, PencilIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/patterns/EmptyState';
import { formatDate } from '@/lib/i18n/format';
import { renamePlaceAction, resolveSuggestionAction } from '../actions';
import type { PlaceOption, SuggestionRow } from '../queries';

const pct = (score: number) => `${Math.round(score * 100)}%`;

/** Admin → Places: approve suggested names, merge near-duplicates into the directory place, and rename own places. */
export function PlacesAdmin({ suggestions, own, names }: { suggestions: SuggestionRow[]; own: PlaceOption[]; names: Record<string, string> }) {
  const t = useTranslations('places');
  const locale = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editing, setEditing] = useState<string | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(t(`errors.${res.error ?? 'generic'}`));
      toast.success(msg);
      router.refresh();
    });
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <section className="flex flex-col gap-3" aria-labelledby="sg-title">
        <h2 id="sg-title" className="text-[17px] font-semibold">
          {t('admin.pending', { n: suggestions.length })}
        </h2>
        {suggestions.length === 0 ? (
          <EmptyState title={t('admin.noneTitle')} body={t('admin.noneBody')} />
        ) : (
          suggestions.map((s) => (
            <article key={s.id} className="flex flex-col gap-3 rounded-xl bg-card p-5 shadow-sm">
              <div>
                <h3 className="font-semibold">
                  {s.name}
                  {s.nameHi ? ` · ${s.nameHi}` : ''}
                </h3>
                <p className="text-sm text-muted-foreground">
                  {t(`levels.${s.level}`)} · {s.parentPath}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t('admin.by', { name: (s.createdBy && names[s.createdBy]) || '—', date: formatDate(s.createdAt, locale) })}
                </p>
                {s.note && <p className="mt-1 text-sm">{s.note}</p>}
              </div>
              {s.similar.length > 0 && (
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-medium">{t('admin.similar')}</p>
                  {s.similar.map((m) => (
                    <div key={m.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-secondary px-3 py-2 text-sm">
                      <span className="flex-1">
                        {m.path} <span className="font-mono text-xs text-muted-foreground">{pct(m.score)}</span>
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() => run(() => resolveSuggestionAction({ suggestionId: s.id, decision: 'merge', mergeInto: m.id }), t('admin.merged'))}
                      >
                        <GitMergeIcon aria-hidden /> {t('admin.merge')}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <Button disabled={pending} onClick={() => run(() => resolveSuggestionAction({ suggestionId: s.id, decision: 'approve' }), t('admin.approved'))}>
                  <CheckIcon aria-hidden /> {t('admin.approve')}
                </Button>
                <Button variant="outline" disabled={pending} onClick={() => run(() => resolveSuggestionAction({ suggestionId: s.id, decision: 'reject' }), t('admin.rejected'))}>
                  <XIcon aria-hidden /> {t('admin.reject')}
                </Button>
              </div>
            </article>
          ))
        )}
      </section>
      <section className="flex h-fit flex-col gap-3 rounded-xl bg-card p-5 shadow-sm" aria-labelledby="own-title">
        <h2 id="own-title" className="text-[17px] font-semibold">
          {t('admin.own')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('admin.ownIntro')}</p>
        {own.length === 0 && <p className="text-sm text-muted-foreground">{t('admin.ownNone')}</p>}
        <ul className="flex flex-col divide-y divide-border">
          {own.map((p) => (
            <li key={p.id} className="py-2 text-sm">
              {editing === p.id ? (
                <form
                  className="flex flex-col gap-2"
                  action={(fd) =>
                    run(async () => {
                      const r = await renamePlaceAction({ placeId: p.id, name: fd.get('name'), nameHi: fd.get('nameHi') });
                      if (r.ok) setEditing(null);
                      return r;
                    }, t('admin.renamed'))
                  }
                >
                  <Input name="name" defaultValue={p.name} aria-label={t('suggest.name')} required />
                  <Input name="nameHi" defaultValue={p.nameHi ?? ''} aria-label={t('suggest.nameHi')} lang="hi" />
                  <Button type="submit" size="sm" disabled={pending}>
                    {t('admin.save')}
                  </Button>
                </form>
              ) : (
                <div className="flex items-center gap-2">
                  <span className="flex-1">{p.path}</span>
                  <Button size="icon" variant="ghost" aria-label={t('admin.rename', { name: p.name })} onClick={() => setEditing(p.id)}>
                    <PencilIcon aria-hidden />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
