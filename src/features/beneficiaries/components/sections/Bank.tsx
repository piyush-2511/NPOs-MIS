'use client';

import { useRef, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { EyeIcon, SearchIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useCan } from '@/hooks/useCan';
import { lookupIfscAction, revealBankAction } from '../../actions';
import { SectionForm, type FieldSpec, type SectionProps } from '../BeneficiaryFile';

const FIELDS: FieldSpec[] = [
  { key: 'holder_name', type: 'text' },
  { key: 'account_type', type: 'select', options: ['savings', 'jan_dhan', 'current', 'post_office'] },
];

/**
 * Bank details for DBT and stipends. The account number is write-only here: it is encrypted on the server, only the
 * last four digits are shown, and revealing it in full is logged in the activity log.
 */
export function BankSection(props: SectionProps) {
  const t = useTranslations('program');
  const canReveal = useCan('pii.bank.reveal');
  const account = useRef('');
  const [revealed, setRevealed] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <SectionForm
      section="bank"
      fields={FIELDS}
      props={props}
      bankAccount={() => account.current || undefined}
      extra={(d, set) => (
        <>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bank-ifsc">{t('file.bank.ifsc')}</Label>
            <div className="flex gap-2">
              <Input
                id="bank-ifsc"
                className="font-mono uppercase"
                maxLength={11}
                value={(d.ifsc as string) ?? ''}
                onChange={(e) => set({ ifsc: e.target.value.toUpperCase() })}
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={t('file.bank.lookup')}
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await lookupIfscAction({ ifsc: (d.ifsc as string) ?? '' });
                    if (!res.ok) return void toast.error(t(`errors.${Object.values(res.fieldErrors ?? {})[0] ?? res.error}`));
                    set({ bank_name: res.data.bank, branch: res.data.branch });
                  })
                }
              >
                <SearchIcon aria-hidden />
              </Button>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bank-name">{t('file.bank.bank_name')}</Label>
            <Input id="bank-name" value={(d.bank_name as string) ?? ''} onChange={(e) => set({ bank_name: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bank-branch">{t('file.bank.branch')}</Label>
            <Input id="bank-branch" value={(d.branch as string) ?? ''} onChange={(e) => set({ branch: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bank-acc">{d.account_last4 ? t('file.bank.replaceAccount', { last4: String(d.account_last4) }) : t('file.bank.account')}</Label>
            <Input id="bank-acc" className="font-mono" inputMode="numeric" autoComplete="off" onChange={(e) => (account.current = e.target.value.replace(/\D/g, ''))} />
          </div>
          {!!d.account_last4 && canReveal && (
            <div className="flex items-center gap-2 text-sm sm:col-span-2">
              <span className="font-mono">{revealed ?? `XXXX XXXX ${d.account_last4}`}</span>
              {!revealed && (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const res = await revealBankAction({ beneficiaryId: props.beneficiaryId });
                      if (!res.ok) return void toast.error(t(`errors.${res.error}`));
                      setRevealed(res.data.account);
                    })
                  }
                >
                  <EyeIcon aria-hidden /> {t('file.bank.reveal')}
                </Button>
              )}
            </div>
          )}
        </>
      )}
    />
  );
}
