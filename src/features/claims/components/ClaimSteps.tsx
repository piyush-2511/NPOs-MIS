import { useTranslations } from 'next-intl';
import { CheckIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const ORDER = ['supervisor', 'approval', 'payment', 'paid'];

/** Where the claim is now: with the supervisor, the admin, the accounts, or finished. */
export function ClaimSteps({ status, adminAbove, withSupervisor }: { status: string; adminAbove: string; withSupervisor: boolean }) {
  const t = useTranslations('finance.claims');
  const now = ORDER.indexOf(status);
  const steps = ORDER.filter((s) => s !== 'supervisor' || withSupervisor);
  return (
    <ol className="mt-4 flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:gap-5">
      {steps.map((s, i) => {
        const done = ORDER.indexOf(s) < now || status === 'paid';
        const here = s === status && !done;
        return (
          <li key={s} aria-current={here ? 'step' : undefined} className={cn('flex items-center gap-2 text-sm text-muted-foreground', here && 'font-semibold text-foreground', done && 'text-ok-fg')}>
            <span aria-hidden className={cn('grid size-7 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold', here && 'bg-bar text-white', done && 'bg-ok-bg')}>{done ? <CheckIcon className="size-4" /> : i + 1}</span>
            {s === 'approval' && withSupervisor ? t('adminStep', { amount: adminAbove }) : t(`statuses.${s}`)}
            {done && <span className="sr-only">{t('done')}</span>}
          </li>
        );
      })}
    </ol>
  );
}
