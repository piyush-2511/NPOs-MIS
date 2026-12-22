import { useLocale, useTranslations } from 'next-intl';
import { HBars } from '@/components/patterns/HBars';
import { rupees, usedPercent } from '@/lib/finance/money';
import type { Locale } from '@/lib/i18n/config';

/** How much of each program's sanctioned amount is spent. */
export function BudgetBars({ items, linked }: { items: { id: string; name: string; spent: number; budget: number }[]; linked?: boolean }) {
  const t = useTranslations('finance.budgets');
  const locale = useLocale() as Locale;
  return (
    <HBars
      items={items.map((p) => {
        const used = usedPercent(p.spent, p.budget);
        return {
          id: p.id, label: p.name, href: linked ? `/finance/budgets/${p.id}` : undefined, value: t('ofBudget', { spent: rupees(p.spent, locale), budget: rupees(p.budget, locale) }),
          percent: used ?? (p.spent > 0 ? 100 : 0), over: p.spent > p.budget, note: p.spent > p.budget ? t('states.over') : used === null ? undefined : t('percent', { n: used }),
        };
      })}
    />
  );
}
