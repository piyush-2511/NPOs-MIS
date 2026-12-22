import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { Card, CardTitle } from '@/components/ui/card';
import { ChangePasswordForm } from '@/features/auth/components/ChangePasswordForm';

export async function SecurityPanel({ needsCode }: { needsCode: boolean }) {
  const t = await getTranslations('account.security');
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="flex flex-col gap-4">
        <CardTitle>{t('passwordTitle')}</CardTitle>
        <ChangePasswordForm next="/account?tab=security" />
      </Card>
      <Card className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <CardTitle>{t('mfaTitle')}</CardTitle>
          <Badge tone={needsCode ? 'ok' : 'neutral'}>{needsCode ? t('mfaOn') : t('mfaOff')}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">{needsCode ? t('mfaRequired') : t('mfaNotNeeded')}</p>
      </Card>
    </div>
  );
}
