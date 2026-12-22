'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PencilIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/patterns/ConfirmDialog';
import { selectClass } from '@/components/patterns/Form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { ActionResult } from '@/lib/actions/result';
import { cancelInvitationAction, resendInvitationAction, resetStaffPasswordAction, setStaffStatusAction } from '../actions';
import type { InvitationRow, StaffOptions, StaffRow } from '../queries';
import { PrintableSlip, type SlipData } from './PrintableSlip';
import { DevLink, EditAccessDialog } from './StaffDialogs';

type Props = { staff: StaffRow[]; invitations: InvitationRow[]; options: StaffOptions; expiry: Record<string, string>; loginUrl: string };

/** Everyone who can sign in, with search, and the open invitations. */
export function StaffList({ staff, invitations, options, expiry, loginUrl }: Props) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const router = useRouter();
  const [busy, start] = useTransition();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [editing, setEditing] = useState<StaffRow | null>(null);
  const [slip, setSlip] = useState<SlipData | null>(null);
  const [link, setLink] = useState<string | null>(null);

  const q = search.trim().toLowerCase();
  const shown = staff.filter((p) => (!role || p.roleId === role) && (!q || [p.name, p.email, p.username].some((v) => v?.toLowerCase().includes(q))));
  const roles = [...new Map(staff.map((p) => [p.roleId, p.roleName]))];
  const branchName = new Map(options.branches.map((b) => [b.id, b.name]));

  const run = <T,>(call: () => Promise<ActionResult<T>>, saved: (d: T) => void) =>
    start(async () => {
      const res = await call();
      if (!res.ok) return void toast.error(t(`errors.${res.error}`));
      saved(res.data);
      router.refresh();
    });
  const switchTo = (p: StaffRow, status: 'active' | 'inactive') =>
    run(() => setStaffStatusAction({ memberId: p.id, status }), () => toast.success(t(status === 'active' ? 'staff.switchedOn' : 'staff.switchedOff', { name: p.name })));

  return (
    <>
      <Tabs defaultValue="people">
        <TabsList>
          <TabsTrigger value="people">{t('staff.tabPeople', { n: staff.filter((p) => p.active).length })}</TabsTrigger>
          <TabsTrigger value="invitations">{t('staff.tabInvitations', { n: invitations.length })}</TabsTrigger>
        </TabsList>

        <TabsContent value="people" className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-3">
            <Input type="search" aria-label={t('staff.search')} placeholder={t('staff.search')} value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-56 flex-1" />
            <select aria-label={t('staff.role')} value={role} onChange={(e) => setRole(e.target.value)} className={`${selectClass} sm:max-w-56`}>
              <option value="">{t('staff.allRoles')}</option>
              {roles.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </div>
          <Card className="p-0">
            <ul className="divide-y divide-border/60">
              {shown.map((p) => (
                <li key={p.id} className="grid gap-x-6 gap-y-2 p-4 md:grid-cols-3 xl:grid-cols-[1.2fr_0.8fr_1fr_23.5rem]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-semibold">
                      {p.name} {p.isMe && <span className="font-normal text-muted-foreground">{t('staff.you')}</span>}
                      {!p.active && <Badge tone="warn">{t('staff.inactive')}</Badge>}
                    </div>
                    <div className="truncate text-sm text-muted-foreground">{p.username ?? p.email ?? '—'}</div>
                  </div>
                  <div className="text-sm">
                    <div>{p.roleName}</div>
                    <div className="text-muted-foreground">
                      {p.allBranches || p.fullAccess ? t('staff.allBranches') : p.branchIds.map((b) => branchName.get(b)).filter(Boolean).join(', ') || t('staff.noBranch')}
                    </div>
                  </div>
                  <div className="flex flex-wrap content-start items-start gap-1.5">
                    {p.fullAccess && <Badge tone="info">{t('staff.everyModule')}</Badge>}
                    {!p.fullAccess && options.modules.filter((m) => p.modules.includes(m.key)).map((m) => <Badge key={m.key}>{t(`staff.module.${m.key}`)}</Badge>)}
                    {!p.fullAccess && !p.modules.length && <Badge tone="warn">{t('staff.noModules')}</Badge>}
                  </div>
                  {p.canEdit && (
                    <div className="flex flex-wrap items-start gap-2 md:col-span-3 xl:col-span-1 xl:justify-end">
                      {p.active && (
                        <Button variant="outline" size="sm" aria-label={t('staff.editPerson', { name: p.name })} onClick={() => setEditing(p)}>
                          <PencilIcon aria-hidden /> {t('staff.edit')}
                        </Button>
                      )}
                      {p.active && p.username && (
                        <ConfirmDialog
                          trigger={<Button variant="ghost" size="sm" disabled={busy}>{t('staff.resetPassword')}</Button>}
                          title={t('staff.resetTitle', { name: p.name })}
                          description={t('staff.resetIntro')}
                          confirmLabel={t('staff.resetPassword')}
                          cancelLabel={t('cancel')}
                          onConfirm={() => run(() => resetStaffPasswordAction({ memberId: p.id }), (d) => setSlip({ ...d, loginUrl }))}
                        />
                      )}
                      {p.active ? (
                        <ConfirmDialog
                          trigger={<Button variant="ghost" size="sm" disabled={busy}>{t('staff.switchOff')}</Button>}
                          title={t('staff.switchOffTitle', { name: p.name })}
                          description={t('staff.switchOffIntro')}
                          confirmLabel={t('staff.switchOff')}
                          cancelLabel={t('cancel')}
                          destructive
                          onConfirm={() => switchTo(p, 'inactive')}
                        />
                      ) : (
                        <Button variant="outline" size="sm" disabled={busy} onClick={() => switchTo(p, 'active')}>{t('staff.switchOn')}</Button>
                      )}
                    </div>
                  )}
                </li>
              ))}
              {!shown.length && <li className="p-6 text-center text-muted-foreground">{t('staff.noMatch')}</li>}
            </ul>
          </Card>
        </TabsContent>

        <TabsContent value="invitations">
          <Card className="p-0">
            <ul className="divide-y divide-border/60">
              {invitations.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-48 flex-1">
                    <div className="break-all font-semibold">{i.email}</div>
                    <div className="text-sm text-muted-foreground">{i.roleName} · {t('staff.validUntil', { date: expiry[i.id] ?? '' })}</div>
                  </div>
                  <Badge tone={i.expired ? 'bad' : 'info'}>{i.expired ? t('staff.expired') : t('staff.waiting')}</Badge>
                  <Button
                    variant="outline" size="sm" disabled={busy}
                    onClick={() =>
                      run(() => resendInvitationAction({ invitationId: i.id, locale }), (d) => {
                        toast.success(t('staff.invited', { email: d.email }));
                        setLink(d.devLink);
                      })
                    }
                  >
                    {t('staff.sendAgain')}
                  </Button>
                  <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(() => cancelInvitationAction({ invitationId: i.id }), () => toast.success(t('staff.inviteCancelled')))}>
                    {t('staff.cancelInvite')}
                  </Button>
                </li>
              ))}
              {!invitations.length && <li className="p-6 text-center text-muted-foreground">{t('staff.noInvitations')}</li>}
            </ul>
          </Card>
        </TabsContent>
      </Tabs>

      {editing && <EditAccessDialog key={editing.id} person={editing} options={options} onClose={() => setEditing(null)} />}
      <Dialog
        open={!!slip || !!link}
        onOpenChange={(o) => {
          if (o) return;
          setSlip(null);
          setLink(null);
        }}
      >
        <DialogContent closeLabel={t('close')}>
          <DialogHeader>
            <DialogTitle>{slip ? t('staff.slipReady') : t('staff.inviteTitle')}</DialogTitle>
            <DialogDescription>{slip ? t('staff.slipIntro') : t('staff.inviteIntro')}</DialogDescription>
          </DialogHeader>
          {slip && <PrintableSlip data={slip} />}
          {link && <DevLink url={link} />}
        </DialogContent>
      </Dialog>
    </>
  );
}
