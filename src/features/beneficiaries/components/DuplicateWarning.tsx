'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CircleAlertIcon, TriangleAlertIcon } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';

export type Duplicate = { id: string; code: string; name: string | null; place: string | null; reason: 'aadhaar' | 'phone_name' | 'name_dob'; score: number; visible: boolean };

/** Possible duplicates before saving: an Aadhaar match blocks; other matches need an explicit "register anyway". */
export function DuplicateWarning({ items, confirmed, onConfirm }: { items: Duplicate[]; confirmed: boolean; onConfirm: (v: boolean) => void }) {
  const t = useTranslations('program');
  if (!items.length) return null;
  const blocked = items.some((d) => d.reason === 'aadhaar');
  return (
    <section role="alert" className={`flex flex-col gap-2 rounded-xl px-4 py-3 text-sm ${blocked ? 'bg-bad-bg text-bad-fg' : 'bg-warn-bg text-warn-fg'}`}>
      <p className="flex items-center gap-2 font-semibold">
        {blocked ? <CircleAlertIcon className="size-4" aria-hidden /> : <TriangleAlertIcon className="size-4" aria-hidden />}
        {blocked ? t('duplicates.blocked') : t('duplicates.title', { n: items.length })}
      </p>
      <ul className="flex flex-col gap-1">
        {items.map((d) => (
          <li key={d.id}>
            <span className="font-mono">{d.code}</span>{' '}
            {d.visible && d.name ? (
              <Link href={`/program/beneficiaries/${d.id}`} target="_blank" className="font-medium">
                {d.name}
              </Link>
            ) : (
              <span>{t('duplicates.otherProgram')}</span>
            )}
            {d.place ? ` · ${d.place}` : ''} · {t(`duplicates.reasons.${d.reason}`)}
          </li>
        ))}
      </ul>
      {!blocked && (
        <label className="flex min-h-11 items-center gap-2">
          <Checkbox checked={confirmed} onCheckedChange={(v) => onConfirm(v === true)} />
          {t('duplicates.confirm')}
        </label>
      )}
    </section>
  );
}
