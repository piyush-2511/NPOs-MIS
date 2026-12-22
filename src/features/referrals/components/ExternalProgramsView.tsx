'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ExternalLinkIcon, PencilIcon, PlusIcon, SendIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate, formatINR } from '@/lib/i18n/format';
import { useCan } from '@/hooks/useCan';
import { saveExternalAction } from '../actions';
import type { ExternalProgram, ReferralRow } from '../queries';
import { KINDS } from '../schema';
import { ReferDialog } from './ReferDialog';
import { ReferralUpdate } from './ReferralUpdate';

function ExternalForm({ e, trigger }: { e?: ExternalProgram; trigger: React.ReactNode }) {
  const t = useTranslations('program');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(e?.active ?? true);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>{e ? t('external.editTitle') : t('external.newTitle')}</DialogTitle><DialogDescription>{t('external.formIntro')}</DialogDescription></DialogHeader>
        <form className="flex flex-col gap-3" action={(fd) => start(async () => {
          const r = await saveExternalAction({ id: e?.id, name: fd.get('name'), kind: fd.get('kind'), department: fd.get('department'), benefit: fd.get('benefit'), eligibility: fd.get('eligibility'),
            documentsNeeded: fd.get('documentsNeeded'), url: fd.get('url') ?? '', contact: fd.get('contact'), active });
          if (!r.ok) return void toast.error(t(`errors.${Object.values(r.fieldErrors ?? {})[0] ?? r.error}`));
          toast.success(t('external.saved'));
          setOpen(false);
          router.refresh();
        })}>
          <div className="flex flex-col gap-1.5"><Label htmlFor="ex-name">{t('external.name')}</Label><Input id="ex-name" name="name" defaultValue={e?.name} required /></div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ex-kind">{t('external.kind')}</Label>
            <select id="ex-kind" name="kind" defaultValue={e?.kind ?? 'government_scheme'} className="min-h-11 rounded-lg border border-input bg-card px-3">{KINDS.map((k) => <option key={k} value={k}>{t(`external.kinds.${k}`)}</option>)}</select>
          </div>
          {(['department', 'benefit', 'eligibility', 'documentsNeeded', 'contact', 'url'] as const).map((k) => (
            <div key={k} className="flex flex-col gap-1.5"><Label htmlFor={`ex-${k}`}>{t(`external.${k}`)}</Label><Input id={`ex-${k}`} name={k} defaultValue={(e?.[k] as string | null) ?? ''} /></div>
          ))}
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={active} onCheckedChange={(v) => setActive(v === true)} /> {t('external.inUse')}</label>
          <DialogFooter><Button type="submit" disabled={pending}>{t('external.save')}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const TONE = { referred: 'idea', applied: 'info', approved: 'info', received: 'ok', rejected: 'bad', closed: 'neutral' } as const;

/** Schemes and partner programs people can be linked to, and every referral with its status and follow-up. */
export function ExternalProgramsView({ externals, referrals, today }: { externals: ExternalProgram[]; referrals: ReferralRow[]; today: string }) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const canManage = useCan('program.referrals.manage');
  const open = referrals.filter((r) => ['referred', 'applied', 'approved'].includes(r.status));
  const received = referrals.filter((r) => r.status === 'received');
  return (
    <Tabs defaultValue="referrals" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TabsList>
          <TabsTrigger value="referrals">{t('external.tabs.referrals', { n: open.length })}</TabsTrigger>
          <TabsTrigger value="schemes">{t('external.tabs.schemes', { n: externals.length })}</TabsTrigger>
        </TabsList>
        {canManage && (
          <div className="flex gap-2">
            <ReferDialog externals={externals.filter((e) => e.active)} today={today} trigger={<Button><SendIcon aria-hidden /> {t('referrals.refer')}</Button>} />
            <ExternalForm trigger={<Button variant="outline"><PlusIcon aria-hidden /> {t('external.add')}</Button>} />
          </div>
        )}
      </div>
      <TabsContent value="referrals" className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">{t('external.summary', { received: received.length, value: formatINR(received.reduce((a, r) => a + (r.benefitValue ?? 0), 0), lc) })}</p>
        <ul className="flex flex-col divide-y divide-border rounded-xl bg-card shadow-sm">
          {referrals.length === 0 && <li className="p-4 text-sm text-muted-foreground">{t('referrals.none')}</li>}
          {referrals.map((r) => {
            const due = r.followUpOn && r.followUpOn <= today && ['referred', 'applied', 'approved'].includes(r.status);
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                {r.person ? <Link href={`/program/beneficiaries/${r.person.id}`} className="font-medium">{r.person.name}</Link> : <span>—</span>}
                <span className="flex-1 text-muted-foreground">{r.externalName}</span>
                <span className="text-muted-foreground">{formatDate(r.referredOn, lc)}</span>
                {r.followUpOn && <span className={due ? 'font-semibold text-warn-fg' : 'text-muted-foreground'}>{t('referrals.followUpOn', { date: formatDate(r.followUpOn, lc) })}</span>}
                <StatusChip status={r.status} label={t(`referralStatuses.${r.status}`)} tone={TONE[r.status]} />
                {canManage && <ReferralUpdate r={r} today={today} trigger={<Button size="sm" variant="ghost">{t('referrals.update')}</Button>} />}
              </li>
            );
          })}
        </ul>
      </TabsContent>
      <TabsContent value="schemes">
        <ul className="grid gap-3 md:grid-cols-2">
          {externals.map((e) => (
            <li key={e.id} className="flex flex-col gap-1 rounded-xl bg-card p-4 shadow-sm">
              <div className="flex items-start gap-2">
                <h2 className="flex-1 font-semibold">{e.name}</h2>
                {!e.active && <span className="text-xs text-muted-foreground">{t('external.notInUse')}</span>}
                {canManage && <ExternalForm e={e} trigger={<Button size="icon" variant="ghost" aria-label={t('external.edit', { name: e.name })}><PencilIcon aria-hidden /></Button>} />}
              </div>
              <p className="text-xs text-muted-foreground">{t(`external.kinds.${e.kind}`)}{e.department ? ` · ${e.department}` : ''}</p>
              {e.benefit && <p className="text-sm">{e.benefit}</p>}
              {e.documentsNeeded && <p className="text-sm text-muted-foreground">{t('external.docs', { docs: e.documentsNeeded })}</p>}
              {e.url && <a href={e.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm">{t('external.website')} <ExternalLinkIcon className="size-3.5" aria-hidden /></a>}
            </li>
          ))}
        </ul>
      </TabsContent>
    </Tabs>
  );
}
