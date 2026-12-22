'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { saveProgramAction } from '../actions';
import type { ProgramDetail } from '../queries';
import { MILESTONE_INTERVALS, PROGRAM_STATUSES } from '../schema';

const selectCls = 'min-h-11 rounded-lg border border-input bg-card px-3';

export function ProgramForm({
  program,
  members,
  branches,
  focusAreas,
  fcraRegistered,
  trigger,
}: {
  program?: ProgramDetail;
  members: { id: string; name: string }[];
  branches: { id: string; name: string }[];
  focusAreas: { key: string; en: string; hi: string | null }[];
  fcraRegistered: boolean;
  trigger: React.ReactNode;
}) {
  const t = useTranslations('program');
  const hi = useLocale() === 'hi';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [branchIds, setBranchIds] = useState<string[]>(program?.branchIds ?? []);
  const [fc, setFc] = useState(program?.fcFunded ?? false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const err = (k: string) =>
    errors[k] ? (
      <p className="text-sm text-destructive" role="alert">
        {t(`errors.${errors[k]}`)}
      </p>
    ) : null;
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{program ? t('programs.editTitle') : t('programs.newTitle')}</DialogTitle>
          <DialogDescription>{t('programs.formIntro')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          action={(fd) =>
            start(async () => {
              setErrors({});
              setError(undefined);
              const res = await saveProgramAction({
                programId: program?.id,
                code: fd.get('code'),
                name: fd.get('name'),
                coordinatorMemberId: fd.get('coordinatorMemberId'),
                startDate: fd.get('startDate'),
                endDate: fd.get('endDate'),
                focusArea: fd.get('focusArea'),
                subFocus: fd.get('subFocus'),
                objectives: fd.get('objectives'),
                donorNames: fd.get('donorNames'),
                grantRef: fd.get('grantRef'),
                status: fd.get('status'),
                milestoneInterval: fd.get('milestoneInterval'),
                branchIds,
                fcFunded: fc,
              });
              if (!res.ok) {
                setErrors(res.fieldErrors ?? {});
                return void setError(res.error);
              }
              toast.success(t('programs.saved'));
              setOpen(false);
              router.push(`/program/programs/${res.data.id}`);
              router.refresh();
            })
          }
        >
          {error && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {t(`errors.${error}`)}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pg-code">{t('programs.code')}</Label>
            <Input id="pg-code" name="code" defaultValue={program?.code} required className="font-mono uppercase" maxLength={20} />
            {err('code')}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pg-name">{t('programs.name')}</Label>
            <Input id="pg-name" name="name" defaultValue={program?.name} required maxLength={160} />
            {err('name')}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pg-coord">{t('programs.coordinator')}</Label>
            <select id="pg-coord" name="coordinatorMemberId" defaultValue={program?.coordinatorMemberId ?? ''} className={selectCls}>
              <option value="">—</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pg-status">{t('programs.status')}</Label>
            <select id="pg-status" name="status" defaultValue={program?.status ?? 'draft'} className={selectCls}>
              {PROGRAM_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`programStatuses.${s}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pg-start">{t('programs.startDate')}</Label>
            <Input id="pg-start" name="startDate" type="date" defaultValue={program?.startDate ?? ''} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pg-end">{t('programs.endDate')}</Label>
            <Input id="pg-end" name="endDate" type="date" defaultValue={program?.endDate ?? ''} />
            {err('endDate')}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pg-focus">{t('programs.focus')}</Label>
            <select id="pg-focus" name="focusArea" defaultValue={program?.focusArea ?? ''} className={selectCls}>
              <option value="">—</option>
              {focusAreas.map((f) => (
                <option key={f.key} value={f.key}>
                  {(hi && f.hi) || f.en}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pg-sub">{t('programs.subFocus')}</Label>
            <Input id="pg-sub" name="subFocus" defaultValue={program?.subFocus ?? ''} maxLength={120} />
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="pg-obj">{t('programs.objectives')}</Label>
            <Textarea id="pg-obj" name="objectives" defaultValue={program?.objectives ?? ''} maxLength={4000} className="min-h-20" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pg-donors">{t('programs.donors')}</Label>
            <Input id="pg-donors" name="donorNames" defaultValue={program?.donorNames ?? ''} maxLength={500} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pg-grant">{t('programs.grantRef')}</Label>
            <Input id="pg-grant" name="grantRef" defaultValue={program?.grantRef ?? ''} maxLength={120} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pg-ms">{t('programs.milestones')}</Label>
            <select id="pg-ms" name="milestoneInterval" defaultValue={program?.milestoneInterval ?? 'quarterly'} className={selectCls}>
              {MILESTONE_INTERVALS.map((m) => (
                <option key={m} value={m}>
                  {t(`intervals.${m}`)}
                </option>
              ))}
            </select>
          </div>
          {fcraRegistered && (
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <Checkbox checked={fc} onCheckedChange={(v) => setFc(v === true)} />
              {t('programs.fcFunded')}
            </label>
          )}
          {branches.length > 0 && (
            <fieldset className="flex flex-col gap-2 sm:col-span-2">
              <legend className="text-sm font-medium">{t('programs.branches')}</legend>
              <div className="flex flex-wrap gap-3">
                {branches.map((b) => (
                  <label key={b.id} className="flex min-h-11 items-center gap-2 text-sm">
                    <Checkbox
                      checked={branchIds.includes(b.id)}
                      onCheckedChange={(v) => setBranchIds((ids) => (v === true ? [...ids, b.id] : ids.filter((x) => x !== b.id)))}
                    />
                    {b.name}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
          <DialogFooter className="sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {t('programs.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
