'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { FolderOpenIcon, PencilIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { FileField, type StoredFile } from '@/components/patterns/FileField';
import { StatusChip } from '@/components/patterns/StatusChip';
import { maskAadhaar, ageOn } from '@/lib/program/dedupe';
import { formatDate } from '@/lib/i18n/format';
import { useCan } from '@/hooks/useCan';
import type { ServiceOptions } from '@/features/services/queries';
import { addConsentAction, enrolAction, exitEnrolmentAction, updateBeneficiaryAction, withdrawConsentAction } from '../actions';
import type { BeneficiaryDetail } from '../queries';
import { BENEFICIARY_STATUSES, GUARDIAN_RELATIONS, SEXES } from '../schema';
import { BeneficiaryRightPanel } from './BeneficiaryRightPanel';
import { ConsentCapture, emptyConsent, type ConsentValue } from './ConsentCapture';

const selectCls = 'min-h-11 rounded-lg border border-input bg-card px-3';

function EditDialog({ b, programs, branches, defaultOpen }: { b: BeneficiaryDetail; programs: { id: string; name: string }[]; branches: { id: string; name: string }[]; defaultOpen: boolean }) {
  const t = useTranslations('program');
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [photo, setPhoto] = useState<StoredFile | null>(b.photoFileId ? { id: b.photoFileId, name: t('beneficiaries.photo') } : null);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <PencilIcon aria-hidden /> {t('panel.edit')}
        </Button>
      </DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t('profile.editTitle')}</DialogTitle>
          <DialogDescription>{t('profile.editIntro', { code: b.code })}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              const res = await updateBeneficiaryAction({
                beneficiaryId: b.id,
                fullName: fd.get('fullName'),
                sex: fd.get('sex'),
                dob: fd.get('dob'),
                dobEstimated: fd.get('dobEstimated') === 'on',
                guardianName: fd.get('guardianName'),
                guardianRelation: fd.get('guardianRelation'),
                phone: fd.get('phone'),
                primaryProgramId: fd.get('primaryProgramId'),
                branchId: fd.get('branchId'),
                status: fd.get('status'),
                photoFileId: photo?.id ?? '',
              });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('profile.saved'));
              setOpen(false);
              router.replace(`/program/beneficiaries/${b.id}`);
              router.refresh();
            })
          }
        >
          {error && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {t(`errors.${error}`)}
            </p>
          )}
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="ed-name">{t('beneficiaries.name')}</Label>
            <Input id="ed-name" name="fullName" defaultValue={b.fullName} required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ed-sex">{t('beneficiaries.sex')}</Label>
            <select id="ed-sex" name="sex" defaultValue={b.sex} className={selectCls}>
              {SEXES.map((s) => (
                <option key={s} value={s}>
                  {t(`sexes.${s}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ed-dob">{t('beneficiaries.dob')}</Label>
            <Input id="ed-dob" name="dob" type="date" defaultValue={b.dob ?? ''} />
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="dobEstimated" defaultChecked={b.dobEstimated} className="size-4" />
              {t('beneficiaries.estimated')}
            </label>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ed-guardian">{t('beneficiaries.guardian')}</Label>
            <Input id="ed-guardian" name="guardianName" defaultValue={b.guardianName ?? ''} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ed-rel">{t('beneficiaries.guardianRelation')}</Label>
            <select id="ed-rel" name="guardianRelation" defaultValue={b.guardianRelation ?? ''} className={selectCls}>
              <option value="">—</option>
              {GUARDIAN_RELATIONS.map((r) => (
                <option key={r} value={r}>
                  {t(`relations.${r}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ed-phone">{t('beneficiaries.phone')}</Label>
            <Input id="ed-phone" name="phone" type="tel" defaultValue={b.phone ?? ''} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ed-status">{t('beneficiaries.status')}</Label>
            <select id="ed-status" name="status" defaultValue={b.status} className={selectCls}>
              {BENEFICIARY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {t(`beneficiaryStatuses.${s}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ed-program">{t('beneficiaries.program')}</Label>
            <select id="ed-program" name="primaryProgramId" defaultValue={b.programId ?? ''} className={selectCls} required>
              {programs.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ed-branch">{t('beneficiaries.branch')}</Label>
            <select id="ed-branch" name="branchId" defaultValue={b.branchId ?? ''} className={selectCls}>
              <option value="">—</option>
              {branches.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="ed-photo">{t('beneficiaries.photo')}</Label>
            <FileField id="ed-photo" purpose="photo" entity="beneficiaries" entityId={b.id} value={photo} onChange={setPhoto} accept="image/*" />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {t('profile.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Beneficiary profile: identity, enrolments, services, consent history and location history, with the actions panel. */
export function BeneficiaryProfile({
  b,
  programs,
  branches,
  options,
  today,
  editOpen,
}: {
  b: BeneficiaryDetail;
  programs: { id: string; name: string }[];
  branches: { id: string; name: string }[];
  options: ServiceOptions;
  today: string;
  editOpen: boolean;
}) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const canUpdate = useCan('program.beneficiary.update');
  const [pending, start] = useTransition();
  const [consent, setConsent] = useState<ConsentValue | null>(null);
  const [enrolProgram, setEnrolProgram] = useState('');
  const minor = !!b.dob && ageOn(b.dob, today) < 18;
  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, msg: string) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return void toast.error(t(`errors.${res.error ?? 'generic'}`));
      toast.success(msg);
      router.refresh();
    });
  const facts: [string, string][] = [
    [t('beneficiaries.sex'), t(`sexes.${b.sex}`)],
    [t('beneficiaries.dob'), b.dob ? `${formatDate(b.dob, lc)}${b.dobEstimated ? ` (${t('beneficiaries.estimated')})` : ''}` : '—'],
    [t('beneficiaries.guardian'), b.guardianName ? `${b.guardianName}${b.guardianRelation ? ` · ${t(`relations.${b.guardianRelation}`)}` : ''}` : '—'],
    [t('beneficiaries.phone'), b.phone ?? '—'],
    [t('beneficiaries.village'), b.placePath ?? '—'],
    [t('beneficiaries.address'), b.address ?? '—'],
    [t('beneficiaries.aadhaar'), maskAadhaar(b.aadhaarLast4)],
    [t('beneficiaries.status'), t(`beneficiaryStatuses.${b.status}`)],
  ];
  const list = 'flex flex-col divide-y divide-border rounded-xl bg-card shadow-sm';
  const row = 'flex flex-wrap items-center gap-3 px-4 py-3 text-sm';
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="flex min-w-0 flex-col gap-6">
        <section className="flex flex-col gap-4 rounded-xl bg-card p-5 shadow-sm">
          <div className="flex flex-wrap gap-2">
            {canUpdate && <EditDialog b={b} programs={programs} branches={branches} defaultOpen={editOpen} />}
            <Button asChild variant="outline">
              <Link href={`/program/beneficiaries/${b.id}/file`} className="no-underline">
                <FolderOpenIcon aria-hidden /> {t('panel.file')}
              </Link>
            </Button>
          </div>
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[13px] text-muted-foreground">{k}</dt>
                <dd className="font-medium">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <Tabs defaultValue="services" className="flex flex-col gap-3">
          <TabsList className="flex-wrap">
            {(['services', 'programs', 'consent', 'locations'] as const).map((k) => (
              <TabsTrigger key={k} value={k}>
                {t(`profile.tabs.${k}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="services">
            {b.services.length === 0 ? (
              <p className="rounded-xl bg-card p-5 text-sm text-muted-foreground shadow-sm">{t('profile.noServices')}</p>
            ) : (
              <ul className={list}>
                {b.services.map((s) => (
                  <li key={s.id} className={row}>
                    <span className="flex-1 font-medium">{(lc === 'hi' && s.serviceNameHi) || s.serviceName}</span>
                    <span className="text-muted-foreground">{formatDate(s.availedOn ?? s.scheduledOn, lc)}</span>
                    <StatusChip status={s.status} label={t(`serviceStatuses.${s.status}`)} />
                    {s.outcome && <p className="w-full text-muted-foreground">{s.outcome}</p>}
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
          <TabsContent value="programs" className="flex flex-col gap-3">
            <ul className={list}>
              {b.enrolments.map((e) => (
                <li key={e.id} className={row}>
                  <span className="flex-1 font-medium">{e.programName}</span>
                  <span className="text-muted-foreground">
                    {formatDate(e.enrolledOn, lc)}
                    {e.exitedOn ? ` – ${formatDate(e.exitedOn, lc)}` : ''}
                  </span>
                  <StatusChip status={e.status} label={t(`enrolmentStatuses.${e.status}`)} />
                  {canUpdate && e.status === 'active' && (
                    <>
                      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => exitEnrolmentAction({ enrolmentId: e.id, status: 'completed', exitedOn: today }), t('profile.exited'))}>
                        {t('profile.complete')}
                      </Button>
                      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => exitEnrolmentAction({ enrolmentId: e.id, status: 'dropped', exitedOn: today }), t('profile.exited'))}>
                        {t('profile.drop')}
                      </Button>
                    </>
                  )}
                </li>
              ))}
            </ul>
            {canUpdate && (
              <div className="flex flex-wrap items-end gap-2">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="enrol-program">{t('profile.enrolIn')}</Label>
                  <select id="enrol-program" className={selectCls} value={enrolProgram} onChange={(e) => setEnrolProgram(e.target.value)}>
                    <option value="">—</option>
                    {programs
                      .filter((p) => !b.enrolments.some((e) => e.status === 'active' && e.programId === p.id))
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </div>
                <Button disabled={pending || !enrolProgram} onClick={() => run(() => enrolAction({ beneficiaryId: b.id, programId: enrolProgram, enrolledOn: today }), t('profile.enrolled'))}>
                  {t('profile.enrol')}
                </Button>
              </div>
            )}
          </TabsContent>
          <TabsContent value="consent" className="flex flex-col gap-3">
            <ul className={list}>
              {b.consents.map((c) => (
                <li key={c.id} className={row}>
                  <span className="flex-1">
                    {t('profile.consentLine', {
                      date: formatDate(c.givenAt, lc),
                      by: c.givenBy === 'guardian' ? `${t('consent.guardian')}: ${c.guardianName ?? ''}` : t('consent.self'),
                      method: t(`consent.methods.${c.method}`),
                      version: c.version,
                    })}
                    <span className="block text-xs text-muted-foreground">
                      {Object.entries(c.items)
                        .map(([k, v]) => `${t(`consent.items.${k}`)}: ${v ? t('yes') : t('no')}`)
                        .join(' · ')}
                    </span>
                    {c.withdrawnAt && (
                      <span className="block text-xs text-bad-fg">{t('profile.withdrawnOn', { date: formatDate(c.withdrawnAt, lc), reason: c.withdrawReason ?? '' })}</span>
                    )}
                  </span>
                  {c.fileId && <a href={`/api/files/${c.fileId}`}>{t('consent.form')}</a>}
                  {canUpdate && !c.withdrawnAt && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={pending}
                      onClick={() => {
                        const reason = window.prompt(t('profile.withdrawReason'));
                        if (reason) run(() => withdrawConsentAction({ consentId: c.id, reason }), t('profile.withdrawn'));
                      }}
                    >
                      {t('profile.withdraw')}
                    </Button>
                  )}
                </li>
              ))}
            </ul>
            {canUpdate &&
              (consent ? (
                <div className="flex flex-col gap-2">
                  <ConsentCapture value={consent} onChange={setConsent} minor={minor} />
                  <Button
                    className="self-start"
                    disabled={pending || !consent.items.data}
                    onClick={() =>
                      run(async () => {
                        const r = await addConsentAction({
                          beneficiaryId: b.id,
                          items: consent.items,
                          givenBy: consent.givenBy,
                          guardianName: consent.guardianName || b.guardianName || '',
                          guardianRelation: (consent.guardianRelation || b.guardianRelation || '') as never,
                          method: consent.method,
                          language: consent.language,
                          fileId: consent.file?.id ?? '',
                        });
                        if (r.ok) setConsent(null);
                        return r;
                      }, t('profile.consentSaved'))
                    }
                  >
                    {t('profile.saveConsent')}
                  </Button>
                </div>
              ) : (
                <Button variant="outline" className="self-start" onClick={() => setConsent(emptyConsent(minor))}>
                  {t('profile.newConsent')}
                </Button>
              ))}
          </TabsContent>
          <TabsContent value="locations">
            <ul className={list}>
              {b.locations.map((l) => (
                <li key={l.id} className={row}>
                  <span className="flex-1">
                    {l.path}
                    {l.address ? ` · ${l.address}` : ''}
                  </span>
                  <span className="text-muted-foreground">
                    {t('profile.period', { from: formatDate(l.fromDate, lc), to: l.toDate ? formatDate(l.toDate, lc) : t('profile.now') })}
                  </span>
                  {l.reason && <span className="w-full text-xs text-muted-foreground">{l.reason}</span>}
                </li>
              ))}
            </ul>
          </TabsContent>
        </Tabs>
      </div>
      <aside className="h-fit rounded-xl bg-card p-5 shadow-sm">
        <BeneficiaryRightPanel person={b} options={options} today={today} />
      </aside>
    </div>
  );
}
