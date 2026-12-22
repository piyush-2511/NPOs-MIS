'use client';

import { useTranslations } from 'next-intl';
import { TriangleAlertIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { checkPlaceName, type PlaceCandidate } from '@/lib/places/match';

/**
 * "Did you mean Chatra?" while someone types a place name that is close to one already in the directory under the
 * same parent (Chhatra vs Chatra). Matching runs in the browser with the same rules as Postgres.
 */
export function NameWarning({
  typed,
  siblings,
  onUse,
}: {
  typed: string;
  siblings: PlaceCandidate[];
  onUse: (place: PlaceCandidate) => void;
}) {
  const t = useTranslations('places');
  const r = checkPlaceName(typed, siblings);
  if (r.kind === 'new') return null;
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 rounded-lg bg-warn-bg px-3 py-2 text-sm text-warn-fg">
      <TriangleAlertIcon className="size-4 shrink-0" aria-hidden />
      <span className="flex-1">
        {r.kind === 'exact' ? t('warning.exists', { name: r.place.name }) : t('warning.similar', { name: r.place.name })}
      </span>
      <Button type="button" size="sm" variant="outline" onClick={() => onUse(r.place)}>
        {t('warning.use', { name: r.place.name })}
      </Button>
    </div>
  );
}
