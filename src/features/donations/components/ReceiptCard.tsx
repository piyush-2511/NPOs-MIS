'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { FileTextIcon, MailIcon, ReceiptTextIcon, XIcon } from 'lucide-react';
import { toast } from 'sonner';
import { FormDialog, FormGrid, SelectField, TextAreaField, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { cancelReceiptAction, issueReceiptAction, sendReceiptAction } from '../actions';
import type { ReceiptRow } from '../queries';

/**
 * The receipts of one donation or gift of goods: give one, open it in Hindi or English, email it, or cancel it.
 * `blocked` says why no receipt can be given yet, `note` why it would have no tax benefit.
 */
export function ReceiptCard({ kind, id, receipts, email, blocked, note, canGive }: {
  kind: 'donation' | 'in_kind'; id: string; receipts: ReceiptRow[]; email: string | null; blocked?: string | null; note?: string | null; canGive: boolean;
}) {
  const t = useTranslations('fund.receipt');
  const locale = useLocale() as Locale;
  const [open, setOpen] = useState<'send' | 'cancel' | null>(null);
  const { pending, run } = useQuickSave();
  const current = receipts.find((r) => !r.cancelled_at);
  return (
    <Card>
      <CardBar>
        {t('title')}
        {canGive && !current && !blocked && <Button size="sm" variant="quiet" disabled={pending} onClick={() => run(() => issueReceiptAction({ kind, id }), () => toast.success(t('given')))}><ReceiptTextIcon aria-hidden /> {t('give')}</Button>}
      </CardBar>
      {!current && blocked && <p className="text-sm text-muted-foreground">{blocked}</p>}
      {!current && !blocked && note && <p className="rounded-md bg-warn-bg px-3 py-2 text-sm text-warn-fg">{note}</p>}
      <PlainTable
        caption={t('title')} empty={t('none')} headers={[t('number'), t('issued'), t('tax'), t('state'), t('open')]}
        rows={receipts.map((r) => ({
          key: r.id,
          cells: [
            <span key="n" className="font-medium">{r.number}</span>, formatDate(r.issued_on, locale), r.tax_benefit ? t('yes') : t('noBecause', { reason: t(`reasons.${r.tax_reason}`) }),
            r.cancelled_at ? <span key="s"><Badge tone="bad">{t('cancelled')}</Badge> <span className="text-muted-foreground">{r.cancel_reason}</span></span>
              : r.sent_at ? <span key="s"><Badge tone="ok">{t('sent')}</Badge> <span className="text-muted-foreground">{t('sentTo', { to: r.sent_to ?? '', date: formatDate(r.sent_at, locale) })}</span></span> : <Badge key="s" tone="info">{t('valid')}</Badge>,
            <span key="o" className="flex flex-wrap gap-x-3">
              {(['en', 'hi'] as const).map((l) => <a key={l} href={`/api/receipts/${r.id}?lang=${l}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1"><FileTextIcon className="size-4" aria-hidden />{t(`lang.${l}`)}</a>)}
            </span>,
          ],
        }))}
      />
      {canGive && current && (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="quiet" onClick={() => setOpen('send')}><MailIcon aria-hidden /> {current.sent_at ? t('sendAgain') : t('send')}</Button>
          <Button size="sm" variant="destructive" onClick={() => setOpen('cancel')}><XIcon aria-hidden /> {t('cancel')}</Button>
        </div>
      )}
      {open === 'send' && current && <SendDialog id={current.id} number={current.number} email={email} onClose={() => setOpen(null)} />}
      {open === 'cancel' && current && <CancelDialog id={current.id} number={current.number} onClose={() => setOpen(null)} />}
    </Card>
  );
}

function SendDialog({ id, number, email, onClose }: { id: string; number: string; email: string | null; onClose: () => void }) {
  const t = useTranslations('fund.receipt');
  const locale = useLocale();
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog title={t('sendTitle', { number })} intro={t('sendIntro')} onClose={onClose} pending={pending} error={error} submitLabel={t('send')}
      onSubmit={(v) => save(() => sendReceiptAction({ id, ...v }), () => { toast.success(t('sentDone')); onClose(); })}>
      <FormGrid narrow>
        <TextField name="to" type="email" label={t('to')} required maxLength={254} defaultValue={email ?? ''} error={fields.to} />
        <SelectField name="lang" label={t('language')} options={(['en', 'hi'] as const).map((l) => ({ value: l, label: t(`lang.${l}`) }))} defaultValue={locale} error={fields.lang} />
      </FormGrid>
    </FormDialog>
  );
}

function CancelDialog({ id, number, onClose }: { id: string; number: string; onClose: () => void }) {
  const t = useTranslations('fund.receipt');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog title={t('cancelTitle', { number })} intro={t('cancelIntro')} onClose={onClose} pending={pending} error={error} submitLabel={t('cancel')}
      onSubmit={(v) => save(() => cancelReceiptAction({ id, reason: String(v.reason ?? '') }), () => { toast.success(t('cancelDone')); onClose(); })}>
      <TextAreaField name="reason" label={t('reason')} required rows={2} maxLength={500} error={fields.reason} />
    </FormDialog>
  );
}
