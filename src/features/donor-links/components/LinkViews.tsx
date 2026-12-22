'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PlusIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable } from '@/components/patterns/DataTable/DataTable';
import { FormDialog, FormGrid, TextField, useQuickSave, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { WhoPicker } from '@/features/service-work/components/WhoPicker';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { linkBeneficiaryAction, unlinkBeneficiaryAction } from '../actions';
import type { DonorLink, LinkRow } from '../queries';

export function LinkList(table: { rows: LinkRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null }) {
  const t = useTranslations('fund.links');
  const names = (r: LinkRow) => {
    const seen = r.links.flatMap((l) => (l.beneficiary ? [l.beneficiary.name] : []));
    const more = r.links.length - Math.min(seen.length, 5);
    return [...seen.slice(0, 5), ...(more ? [t('more', { n: more })] : [])].join(', ');
  };
  return (
    <DataTable
      {...table} rowKey={(r) => r.id} viewKey="donor-links" empty={t('noneList')} mobileTitle={(r) => r.name} mobileSubtitle={names}
      columns={[
        { key: 'name', label: t('donor'), cell: (r) => <Link href={`/fundraising/donors/${r.id}?tab=beneficiaries`} className="font-medium">{r.name}</Link>, sortable: true, locked: true },
        { key: 'file_no', label: t('fileNo'), cell: (r) => r.file_no }, { key: 'count', label: t('count'), cell: (r) => r.links.length, align: 'right' }, { key: 'beneficiaries', label: t('beneficiaries'), cell: names },
      ]}
    />
  );
}

/** The beneficiaries a donor supports, on the donor file. */
export function DonorLinksTab({ donorId, links, canEdit, canFind, today }: { donorId: string; links: DonorLink[]; canEdit: boolean; canFind: boolean; today: string }) {
  const t = useTranslations('fund.links');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [adding, setAdding] = useState(false);
  const { pending: removing, run } = useQuickSave();
  const { pending, error, fields, save } = useSave();
  return (
    <Card>
      <CardBar>{t('beneficiaries')}{canEdit && canFind && <Button size="sm" variant="quiet" onClick={() => setAdding(true)}><PlusIcon aria-hidden /> {t('link')}</Button>}</CardBar>
      {canEdit && !canFind && <p className="text-sm text-muted-foreground">{t('needProgram')}</p>}
      <PlainTable
        caption={t('beneficiaries')} empty={t('none')} headers={[t('beneficiary'), t('fileNo'), t('since'), t('note'), ...(canEdit ? [tc('actions')] : [])]}
        rows={links.map((l) => ({
          key: l.beneficiary_id,
          cells: [
            l.beneficiary ? <Link key="b" href={`/program/beneficiaries/${l.beneficiary.id}`}>{l.beneficiary.name}</Link> : t('hidden'), l.beneficiary?.file_no ?? '', formatDate(l.since, locale), l.note ?? '',
            ...(canEdit ? [
              <Button key="r" size="sm" variant="ghost" disabled={removing} aria-label={t('unlinkNamed', { name: l.beneficiary?.name ?? '' })}
                onClick={() => window.confirm(t('unlinkAsk')) && run(() => unlinkBeneficiaryAction({ donor_id: donorId, beneficiary_id: l.beneficiary_id }), () => toast.success(t('unlinked')))}><Trash2Icon aria-hidden /></Button>,
            ] : []),
          ],
        }))}
      />
      {adding && (
        <FormDialog title={t('link')} onClose={() => setAdding(false)} pending={pending} error={error} submitLabel={tc('save')}
          onSubmit={(v) => save(() => linkBeneficiaryAction({ donor_id: donorId, who: v.who, since: v.since, note: v.note }), () => { toast.success(t('linked')); setAdding(false); })}>
          <FormGrid narrow>
            <WhoPicker batches={[]} allowBatch={false} error={fields.who} />
            <TextField name="since" type="date" label={t('since')} required defaultValue={today} error={fields.since} />
            <TextField name="note" label={t('note')} maxLength={500} error={fields.note} />
          </FormGrid>
        </FormDialog>
      )}
    </Card>
  );
}
