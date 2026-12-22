'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, useTransition, type FormEvent, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import type { ActionResult } from '@/lib/actions/result';
import { cn } from '@/lib/utils';

/** The shared form style: labels above, red star when needed, up to four fields in a row. Error texts are keys under `admin.errors`. */
export const selectClass = 'min-h-11 w-full rounded-md border border-input bg-card px-3 text-base md:text-sm aria-invalid:border-destructive';

/** Runs a save, keeps its errors for the form, and refreshes the page data when it worked. */
export function useSave() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [fields, setFields] = useState<Record<string, string>>({});
  const clear = () => {
    setError(undefined);
    setFields({});
  };
  function save<T>(run: () => Promise<ActionResult<T>>, saved: (data: T) => void) {
    clear();
    start(async () => {
      const res = await run();
      if (!res.ok) {
        setError(res.error);
        setFields(res.fieldErrors ?? {});
        return;
      }
      saved(res.data);
      router.refresh();
    });
  }
  return { pending, error, fields, save, clear };
}

/** For a single button, such as switch off: a problem shows as a short message at the edge of the screen. */
export function useQuickSave() {
  const t = useTranslations('admin.errors');
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = <T,>(call: () => Promise<ActionResult<T>>, saved?: (data: T) => void) =>
    start(async () => {
      const res = await call();
      if (!res.ok) return void toast.error(t(res.error));
      saved?.(res.data);
      router.refresh();
    });
  return { pending, run };
}

export function FormError({ code }: { code?: string }) {
  const t = useTranslations('admin.errors');
  return code ? <p role="alert" className="rounded-md bg-bad-bg px-3 py-2 text-sm text-bad-fg">{t(code)}</p> : null;
}

export function FieldError({ code, id }: { code?: string; id?: string }) {
  const t = useTranslations('admin.errors');
  return code ? <p id={id} role="alert" className="text-sm text-destructive">{t(code)}</p> : null;
}

/** Fields in a row: four on a wide screen, one on a phone. In a dialog use `narrow`. */
export function FormGrid({ narrow, children }: { narrow?: boolean; children: ReactNode }) {
  return <div className={cn('grid items-start gap-x-4 gap-y-4', narrow ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4')}>{children}</div>;
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-3">
      <legend className="mb-3 w-full border-b border-border pb-1.5 text-[15px] font-bold">{title}</legend>
      {children}
    </fieldset>
  );
}

type Base = { name: string; label: string; error?: string; hint?: string; required?: boolean; wide?: boolean };

function Wrap({ id, label, error, hint, required, wide, children }: Omit<Base, 'name'> & { id: string; children: ReactNode }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', wide && 'col-span-full')}>
      <Label htmlFor={id} className="gap-1 text-[13px] font-normal text-muted-foreground">
        {label}{required && <span className="text-destructive" aria-hidden>*</span>}
      </Label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
      <FieldError code={error} id={`${id}-error`} />
    </div>
  );
}

const aria = (id: string, { error, hint }: Pick<Base, 'error' | 'hint'>) => ({
  id, 'aria-invalid': !!error, 'aria-describedby': [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined,
});

export function TextField({ label, error, hint, required, wide, ...props }: Base & React.ComponentProps<typeof Input>) {
  const id = useId();
  return (
    <Wrap {...{ id, label, error, hint, required, wide }}>
      <Input autoComplete="off" required={required} {...aria(id, { error, hint })} {...props} />
    </Wrap>
  );
}

export function TextAreaField({ label, error, hint, required, wide, ...props }: Base & React.ComponentProps<typeof Textarea>) {
  const id = useId();
  return (
    <Wrap {...{ id, label, error, hint, required, wide }}>
      <Textarea required={required} {...aria(id, { error, hint })} {...props} />
    </Wrap>
  );
}

export type SelectOption = { value: string; label: string };

/** `empty` is the text of the "nothing chosen" row. Leave it out when something is always chosen. */
export function SelectField({ label, error, hint, required, wide, options, empty, ...props }: Base & { options: SelectOption[]; empty?: string } & React.ComponentProps<'select'>) {
  const id = useId();
  return (
    <Wrap {...{ id, label, error, hint, required, wide }}>
      <select required={required} {...aria(id, { error, hint })} {...props} className={selectClass}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Wrap>
  );
}

export function CheckField({ label, hint, ...props }: { name?: string; label: string; hint?: string } & React.ComponentProps<typeof Checkbox>) {
  const id = useId();
  return (
    <div className="flex min-h-11 items-center gap-3">
      <Checkbox id={id} {...props} />
      <Label htmlFor={id} className="flex-1 flex-col items-start gap-0.5 font-normal leading-snug">
        {label}
        {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
      </Label>
    </div>
  );
}

type FormProps = { onSubmit: (values: Record<string, FormDataEntryValue>, fd: FormData) => void; error?: string; children: ReactNode; className?: string };

export function Form({ onSubmit, error, children, className }: FormProps) {
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // With the button that was pressed, so a form can have "Save and add another".
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    onSubmit(Object.fromEntries(fd), fd);
  }
  return (
    <form onSubmit={submit} className={cn('flex flex-col gap-5', className)} noValidate>
      {children}
      <FormError code={error} />
    </form>
  );
}

/** A short form in a window, with the blue heading. Render it only while it is open, so it always starts fresh. */
export function FormDialog({ title, intro, onClose, onSubmit, error, pending, submitLabel, children }: Omit<FormProps, 'className'> & {
  title: string; intro?: string; onClose: () => void; pending: boolean; submitLabel: string;
}) {
  const t = useTranslations('admin');
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent closeLabel={t('close')}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className={intro ? undefined : 'sr-only'}>{intro ?? title}</DialogDescription>
        </DialogHeader>
        <Form onSubmit={onSubmit}>
          {children}
          <FormError code={error} />
          <DialogFooter>
            <Button type="button" variant="destructive" onClick={onClose}>{t('cancel')}</Button>
            <Button type="submit" disabled={pending}>{pending ? t('saving') : submitLabel}</Button>
          </DialogFooter>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
