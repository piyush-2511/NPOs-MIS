'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { FlagIcon, PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/patterns/EmptyState';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate } from '@/lib/i18n/format';
import { useCan } from '@/hooks/useCan';
import { saveMilestoneAction } from '../actions';
import type { MilestoneView } from '../queries';
import { MILESTONE_STATUSES } from '../schema';

const selectCls = 'min-h-11 w-full rounded-lg border border-input bg-card px-3';
const TONE = { planned: 'idea', in_progress: 'info', achieved: 'ok', delayed: 'warn', dropped: 'neutral' } as const;
type Opt = { id: string; name: string };

function MilestoneForm({ m, programs, members, indicators, trigger }: { m?: MilestoneView; programs: Opt[]; members: Opt[]; indicators: Opt[]; trigger: React.ReactNode }) {
  const t = useTranslations('program');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<(typeof MILESTONE_STATUSES)[number]>(m?.status ?? 'planned');
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{m ? t('milestones.editTitle') : t('milestones.newTitle')}</DialogTitle>
          <DialogDescription>{t('milestones.formIntro')}</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-3" action={(fd) => start(async () => {
          setError(undefined);
          const r = await saveMilestoneAction({ milestoneId: m?.id, programId: fd.get('programId'), title: fd.get('title'), description: fd.get('description'), dueDate: fd.get('dueDate'),
            ownerMemberId: fd.get('ownerMemberId'), indicatorId: fd.get('indicatorId'), status, achievedOn: fd.get('achievedOn') ?? '', progressNote: fd.get('progressNote') });
          if (!r.ok) return void setError(Object.values(r.fieldErrors ?? {})[0] ?? r.error);
          toast.success(t('milestones.saved'));
          setOpen(false);
          router.refresh();
        })}>
          {error && <p role="alert" className="text-sm text-destructive">{t(`errors.${error}`)}</p>}
          <div className="flex flex-col gap-1.5"><Label htmlFor="ms-title">{t('milestones.title_')}</Label><Input id="ms-title" name="title" defaultValue={m?.title} required maxLength={200} /></div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ms-program">{t('beneficiaries.program')}</Label>
            <select id="ms-program" name="programId" defaultValue={m?.programId ?? programs[0]?.id} className={selectCls}>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1.5"><Label htmlFor="ms-due">{t('milestones.due')}</Label><Input id="ms-due" name="dueDate" type="date" defaultValue={m?.dueDate} required /></div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="ms-status">{t('milestones.status')}</Label>
              <select id="ms-status" value={status} onChange={(e) => setStatus(e.target.value as (typeof MILESTONE_STATUSES)[number])} className={selectCls}>
                {MILESTONE_STATUSES.map((s) => <option key={s} value={s}>{t(`milestones.statuses.${s}`)}</option>)}
              </select>
            </div>
          </div>
          {status === 'achieved' && <div className="flex flex-col gap-1.5"><Label htmlFor="ms-ach">{t('milestones.achievedOn')}</Label><Input id="ms-ach" name="achievedOn" type="date" defaultValue={m?.achievedOn ?? ''} required /></div>}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ms-owner">{t('milestones.owner')}</Label>
            <select id="ms-owner" name="ownerMemberId" defaultValue={m?.ownerMemberId ?? ''} className={selectCls}><option value="">—</option>{members.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ms-ind">{t('milestones.indicator')}</Label>
            <select id="ms-ind" name="indicatorId" defaultValue={m?.indicatorId ?? ''} className={selectCls}><option value="">—</option>{indicators.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          </div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="ms-desc">{t('milestones.description')}</Label><Textarea id="ms-desc" name="description" defaultValue={m?.description ?? ''} maxLength={2000} /></div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="ms-note">{t('milestones.progressNote')}</Label><Textarea id="ms-note" name="progressNote" defaultValue={m?.progressNote ?? ''} maxLength={2000} /></div>
          <DialogFooter><Button type="submit" disabled={pending}>{t('milestones.save')}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Milestones in due-date order; overdue ones that are not achieved are highlighted. */
export function MilestonesBoard({ rows, programs, members, indicators, today }: { rows: MilestoneView[]; programs: Opt[]; members: Opt[]; indicators: Opt[]; today: string }) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const canManage = useCan('program.indicators.manage');
  return (
    <div className="flex flex-col gap-4">
      {canManage && <MilestoneForm programs={programs} members={members} indicators={indicators} trigger={<Button className="self-end"><PlusIcon aria-hidden /> {t('milestones.add')}</Button>} />}
      {rows.length === 0 ? (
        <EmptyState icon={FlagIcon} title={t('milestones.emptyTitle')} body={t('milestones.emptyBody')} />
      ) : (
        <ol className="flex flex-col gap-2 border-l-2 border-border pl-4">
          {rows.map((m) => {
            const late = m.dueDate < today && !['achieved', 'dropped'].includes(m.status);
            return (
              <li key={m.id} className={`relative rounded-xl bg-card p-4 shadow-sm ${late ? 'ring-2 ring-warn-fg' : ''}`}>
                <span className="absolute -left-[23px] top-5 size-3 rounded-full bg-primary" aria-hidden />
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-muted-foreground">{formatDate(m.dueDate, lc)}</span>
                  <span className="flex-1 font-semibold">{m.title}</span>
                  <span className="text-sm text-muted-foreground">{m.programName}</span>
                  <StatusChip status={late ? 'overdue' : m.status} label={late ? t('milestones.overdue') : t(`milestones.statuses.${m.status}`)} tone={late ? 'warn' : TONE[m.status]} />
                  {canManage && <MilestoneForm m={m} programs={programs} members={members} indicators={indicators} trigger={<Button size="sm" variant="ghost">{t('milestones.update')}</Button>} />}
                </div>
                {m.progressNote && <p className="mt-1 whitespace-pre-wrap text-sm">{m.progressNote}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
