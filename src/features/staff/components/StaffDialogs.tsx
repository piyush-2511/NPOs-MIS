'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { MailPlusIcon, UserPlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { FieldError, FormError, selectClass, useSave } from '@/components/patterns/Form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { normalizeUsername } from '@/lib/auth/username';
import { LOCALE_LABELS } from '@/lib/i18n/config';
import { createUsernameStaffAction, inviteStaffAction, saveStaffAccessAction } from '../actions';
import type { StaffOptions, StaffRow } from '../queries';
import type { AccessInput } from '../schema';
import { AccessFields, startingAccess } from './AccessFields';
import { PrintableSlip, type SlipData } from './PrintableSlip';

type ShellProps = { onSubmit: (fd: FormData) => void; error?: string; pending: boolean; label: string; children: ReactNode };

function FormShell({ onSubmit, error, pending, label, children }: ShellProps) {
  const t = useTranslations('admin');
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSubmit(new FormData(e.currentTarget));
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-5" noValidate>
      {children}
      <FormError code={error} />
      <DialogFooter>
        <Button type="submit" disabled={pending}>{pending ? t('saving') : label}</Button>
      </DialogFooter>
    </form>
  );
}

function TextField({ name, label, error, hint, ...props }: { name: string; label: string; error?: string; hint?: string } & React.ComponentProps<typeof Input>) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={`staff-${name}`}>{label}</Label>
      <Input id={`staff-${name}`} name={name} autoComplete="off" required aria-invalid={!!error} {...props} />
      {hint && <p className="text-sm text-muted-foreground">{hint}</p>}
      <FieldError code={error} />
    </div>
  );
}

function LanguageField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="staff-locale">{label}</Label>
      <select id="staff-locale" name="locale" defaultValue={value} className={selectClass}>
        <option value="en">{LOCALE_LABELS.en}</option>
        <option value="hi">{LOCALE_LABELS.hi}</option>
      </select>
    </div>
  );
}

export function DevLink({ url }: { url: string }) {
  const t = useTranslations('admin.staff');
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p>{t('devLink')}</p>
      <a href={url} className="break-all font-mono">{url}</a>
    </div>
  );
}

/** `employee` makes the login for someone in the staff list, so the two are connected once the person joins. */
type ForEmployee = { id: string; name: string; email: string | null };

export function InviteDialog({ options, employee }: { options: StaffOptions; employee?: ForEmployee }) {
  const t = useTranslations('admin');
  const locale = useLocale();
  const { pending, error, fields, save, clear } = useSave();
  const [open, setOpen] = useState(false);
  const [access, setAccess] = useState<AccessInput>(() => startingAccess(options));
  const [devLink, setDevLink] = useState<string | null>(null);

  function change(o: boolean) {
    setOpen(o);
    if (!o) return;
    clear();
    setDevLink(null);
    setAccess(startingAccess(options));
  }
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button><MailPlusIcon aria-hidden /> {t('staff.invite')}</Button>
      </DialogTrigger>
      <DialogContent closeLabel={t('close')}>
        <DialogHeader>
          <DialogTitle>{t('staff.inviteTitle')}</DialogTitle>
          <DialogDescription>{t('staff.inviteIntro')}</DialogDescription>
        </DialogHeader>
        {devLink ? <DevLink url={devLink} /> : (
          <FormShell
            error={error}
            pending={pending}
            label={t('staff.sendInvite')}
            onSubmit={(fd) =>
              save(() => inviteStaffAction({ email: fd.get('email'), locale: fd.get('locale'), employeeId: employee?.id, ...access }), (d) => {
                toast.success(t('staff.invited', { email: d.email }));
                if (d.devLink) setDevLink(d.devLink);
                else setOpen(false);
              })
            }
          >
            <TextField name="email" type="email" label={t('fields.email')} defaultValue={employee?.email ?? undefined} error={fields.email} />
            <AccessFields value={access} onChange={setAccess} options={options} errors={fields} />
            <LanguageField label={t('fields.emailLanguage')} value={locale} />
          </FormShell>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function UsernameDialog({ options, loginUrl, employee }: { options: StaffOptions; loginUrl: string; employee?: ForEmployee }) {
  const t = useTranslations('admin');
  const { pending, error, fields, save, clear } = useSave();
  const [open, setOpen] = useState(false);
  const [access, setAccess] = useState<AccessInput>(() => startingAccess(options));
  const [name, setName] = useState(employee?.name ?? '');
  const [typed, setTyped] = useState<string | null>(null);
  const [slip, setSlip] = useState<SlipData | null>(null);
  const username = typed ?? normalizeUsername(name).replace(/[^a-z0-9.]/g, '').slice(0, 30);

  function change(o: boolean) {
    setOpen(o);
    setName(employee?.name ?? '');
    setTyped(null);
    setSlip(null);
    clear();
    setAccess(startingAccess(options));
  }
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger asChild>
        <Button variant="outline"><UserPlusIcon aria-hidden /> {t('staff.addUsername')}</Button>
      </DialogTrigger>
      <DialogContent closeLabel={t('close')}>
        <DialogHeader>
          <DialogTitle>{slip ? t('staff.slipReady') : t('staff.usernameTitle')}</DialogTitle>
          <DialogDescription>{slip ? t('staff.slipIntro') : t('staff.usernameIntro')}</DialogDescription>
        </DialogHeader>
        {slip ? <PrintableSlip data={slip} /> : (
          <FormShell
            error={error}
            pending={pending}
            label={t('staff.createLogin')}
            onSubmit={(fd) =>
              save(() => createUsernameStaffAction({ fullName: name, username, locale: fd.get('locale'), employeeId: employee?.id, ...access }), (d) => setSlip({ ...d, loginUrl }))
            }
          >
            <TextField name="fullName" label={t('fields.fullName')} value={name} onChange={(e) => setName(e.target.value)} error={fields.fullName} />
            <TextField name="username" label={t('fields.username')} value={username} onChange={(e) => setTyped(e.target.value.toLowerCase())} hint={t('staff.usernameHint')} error={fields.username} autoCapitalize="none" spellCheck={false} />
            <AccessFields value={access} onChange={setAccess} options={options} errors={fields} allowFullAccess={false} />
            <LanguageField label={t('fields.language')} value="hi" />
          </FormShell>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function EditAccessDialog({ person, options, onClose }: { person: StaffRow; options: StaffOptions; onClose: () => void }) {
  const t = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  const [access, setAccess] = useState<AccessInput>({
    roleId: person.roleId, modules: person.modules, allBranches: person.allBranches,
    branchIds: person.branchIds, mainBranchId: person.mainBranchId, departmentId: person.departmentId,
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent closeLabel={t('close')}>
        <DialogHeader>
          <DialogTitle>{person.name}</DialogTitle>
          <DialogDescription>{t('staff.editIntro')}</DialogDescription>
        </DialogHeader>
        <FormShell
          error={error}
          pending={pending}
          label={t('staff.saveAccess')}
          onSubmit={() =>
            save(() => saveStaffAccessAction({ memberId: person.id, ...access }), () => {
              toast.success(t('staff.accessSaved', { name: person.name }));
              onClose();
            })
          }
        >
          <AccessFields value={access} onChange={setAccess} options={options} errors={fields} allowFullAccess={!person.username} />
        </FormShell>
      </DialogContent>
    </Dialog>
  );
}
