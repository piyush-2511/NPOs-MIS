'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { BadgeIcon, FolderOpenIcon, PlusIcon, UserPlusIcon } from 'lucide-react';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { DownloadButton } from '@/components/patterns/DownloadButton';
import { Details, ListWithPanel, SidePanel } from '@/components/patterns/SidePanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { exportEmployeesAction } from '../exports';
import type { EmployeeChoices, EmployeeRow } from '../queries';

type Props = {
  rows: EmployeeRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null; choices: EmployeeChoices;
  /** The needed papers that are missing, by employee. */ missing: Record<string, string[]>; query: string; canEdit: boolean;
};

export function EmployeeList({ choices, missing, query, canEdit, ...table }: Props) {
  const t = useTranslations('hr.emp');
  const tc = useTranslations('admin');
  const locale = useLocale() as Locale;
  const [chosen, setChosen] = useState<string>();
  const open = table.rows.find((e) => e.id === chosen) ?? table.rows[0];
  const label = (list: { id: string; label: string }[], id: string | null) => list.find((x) => x.id === id)?.label ?? '';
  const named = (list: { id: string; name: string }[], id: string | null) => list.find((x) => x.id === id)?.name ?? '';
  const badge = (e: EmployeeRow) => {
    const s = choices.lists.employee_status.find((x) => x.id === e.status_id);
    return <Badge tone={s?.behaviour === 'left' ? 'neutral' : e.left_on ? 'warn' : 'ok'}>{s?.label}</Badge>;
  };
  const papers = (e: EmployeeRow) => (missing[e.id] ? <Badge tone="warn">{t('papersMissing', { n: missing[e.id]!.length })}</Badge> : <Badge tone="ok">{t('papersOk')}</Badge>);
  const columns: Column<EmployeeRow>[] = [
    { key: 'name', label: t('name'), cell: (e) => <Link href={`/hr/employees/${e.id}`} className="font-medium">{e.name}</Link>, sortable: true, locked: true },
    { key: 'code', label: t('code'), cell: (e) => e.code, sortable: true },
    { key: 'designation', label: t('designation'), cell: (e) => label(choices.lists.designation, e.designation_id) },
    { key: 'department', label: t('department'), cell: (e) => named(choices.departments, e.department_id) },
    { key: 'branch', label: t('branch'), cell: (e) => named(choices.branches, e.branch_id) },
    { key: 'joined_on', label: t('joined'), cell: (e) => formatDate(e.joined_on, locale), sortable: true },
    { key: 'status', label: t('status'), cell: badge },
    { key: 'papers', label: t('papers'), cell: papers },
  ];
  return (
    <ListWithPanel
      panel={open && (
        <SidePanel label={t('chosen')} title={open.name}
          actions={
            <div className="grid w-full grid-cols-2 gap-2">
              <Button asChild variant="quiet"><Link href={`/hr/employees/${open.id}`} className="no-underline"><FolderOpenIcon aria-hidden /> {t('file')}</Link></Button>
              <Button asChild variant="quiet"><a href={`/api/staff-cards/${open.id}`} target="_blank" rel="noreferrer" className="no-underline"><BadgeIcon aria-hidden /> {t('idCard')}</a></Button>
            </div>
          }>
          <Details items={[[t('code'), open.code], [t('status'), badge(open)], [t('designation'), label(choices.lists.designation, open.designation_id)], [t('department'), named(choices.departments, open.department_id)], [t('type'), named(choices.form.types, open.type_id)],
            [t('phone'), open.phone], [t('email'), open.email], [t('missing'), missing[open.id]?.map((id) => label(choices.lists.staff_document, id)).join(', ') ?? t('nothing')]]} />
        </SidePanel>
      )}
    >
      <DataTable
        {...table} columns={columns} rowKey={(e) => e.id} viewKey="employees" onRowClick={(e) => setChosen(e.id)} rowLabel={(e) => tc('showNamed', { name: e.name })} activeKey={open?.id}
        mobileTitle={(e) => <span className="flex flex-wrap items-center gap-2">{e.name} {badge(e)}</span>} mobileSubtitle={(e) => `${e.code} · ${label(choices.lists.designation, e.designation_id)}`} empty={t('none')}
        toolbar={
          <>
            <DownloadButton label={t('export')} make={() => exportEmployeesAction({ query })} />
            {canEdit && <Button asChild variant="quiet"><Link href="/hr/employees/new" className="no-underline"><PlusIcon aria-hidden /> {t('quickAdd')}</Link></Button>}
            {canEdit && <Button asChild><Link href="/hr/inductions?start=1" className="no-underline"><UserPlusIcon aria-hidden /> {t('startInduction')}</Link></Button>}
          </>
        }
      />
    </ListWithPanel>
  );
}
