'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { EmptyState } from '@/components/patterns/EmptyState';
import { StatusChip } from '@/components/patterns/StatusChip';
import { useCan } from '@/hooks/useCan';
import { saveProviderAction } from '../actions';
import type { ProviderRow, ServiceOptions } from '../queries';
import { PROVIDER_KINDS } from '../schema';

function ProviderDialog({ p, options, members, trigger }: { p?: ProviderRow; options: ServiceOptions; members: { id: string; name: string }[]; trigger: React.ReactNode }) {
  const t = useTranslations('program');
  const hi = useLocale() === 'hi';
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState(p?.kind ?? 'staff');
  const [services, setServices] = useState<string[]>(p?.serviceIds ?? []);
  const [active, setActive] = useState(p?.active ?? true);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const selectCls = 'min-h-11 rounded-lg border border-input bg-card px-3';
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{p ? t('providers.editTitle') : t('providers.newTitle')}</DialogTitle>
          <DialogDescription>{t('providers.intro')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              const res = await saveProviderAction({
                providerId: p?.id,
                name: fd.get('name'),
                kind,
                memberId: fd.get('memberId') ?? '',
                phone: fd.get('phone'),
                email: fd.get('email'),
                serviceIds: services,
                active,
              });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('providers.saved'));
              setOpen(false);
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
            <Label htmlFor="pv-name">{t('providers.name')}</Label>
            <Input id="pv-name" name="name" defaultValue={p?.name} required maxLength={160} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pv-kind">{t('providers.kind')}</Label>
            <select id="pv-kind" className={selectCls} value={kind} onChange={(e) => setKind(e.target.value as ProviderRow['kind'])}>
              {PROVIDER_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`providerKinds.${k}`)}
                </option>
              ))}
            </select>
          </div>
          {kind === 'staff' && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="pv-member">{t('providers.member')}</Label>
              <select id="pv-member" name="memberId" defaultValue={p?.memberId ?? ''} className={selectCls}>
                <option value="">—</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pv-phone">{t('providers.phone')}</Label>
            <Input id="pv-phone" name="phone" type="tel" defaultValue={p?.phone ?? ''} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pv-email">{t('providers.email')}</Label>
            <Input id="pv-email" name="email" type="email" defaultValue={p?.email ?? ''} />
          </div>
          <fieldset className="flex flex-col gap-2 sm:col-span-2">
            <legend className="text-sm font-medium">{t('providers.services')}</legend>
            <div className="flex flex-wrap gap-3">
              {options.services.map((s) => (
                <label key={s.id} className="flex min-h-11 items-center gap-2 text-sm">
                  <Checkbox checked={services.includes(s.id)} onCheckedChange={(v) => setServices((x) => (v === true ? [...x, s.id] : x.filter((y) => y !== s.id)))} />
                  {(hi && s.nameHi) || s.nameEn}
                </label>
              ))}
            </div>
          </fieldset>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <Checkbox checked={active} onCheckedChange={(v) => setActive(v === true)} />
            {t('providers.active')}
          </label>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {t('providers.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Service providers: staff, partner organisations, individual professionals or government services. */
export function ProvidersTable({ rows, options, members }: { rows: ProviderRow[]; options: ServiceOptions; members: { id: string; name: string }[] }) {
  const t = useTranslations('program');
  const hi = useLocale() === 'hi';
  const canManage = useCan('program.catalogue.manage');
  const svc = new Map(options.services.map((s) => [s.id, (hi && s.nameHi) || s.nameEn]));
  return (
    <div className="flex flex-col gap-4">
      {canManage && (
        <ProviderDialog
          options={options}
          members={members}
          trigger={
            <Button className="self-end">
              <PlusIcon aria-hidden /> {t('providers.add')}
            </Button>
          }
        />
      )}
      {rows.length === 0 ? (
        <EmptyState title={t('providers.emptyTitle')} body={t('providers.emptyBody')} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 rounded-xl bg-card p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold">{p.name}</h2>
                  <p className="text-sm text-muted-foreground">{t(`providerKinds.${p.kind}`)}</p>
                </div>
                <StatusChip status={p.active ? 'active' : 'deactivated'} label={p.active ? t('providers.on') : t('providers.off')} />
              </div>
              <p className="text-sm">{p.serviceIds.map((id) => svc.get(id)).filter(Boolean).join(', ') || t('providers.allServices')}</p>
              <p className="text-sm text-muted-foreground">{[p.phone, p.email].filter(Boolean).join(' · ')}</p>
              {canManage && (
                <ProviderDialog
                  p={p}
                  options={options}
                  members={members}
                  trigger={
                    <Button variant="outline" className="self-start">
                      <PencilIcon aria-hidden /> {t('providers.edit')}
                    </Button>
                  }
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
