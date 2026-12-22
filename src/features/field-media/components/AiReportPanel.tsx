'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CheckIcon, SparklesIcon, XIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatusChip } from '@/components/patterns/StatusChip';
import { useCan } from '@/hooks/useCan';
import type { AiReportStatus, Json } from '@/lib/legacy/database.types';
import { reviewReportAction } from '../actions';

type Boxes = { what_happened: string; problem_seen: string; who_affected: string; result: string };
type Draft = { en: Boxes; hi?: Boxes; confirms?: string[]; headline?: string };
const KEYS = ['what_happened', 'problem_seen', 'who_affected', 'result'] as const;
const LABEL: Record<(typeof KEYS)[number], string> = { what_happened: 'whatHappened', problem_seen: 'problemSeen', who_affected: 'whoAffected', result: 'result' };

/** "[confirm: …]" gaps are highlighted so the reviewer checks them with the field worker before accepting. */
function Highlight({ text }: { text: string }) {
  const parts = text.split(/(\[confirm[^\]]*\])/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('[confirm') ? (
          <mark key={i} className="rounded bg-warn-bg px-1 text-warn-fg">
            {p}
          </mark>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

/**
 * The report as written and the AI-improved draft side by side. A reviewer accepts it (optionally after editing),
 * or rejects it; the staff text never changes. Edits and the decision are in the activity log.
 */
export function AiReportPanel({
  reportId,
  status,
  aiReport,
  acceptedReport,
  written,
}: {
  reportId: string;
  status: AiReportStatus;
  aiReport: Json | null;
  acceptedReport: Json | null;
  written: Boxes;
}) {
  const t = useTranslations('media');
  const router = useRouter();
  const canReview = useCan('media.review');
  const draft = (acceptedReport ?? aiReport) as Draft | null;
  const [edit, setEdit] = useState<Draft | null>(null);
  const [pending, start] = useTransition();
  const decide = (decision: 'accept' | 'reject', report?: Draft) =>
    start(async () => {
      const res =
        decision === 'accept'
          ? await reviewReportAction({ reportId, decision, report: { en: report!.en, hi: report!.hi, headline: report!.headline } })
          : await reviewReportAction({ reportId, decision });
      if (!res.ok) return void toast.error(t(`errors.${res.error}`));
      toast.success(decision === 'accept' ? t('ai.accepted') : t('ai.rejected'));
      setEdit(null);
      router.refresh();
    });
  const tone = { pending: 'info', ready: 'idea', accepted: 'ok', rejected: 'neutral', failed: 'bad', skipped: 'neutral' } as const;
  const column = (lang: 'en' | 'hi') => {
    const boxes = draft?.[lang];
    if (!boxes) return <p className="text-sm text-muted-foreground">{t('ai.noHindi')}</p>;
    return (
      <dl className="flex flex-col gap-3">
        {KEYS.map((k) =>
          edit ? (
            <div key={k} className="flex flex-col gap-1">
              <Label htmlFor={`ai-${lang}-${k}`}>{t(`report.${LABEL[k]}`)}</Label>
              <Textarea
                id={`ai-${lang}-${k}`}
                lang={lang}
                value={edit[lang]?.[k] ?? ''}
                onChange={(e) => setEdit({ ...edit, [lang]: { ...(edit[lang] ?? { what_happened: '', problem_seen: '', who_affected: '', result: '' }), [k]: e.target.value } })}
                maxLength={2000}
              />
            </div>
          ) : boxes[k] ? (
            <div key={k}>
              <dt className="text-[13px] text-muted-foreground">{t(`report.${LABEL[k]}`)}</dt>
              <dd className="whitespace-pre-wrap text-sm" lang={lang}>
                <Highlight text={boxes[k]} />
              </dd>
            </div>
          ) : null,
        )}
      </dl>
    );
  };
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="flex flex-col gap-3 rounded-xl bg-card p-5 shadow-sm" aria-labelledby="as-written">
        <h2 id="as-written" className="text-[17px] font-semibold">
          {t('ai.asWritten')}
        </h2>
        <dl className="flex flex-col gap-3">
          {KEYS.map((k) =>
            written[k] ? (
              <div key={k}>
                <dt className="text-[13px] text-muted-foreground">{t(`report.${LABEL[k]}`)}</dt>
                <dd className="whitespace-pre-wrap text-sm">{written[k]}</dd>
              </div>
            ) : null,
          )}
        </dl>
      </section>
      <section className="flex flex-col gap-3 rounded-xl border-2 border-dashed border-border bg-card p-5 shadow-sm" aria-labelledby="improved">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="improved" className="flex items-center gap-2 text-[17px] font-semibold">
            <SparklesIcon className="size-4" aria-hidden /> {t('ai.improved')}
          </h2>
          <StatusChip status={status} label={t(`ai.status.${status}`)} tone={tone[status]} />
        </div>
        {!draft ? (
          <p className="text-sm text-muted-foreground">{t(`ai.empty.${status === 'pending' ? 'pending' : 'none'}`)}</p>
        ) : (
          <>
            {draft.headline && <p className="font-semibold">{draft.headline}</p>}
            <Tabs defaultValue="en">
              <TabsList>
                <TabsTrigger value="en">{t('ai.english')}</TabsTrigger>
                <TabsTrigger value="hi">{t('ai.hindi')}</TabsTrigger>
              </TabsList>
              <TabsContent value="en">{column('en')}</TabsContent>
              <TabsContent value="hi">{column('hi')}</TabsContent>
            </Tabs>
            {!!draft.confirms?.length && (
              <div className="rounded-lg bg-warn-bg p-3 text-sm text-warn-fg">
                <p className="font-semibold">{t('ai.confirms')}</p>
                <ul className="list-disc pl-5">
                  {draft.confirms.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
        {canReview && (draft || status === 'skipped' || status === 'failed') && (
          <div className="flex flex-wrap gap-2">
            {edit ? (
              <>
                <Button disabled={pending} onClick={() => decide('accept', edit)}>
                  <CheckIcon aria-hidden /> {t('ai.saveAccept')}
                </Button>
                <Button variant="ghost" onClick={() => setEdit(null)}>
                  {t('ai.cancel')}
                </Button>
              </>
            ) : (
              <>
                {draft && status !== 'accepted' && (
                  <Button disabled={pending} onClick={() => decide('accept', draft)}>
                    <CheckIcon aria-hidden /> {t('ai.accept')}
                  </Button>
                )}
                <Button
                  variant="outline"
                  disabled={pending}
                  onClick={() =>
                    setEdit(
                      draft ?? {
                        en: { what_happened: written.what_happened, problem_seen: written.problem_seen, who_affected: written.who_affected, result: written.result },
                      },
                    )
                  }
                >
                  {draft ? t('ai.edit') : t('ai.writeOwn')}
                </Button>
                {draft && status !== 'rejected' && (
                  <Button variant="ghost" disabled={pending} onClick={() => decide('reject')}>
                    <XIcon aria-hidden /> {t('ai.reject')}
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
