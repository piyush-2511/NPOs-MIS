'use client';

import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils';
import type { PhotoConsent } from '@/lib/legacy/database.types';

/** Per-photo consent (yes / no / not asked) and the children-present flag. Only "yes" can ever be used publicly. */
export function ConsentToggle({
  id,
  consent,
  childrenPresent,
  locked,
  onChange,
}: {
  id: string;
  consent: PhotoConsent;
  childrenPresent: boolean;
  locked?: boolean;
  onChange: (v: { consent: PhotoConsent; childrenPresent: boolean }) => void;
}) {
  const t = useTranslations('media');
  const tone = { yes: 'border-green bg-green text-navy', no: 'border-bad-fg bg-bad-bg text-bad-fg', not_asked: 'border-primary bg-primary text-primary-foreground' };
  return (
    <div className="flex flex-col gap-2">
      <div role="radiogroup" aria-label={t('consent.label')} className="grid grid-cols-3 gap-1">
        {(['yes', 'no', 'not_asked'] as const).map((c) => (
          <button
            key={c}
            id={`${id}-${c}`}
            type="button"
            role="radio"
            aria-checked={consent === c}
            disabled={locked}
            onClick={() => onChange({ consent: c, childrenPresent })}
            className={cn('min-h-11 rounded-lg border px-2 text-sm disabled:opacity-70', consent === c ? tone[c] : 'border-border bg-card')}
          >
            {t(`consent.${c}`)}
          </button>
        ))}
      </div>
      {locked && <p className="text-xs text-muted-foreground">{t('consent.fromRecord')}</p>}
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" className="size-5" checked={childrenPresent} onChange={(e) => onChange({ consent, childrenPresent: e.target.checked })} />
        {t('consent.children')}
      </label>
    </div>
  );
}
