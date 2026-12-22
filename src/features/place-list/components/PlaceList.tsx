'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronRightIcon, PencilIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { CheckField, FormDialog, FormGrid, TextField, useSave } from '@/components/patterns/Form';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { savePlaceAction } from '../actions';
import type { Place, PlaceLevel } from '../queries';

const LEVELS: PlaceLevel[] = ['state', 'district', 'block', 'panchayat', 'village'];

/** One level of the place list: the places under `chain`'s last place, or the states. */
export function PlaceList({ chain, places, searching, canEdit }: { chain: Place[]; places: Place[]; searching: boolean; canEdit: boolean }) {
  const t = useTranslations('work.places');
  const tc = useTranslations('admin');
  const [editing, setEditing] = useState<Place | 'new' | null>(null);
  const parent = chain.at(-1);
  const childLevel = parent ? LEVELS[LEVELS.indexOf(parent.level) + 1] : 'state';
  const title = searching ? t('found') : childLevel ? t(`levels.${childLevel}`) : parent!.name;
  return (
    <Card>
      <CardBar>
        {title}
        {canEdit && childLevel && !searching && <Button size="sm" variant="quiet" onClick={() => setEditing('new')}><PlusIcon aria-hidden /> {t('add', { level: t(`level.${childLevel}`) })}</Button>}
      </CardBar>
      <nav aria-label={t('where')} className="flex flex-wrap items-center gap-1 text-sm">
        <Link href="/admin/places">{t('levels.state')}</Link>
        {chain.map((p) => (
          <span key={p.id} className="flex items-center gap-1">
            <ChevronRightIcon className="size-3.5 text-muted-foreground" aria-hidden />
            <Link href={`/admin/places?parent=${p.id}`}>{p.name}</Link>
          </span>
        ))}
      </nav>
      {!childLevel && <p className="text-sm text-muted-foreground">{t('lowest')}</p>}
      <PlainTable
        caption={title} empty={searching ? t('noneFound') : t('none')}
        headers={[t('name'), t('nameHi'), t('code'), t('levelHead'), tc('status'), ...(canEdit ? [tc('actions')] : [])]}
        rows={places.map((p) => ({
          key: p.id,
          cells: [
            p.level === 'village' ? p.name : <Link key="n" href={`/admin/places?parent=${p.id}`}>{p.name}</Link>,
            p.name_hi ?? '', p.code ?? '', t(`level.${p.level}`),
            <Badge key="s" tone={p.active ? 'ok' : 'neutral'}>{p.active ? tc('active') : tc('inactive')}</Badge>,
            ...(canEdit ? [<Button key="e" size="sm" variant="ghost" onClick={() => setEditing(p)} aria-label={tc('editNamed', { name: p.name })}><PencilIcon aria-hidden /></Button>] : []),
          ],
        }))}
      />
      {editing && <PlaceDialog place={editing === 'new' ? undefined : editing} parentId={parent?.id ?? null} level={editing === 'new' ? childLevel! : editing.level} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function PlaceDialog({ place, parentId, level, onClose }: { place?: Place; parentId: string | null; level: PlaceLevel; onClose: () => void }) {
  const t = useTranslations('work.places');
  const tc = useTranslations('admin');
  const { pending, error, fields, save } = useSave();
  return (
    <FormDialog
      title={place ? place.name : t('add', { level: t(`level.${level}`) })} onClose={onClose} pending={pending} error={error} submitLabel={tc('save')}
      onSubmit={(v) => save(() => savePlaceAction({ ...v, id: place?.id, parent_id: parentId }), () => {
        toast.success(tc('saved', { name: String(v.name) }));
        onClose();
      })}
    >
      <FormGrid narrow>
        <TextField name="name" label={t('name')} required maxLength={120} defaultValue={place?.name} error={fields.name} />
        <TextField name="name_hi" label={t('nameHi')} maxLength={120} defaultValue={place?.name_hi ?? ''} error={fields.name_hi} />
        <TextField name="code" label={t('code')} maxLength={20} defaultValue={place?.code ?? ''} hint={t('codeHint')} error={fields.code} />
        <CheckField name="active" label={tc('active')} defaultChecked={place?.active ?? true} />
      </FormGrid>
    </FormDialog>
  );
}
