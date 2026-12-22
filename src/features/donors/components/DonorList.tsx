'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { FolderOpenIcon, GiftIcon, HeartIcon, LinkIcon, MailIcon, PlusIcon } from 'lucide-react';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { Details, ListWithPanel, SidePanel } from '@/components/patterns/SidePanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { rupees } from '@/lib/finance/money';
import { showFlex } from '@/lib/forms/flex-values';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { exportDonorsAction } from '../exports';
import type { DonorChoices, DonorRow, RecentDonations } from '../queries';

type Props = {
  rows: DonorRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null;
  choices: DonorChoices; recent: RecentDonations | null; query: string; can: { add: boolean; edit: boolean; donate: boolean; engage: boolean; export: boolean };
};

export function DonorList({ choices, recent, query, can, ...table }: Props) {
  const t = useTranslations('fund.donor');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [chosen, setChosen] = useState<string>();
  const open = table.rows.find((d) => d.id === chosen) ?? table.rows[0];
  const type = (d: DonorRow) => choices.form.types.find((x) => x.id === d.type_id)?.name ?? '';
  const badge = (d: DonorRow) => {
    const s = choices.statuses.find((x) => x.id === d.status_id);
    return <Badge tone={s?.behaviour === 'closed' ? 'neutral' : 'ok'}>{s?.label}</Badge>;
  };
  const field = (d: DonorRow, key: string) => {
    const f = choices.form.sections.flatMap((s) => s.fields).find((x) => x.key === key);
    return f ? showFlex(f, d.data[key], '', '') : '';
  };
  const columns: Column<DonorRow>[] = [
    { key: 'name', label: t('name'), cell: (d) => <Link href={`/fundraising/donors/${d.id}`} className="font-medium">{d.name}</Link>, sortable: true, locked: true },
    { key: 'file_no', label: t('fileNo'), cell: (d) => d.file_no, sortable: true },
    { key: 'registered_on', label: t('registered'), cell: (d) => formatDate(d.registered_on, locale), sortable: true },
    { key: 'phone', label: t('phone'), cell: (d) => d.phone ?? '' },
    { key: 'type', label: t('type'), cell: type },
    { key: 'status', label: t('status'), cell: badge },
  ];
  const last = open && recent ? (recent[open.id] ?? []) : null;
  const act = (href: string, Icon: typeof HeartIcon, label: string) => <Button asChild variant="quiet"><Link href={href} className="no-underline"><Icon className="size-4" aria-hidden /> {label}</Link></Button>;
  return (
    <ListWithPanel
      panel={open && (
        <SidePanel
          label={t('chosen')} title={open.name}
          actions={
            <div className="grid w-full grid-cols-2 gap-2">
              {act(`/fundraising/donors/${open.id}`, FolderOpenIcon, t('file'))}
              {can.donate && !open.trashed_at && act(`/fundraising/donations/new?donor=${open.id}`, HeartIcon, t('donate'))}
              {can.donate && !open.trashed_at && act(`/fundraising/in-kind/new?donor=${open.id}`, GiftIcon, t('giveGoods'))}
              {can.engage && !open.trashed_at && act(`/fundraising/engagements/new?donor=${open.id}`, MailIcon, t('addEngagement'))}
              {can.edit && !open.trashed_at && act(`/fundraising/donors/${open.id}?tab=beneficiaries`, LinkIcon, t('linkBeneficiary'))}
            </div>
          }
        >
          <Details items={[[t('fileNo'), open.file_no], [t('status'), badge(open)], [t('type'), type(open)], [t('category'), field(open, 'category')],
            [t('address'), [open.data.address_first_line, open.data.city_or_taluk, field(open, 'state')].filter(Boolean).join(', ')], [t('email'), open.email], [t('phone'), open.phone], [t('updated'), formatDate(open.updated_at, locale)]]} />
          {last && (
            <section>
              <h3 className="mb-1.5 text-sm font-semibold">{t('recent')}</h3>
              {last.length ? (
                <ul className="flex flex-col gap-1 text-sm">
                  {last.map((x) => <li key={x.id}><Link href={`/fundraising/donations/${x.id}`}>{formatDate(x.donated_on, locale)}</Link>: {rupees(x.amount_inr, locale)} <span className="text-muted-foreground">{x.status}</span></li>)}
                </ul>
              ) : <p className="text-sm text-muted-foreground">{t('noRecent')}</p>}
            </section>
          )}
        </SidePanel>
      )}
    >
      <DataTable
        {...table} columns={columns} rowKey={(d) => d.id} viewKey="donors" onRowClick={(d) => setChosen(d.id)} rowLabel={(d) => tc('showNamed', { name: d.name })} activeKey={open?.id}
        mobileTitle={(d) => <span className="flex flex-wrap items-center gap-2">{d.name} {badge(d)}</span>} mobileSubtitle={(d) => `${d.file_no} · ${type(d)}`} empty={t('none')}
        toolbar={
          <>
            {can.export && <DownloadButton label={t('export')} make={() => exportDonorsAction({ query })} />}
            {can.add && <Button asChild><Link href="/fundraising/donors/new" className="no-underline"><PlusIcon aria-hidden /> {t('add')}</Link></Button>}
          </>
        }
      />
    </ListWithPanel>
  );
}
