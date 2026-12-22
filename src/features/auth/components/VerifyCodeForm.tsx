'use client';

import { useActionState, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { resendCodeAction, sendSignInCodeAction, verifyCodeAction, verifySignInCodeAction } from '../actions';
import type { ActionState } from '../schema';
import { Field, FormError } from './Field';

const RESEND_AFTER = 60;

type Props = { email: string; next?: string; mode?: 'signUp' | 'signIn'; sent?: boolean };

/** Enter an emailed code: to confirm a new address, or as the second step of sign-in. */
export function VerifyCodeForm({ email, next, mode = 'signUp', sent = true }: Props) {
  const t = useTranslations('auth');
  const [state, action, pending] = useActionState<ActionState, FormData>(mode === 'signIn' ? verifySignInCodeAction : verifyCodeAction, {});
  const [resend, resendAction, resending] = useActionState<ActionState, FormData>(mode === 'signIn' ? sendSignInCodeAction : resendCodeAction, {});
  const [wait, setWait] = useState(sent ? RESEND_AFTER : 0);
  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);
  // Restart the countdown after a successful resend.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (resend.ok) setWait(RESEND_AFTER); }, [resend]);

  return (
    <div className="flex flex-col gap-4">
      {(sent || resend.ok) && <form action={action} className="flex flex-col gap-4" noValidate>
        <input type="hidden" name="email" value={email} />
        <input type="hidden" name="next" value={next ?? ''} />
        <FormError code={state.error} />
        <Field name="code" label={t('fields.emailCode')} inputMode="numeric" autoComplete="one-time-code" pattern="\d{6,10}" maxLength={10} className="font-mono text-xl tracking-[0.4em]" error={state.fieldErrors?.code} required autoFocus />
        <Button type="submit" disabled={pending}>
          {pending ? t('actions.verifying') : t('actions.verify')}
        </Button>
      </form>}
      <form action={resendAction}>
        <input type="hidden" name="email" value={email} />
        <Button type="submit" variant={sent || resend.ok ? 'ghost' : 'default'} className="w-full" disabled={wait > 0 || resending}>
          {wait > 0 ? t('verify.resendIn', { seconds: wait }) : sent || resend.ok ? t('actions.resend') : t('mfa.send')}
        </Button>
        {resend.info && <p role="status" className="text-center text-sm text-ok-fg">{t(`info.${resend.info}`)}</p>}
        <FormError code={resend.error} />
      </form>
    </div>
  );
}
