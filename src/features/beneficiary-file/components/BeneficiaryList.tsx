'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarPlusIcon, CheckCheckIcon, ClipboardListIcon, FolderOpenIcon, MapPinIcon, PlusIcon, UserIcon } from 'lucide-react';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { Details, ListWithPanel, SidePanel } from '@/components/patterns/SidePanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { exportBeneficiariesAction } from '../exports';
import type { BeneficiaryChoices, BeneficiaryRow } from '../queries';
import { ageOf, fieldLabel } from '../show';
import { ChangeLocation } from './ChangeLocation';

type Props = {
  rows: BeneficiaryRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null;
  choices: BeneficiaryChoices; today: string; query: string;
  can: { add: boolean; move: boolean; schedule: boolean; assess: boolean; export: boolean };
};

export function BeneficiaryList({ choices, today, query, can, ...table }: Props) {
  const t = useTranslations('work.ben');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [chosen, setChosen] = useState<string>();
  const [moving, setMoving] = useState(false);
  const open = table.rows.find((b) => b.id === chosen) ?? table.rows[0];
  const status = (b: BeneficiaryRow) => choices.statuses.find((s) => s.id === b.status_id);
  const badge = (b: BeneficiaryRow) => <Badge tone={status(b)?.behaviour === 'closed' ? 'neutral' : 'ok'}>{status(b)?.label}</Badge>;
  const dob = (b: BeneficiaryRow) => (b.data.date_of_birth && !b.data.date_of_birth_is_approximate ? formatDate(String(b.data.date_of_birth), locale) : '');
  const show = (key: string, b: BeneficiaryRow) => fieldLabel(choices.form, key, b.data[key]);

  const columns: Column<BeneficiaryRow>[] = [
    { key: 'name', label: t('name'), cell: (b) => <Link href={`/program/beneficiaries/${b.id}`} className="font-medium">{b.name}</Link>, sortable: true, locked: true },
    { key: 'file_no', label: t('fileNo'), cell: (b) => b.file_no, sortable: true },
    { key: 'dob', label: t('dob'), cell: dob },
    { key: 'registered_on', label: t('registered'), cell: (b) => formatDate(b.registered_on, locale), sortable: true },
    { key: 'phone', label: t('phone'), cell: (b) => b.phone ?? '' },
    { key: 'city', label: t('city'), cell: (b) => String(b.data.city_or_taluk ?? '') },
    { key: 'status', label: t('status'), cell: badge },
  ];
  const age = open ? ageOf(open.data, today) : null;
  const icon = 'size-4';
  return (
    <>
      <ListWithPanel
        panel={open && (
          <SidePanel
            label={t('chosen')}
            title={[open.name, show('gender', open), age === null ? t('ageUnknown') : t('years', { n: age })].filter(Boolean).join(', ')}
            actions={
              <div className="grid w-full grid-cols-2 gap-2">
                <Button asChild variant="quiet"><Link href={`/program/beneficiaries/${open.id}`} className="no-underline"><FolderOpenIcon className={icon} aria-hidden /> {t('file')}</Link></Button>
                <Button asChild variant="quiet"><Link href={`/program/beneficiaries/${open.id}/profile`} className="no-underline"><UserIcon className={icon} aria-hidden /> {t('profile')}</Link></Button>
                {can.schedule && <Button asChild variant="quiet"><Link href={`/program/services/scheduled/new?beneficiary=${open.id}`} className="no-underline"><CalendarPlusIcon className={icon} aria-hidden /> {t('schedule')}</Link></Button>}
                {can.schedule && <Button asChild variant="quiet"><Link href={`/program/services/availed/new?beneficiary=${open.id}`} className="no-underline"><CheckCheckIcon className={icon} aria-hidden /> {t('avail')}</Link></Button>}
                {can.move && <Button variant="quiet" onClick={() => setMoving(true)}><MapPinIcon className={icon} aria-hidden /> {t('changeLocation')}</Button>}
                {can.assess && <Button asChild variant="quiet"><Link href={`/program/assessments/new?beneficiary=${open.id}`} className="no-underline"><ClipboardListIcon className={icon} aria-hidden /> {t('addAssessment')}</Link></Button>}
              </div>
            }
          >
            <Details
              items={[
                [t('fileNo'), open.file_no],
                [t('branch'), choices.branches.find((x) => x.id === open.branch_id)?.name],
                [t('type'), choices.form.types.find((x) => x.id === open.type_id)?.name],
                [t('status'), badge(open)],
                [t('aadhaar'), open.data.aadhaar_last_4_digits ? `XXXX XXXX ${String(open.data.aadhaar_last_4_digits)}` : null],
                [t('parent'), String(open.data.parent_guardian ?? '')],
                [t('population'), show('population', open)],
                [t('purpose'), show('purpose_of_visit', open)],
                [t('updated'), formatDate(open.updated_at, locale)],
              ]}
            />
          </SidePanel>
        )}
      >
        <DataTable
          {...table} columns={columns} rowKey={(b) => b.id} viewKey="beneficiaries"
          onRowClick={(b) => setChosen(b.id)} rowLabel={(b) => tc('showNamed', { name: b.name })} activeKey={open?.id}
          mobileTitle={(b) => <span className="flex flex-wrap items-center gap-2">{b.name} {badge(b)}</span>}
          mobileSubtitle={(b) => `${b.file_no} · ${formatDate(b.registered_on, locale)}`}
          empty={t('none')}
          toolbar={
            <>
              {can.export && <DownloadButton label={t('export')} make={() => exportBeneficiariesAction({ query })} />}
              {can.add && <Button asChild><Link href="/program/beneficiaries/new" className="no-underline"><PlusIcon aria-hidden /> {t('add')}</Link></Button>}
            </>
          }
        />
      </ListWithPanel>
      {moving && open && <ChangeLocation id={open.id} name={open.name} branchId={open.branch_id} branches={choices.branches} today={today} onClose={() => setMoving(false)} />}
    </>
  );
}
