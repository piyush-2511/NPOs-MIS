'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { DataTable, type Column } from '@/components/patterns/DataTable/DataTable';
import { useQuickSave } from '@/components/patterns/Form';
import { Details, ListWithPanel, SidePanel } from '@/components/patterns/SidePanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { setBranchStatusAction } from '../actions';
import type { BranchRow } from '../queries';

type Props = {
  rows: BranchRow[]; total: number; page: number; pageSize: number; sort: { key: string; dir: 'asc' | 'desc' } | null;
  names: { id: string; name: string }[];
};

export function BranchesList({ rows, total, page, pageSize, sort, names }: Props) {
  const t = useTranslations('admin');
  const [chosen, setChosen] = useState<string>();
  const { pending, run } = useQuickSave();
  const open = rows.find((b) => b.id === chosen) ?? rows[0];
  const badge = (b: BranchRow) => <Badge tone={b.active ? 'ok' : 'neutral'}>{b.active ? t('active') : t('inactive')}</Badge>;

  const columns: Column<BranchRow>[] = [
    { key: 'name', label: t('branches.name'), cell: (b) => <span className="font-medium">{b.name}</span>, sortable: true, locked: true },
    { key: 'code', label: t('branches.code'), cell: (b) => b.code, sortable: true },
    { key: 'contact_person', label: t('address.contact_person'), cell: (b) => b.contact_person ?? '' },
    { key: 'city', label: t('address.city'), cell: (b) => b.city ?? '', sortable: true },
    { key: 'status', label: t('status'), cell: badge, locked: true },
  ];
  return (
    <ListWithPanel
      panel={open && (
        <SidePanel
          label={t('branches.chosen')} title={open.name}
          actions={
            <>
              <Button asChild><Link href={`/admin/branches/${open.id}`} className="no-underline"><PencilIcon aria-hidden /> {t('edit')}</Link></Button>
              <Button
                variant={open.active ? 'destructive' : 'quiet'} disabled={pending}
                onClick={() => run(() => setBranchStatusAction({ id: open.id, active: !open.active }), () => toast.success(t('saved', { name: open.name })))}
              >
                {open.active ? t('switchOff') : t('switchOn')}
              </Button>
            </>
          }
        >
          <Details
            items={[
              [t('status'), badge(open)],
              [t('branches.code'), open.code],
              [t('branches.reportsTo'), names.find((n) => n.id === open.reports_to)?.name],
              [t('branches.address'), [open.address_1, open.address_2, open.address_3, open.city, open.district, open.state, open.pin_code].filter(Boolean).join(', ')],
              [t('address.contact_person'), open.contact_person],
              [t('address.phone'), open.phone],
              [t('address.fax'), open.fax],
              [t('address.email'), open.email],
            ]}
          />
          {open.active && <p className="text-xs text-muted-foreground">{t('branches.offHint')}</p>}
        </SidePanel>
      )}
    >
      <DataTable
        columns={columns} rows={rows} rowKey={(b) => b.id} total={total} page={page} pageSize={pageSize} sort={sort}
        onRowClick={(b) => setChosen(b.id)} rowLabel={(b) => t('showNamed', { name: b.name })} activeKey={open?.id}
        mobileTitle={(b) => <span className="flex items-center gap-2">{b.name} {badge(b)}</span>}
        toolbar={<Button asChild><Link href="/admin/branches/new" className="no-underline"><PlusIcon aria-hidden /> {t('branches.add')}</Link></Button>}
      />
    </ListWithPanel>
  );
}
