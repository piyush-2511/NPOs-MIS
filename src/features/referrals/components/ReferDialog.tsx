'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { searchPeopleAction } from '@/features/services/actions';
import { referAction } from '../actions';
import type { ExternalProgram } from '../queries';

/** Refer a person (or several) to a scheme or partner program, with a follow-up date. */
export function ReferDialog({ externals, person, today, trigger }: { externals: ExternalProgram[]; person?: { id: string; name: string }; today: string; trigger: React.ReactNode }) {
  const t = useTranslations('program');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [people, setPeople] = useState<{ id: string; name: string }[]>(person ? [person] : []);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<{ id: string; name: string; code: string }[]>([]);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const in14 = new Date(Date.parse(`${today}T00:00:00Z`) + 14 * 86400000).toISOString().slice(0, 10);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t('referrals.refer')}</DialogTitle>
          <DialogDescription>{t('referrals.referIntro')}</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-3" action={(fd) => start(async () => {
          setError(undefined);
          const r = await referAction({ beneficiaryIds: people.map((p) => p.id), externalProgramId: fd.get('externalProgramId'), referredOn: fd.get('referredOn'), followUpOn: fd.get('followUpOn'), notes: fd.get('notes') });
          if (!r.ok) return void setError(Object.values(r.fieldErrors ?? {})[0] ?? r.error);
          toast.success(t('referrals.referred', { n: r.data.count }));
          setOpen(false);
          if (!person) setPeople([]);
          router.refresh();
        })}>
          {error && <p role="alert" className="text-sm text-destructive">{t(`errors.${error}`)}</p>}
          <div className="flex flex-wrap gap-2">
            {people.map((p) => (
              <span key={p.id} className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-sm">
                {p.name}
                {!person && <button type="button" aria-label={t('referrals.removePerson', { name: p.name })} onClick={() => setPeople((x) => x.filter((y) => y.id !== p.id))}>×</button>}
              </span>
            ))}
          </div>
          {!person && (
            <div className="flex flex-col gap-1">
              <Input aria-label={t('assessments.findPerson')} placeholder={t('assessments.findPerson')} value={q} onChange={async (e) => {
                setQ(e.target.value);
                if (e.target.value.trim().length >= 2) {
                  const r = await searchPeopleAction({ q: e.target.value });
                  setFound(r.ok ? r.data.slice(0, 8) : []);
                } else setFound([]);
              }} />
              {found.map((p) => (
                <button key={p.id} type="button" className="min-h-11 rounded-lg border border-border px-3 text-left text-sm" onClick={() => (setPeople((x) => (x.some((y) => y.id === p.id) ? x : [...x, { id: p.id, name: p.name }])), setQ(''), setFound([]))}>
                  {p.name} <span className="font-mono text-xs text-muted-foreground">{p.code}</span>
                </button>
              ))}
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rd-ext">{t('referrals.scheme')}</Label>
            <select id="rd-ext" name="externalProgramId" className="min-h-11 rounded-lg border border-input bg-card px-3" required>
              {externals.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1.5"><Label htmlFor="rd-on">{t('referrals.referredOn')}</Label><Input id="rd-on" name="referredOn" type="date" max={today} defaultValue={today} required /></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="rd-fu">{t('referrals.followUp')}</Label><Input id="rd-fu" name="followUpOn" type="date" defaultValue={in14} /></div>
          </div>
          <div className="flex flex-col gap-1.5"><Label htmlFor="rd-notes">{t('referrals.notes')}</Label><Textarea id="rd-notes" name="notes" maxLength={2000} /></div>
          <DialogFooter><Button type="submit" disabled={pending || !people.length}>{t('referrals.refer')}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
