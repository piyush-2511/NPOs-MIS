'use client';

import { Label } from '@/components/ui/label';
import { SectionForm, type FieldSpec, type SectionProps } from '../BeneficiaryFile';

const FIELDS: FieldSpec[] = [
  { key: 'items', type: 'rows', columns: [
    { key: 'need', type: 'text' },
    { key: 'priority', type: 'select', options: ['high', 'medium', 'low'], group: 'priority' },
    { key: 'status', type: 'select', options: ['identified', 'in_progress', 'met', 'referred', 'not_possible'], group: 'need_status' },
    { key: 'identified_on', type: 'date' },
  ] },
];

/** Needs with their status and the service that addresses each (linked to the catalogue). */
export function NeedsSection(props: SectionProps) {
  return (
    <SectionForm
      section="needs"
      fields={FIELDS}
      props={props}
      extra={(d, set) => {
        const items = Array.isArray(d.items) ? (d.items as Record<string, string | number | boolean | null>[]) : [];
        if (!items.length || !props.services.length) return null;
        return (
          <div className="flex flex-col gap-2 sm:col-span-2">
            {items.map((it, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
                <Label htmlFor={`need-svc-${i}`} className="min-w-40">
                  {String(it.need ?? '—')}
                </Label>
                <select
                  id={`need-svc-${i}`}
                  className="min-h-11 flex-1 rounded-lg border border-input bg-card px-3"
                  value={(it.service_id as string) ?? ''}
                  onChange={(e) => set({ items: items.map((x, j) => (j === i ? { ...x, service_id: e.target.value || null } : x)) })}
                >
                  <option value="">—</option>
                  {props.services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        );
      }}
    />
  );
}
