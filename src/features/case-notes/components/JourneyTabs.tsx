'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { ClipboardPenIcon, SendIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate } from '@/lib/i18n/format';
import { useCan } from '@/hooks/useCan';
import { RecordAssessment } from '@/features/assessments/components/RecordAssessment';
import type { AssessmentRow, Tool } from '@/features/assessments/queries';
import { ReferDialog } from '@/features/referrals/components/ReferDialog';
import { ReferralUpdate } from '@/features/referrals/components/ReferralUpdate';
import type { ExternalProgram, ReferralRow } from '@/features/referrals/queries';
import type { Note } from '../queries';
import { NotesPanel } from './NotesPanel';

/** A person's journey beyond services: case notes, assessments over time, scheme referrals and batches. */
export function JourneyTabs({
  person,
  notes,
  names,
  assessments,
  tools,
  referrals,
  externals,
  batches,
  today,
}: {
  person: { id: string; name: string };
  notes: Note[];
  names: Record<string, string>;
  assessments: AssessmentRow[];
  tools: Tool[];
  referrals: ReferralRow[];
  externals: ExternalProgram[];
  batches: { id: string; name: string; status: string; joinedOn: string }[];
  today: string;
}) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const canAssess = useCan('program.assessments.record');
  const canRefer = useCan('program.referrals.manage');
  const row = 'flex flex-wrap items-center gap-3 px-4 py-3 text-sm';
  return (
    <section aria-labelledby="journey-title" className="flex flex-col gap-3">
      <h2 id="journey-title" className="text-lg font-semibold">{t('journey.title')}</h2>
      <Tabs defaultValue="notes" className="flex flex-col gap-3">
        <TabsList className="flex-wrap">
          <TabsTrigger value="notes">{t('journey.notes', { n: notes.length })}</TabsTrigger>
          <TabsTrigger value="assessments">{t('journey.assessments', { n: assessments.length })}</TabsTrigger>
          <TabsTrigger value="referrals">{t('journey.referrals', { n: referrals.length })}</TabsTrigger>
          <TabsTrigger value="batches">{t('journey.batches', { n: batches.length })}</TabsTrigger>
        </TabsList>
        <TabsContent value="notes"><NotesPanel beneficiaryId={person.id} notes={notes} names={names} /></TabsContent>
        <TabsContent value="assessments" className="flex flex-col gap-3">
          {canAssess && tools.length > 0 && (
            <RecordAssessment tools={tools} person={person} today={today} trigger={<Button className="self-start"><ClipboardPenIcon aria-hidden /> {t('assessments.record')}</Button>} />
          )}
          <ul className="flex flex-col divide-y divide-border rounded-xl bg-card shadow-sm">
            {assessments.length === 0 && <li className="p-4 text-sm text-muted-foreground">{t('assessments.none')}</li>}
            {assessments.map((a) => (
              <li key={a.id} className={row}>
                <span className="w-24 text-muted-foreground">{formatDate(a.date, lc)}</span>
                <span className="flex-1">{a.toolName}</span>
                <StatusChip status={a.stage} label={t(`stages.${a.stage}`)} />
                <span className="w-16 text-right font-mono">{a.scorePct}%</span>
              </li>
            ))}
          </ul>
        </TabsContent>
        <TabsContent value="referrals" className="flex flex-col gap-3">
          {canRefer && externals.length > 0 && (
            <ReferDialog externals={externals} person={person} today={today} trigger={<Button className="self-start"><SendIcon aria-hidden /> {t('referrals.refer')}</Button>} />
          )}
          <ul className="flex flex-col divide-y divide-border rounded-xl bg-card shadow-sm">
            {referrals.length === 0 && <li className="p-4 text-sm text-muted-foreground">{t('referrals.none')}</li>}
            {referrals.map((r) => (
              <li key={r.id} className={row}>
                <span className="flex-1">{r.externalName}</span>
                <span className="text-muted-foreground">{formatDate(r.referredOn, lc)}</span>
                <StatusChip status={r.status} label={t(`referralStatuses.${r.status}`)} />
                {canRefer && <ReferralUpdate r={r} today={today} trigger={<Button size="sm" variant="ghost">{t('referrals.update')}</Button>} />}
              </li>
            ))}
          </ul>
        </TabsContent>
        <TabsContent value="batches">
          <ul className="flex flex-col divide-y divide-border rounded-xl bg-card shadow-sm">
            {batches.length === 0 && <li className="p-4 text-sm text-muted-foreground">{t('batches.notInAny')}</li>}
            {batches.map((b) => (
              <li key={b.id} className={row}>
                <Link href={`/program/batches/${b.id}`} className="flex-1 font-medium">{b.name}</Link>
                <span className="text-muted-foreground">{t('batches.joined', { date: formatDate(b.joinedOn, lc) })}</span>
                <StatusChip status={b.status} label={t(`memberStatuses.${b.status}`)} />
              </li>
            ))}
          </ul>
        </TabsContent>
      </Tabs>
    </section>
  );
}
