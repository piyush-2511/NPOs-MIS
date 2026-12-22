import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';

const TONES = { supervisor: 'warn', approval: 'warn', payment: 'info', returned: 'bad', paid: 'ok' } as const;

export function ClaimStatus({ status }: { status: string }) {
  const t = useTranslations('finance.claims.statuses');
  return <Badge tone={TONES[status as keyof typeof TONES]}>{t(status)}</Badge>;
}
