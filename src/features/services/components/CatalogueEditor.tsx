'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PencilIcon, PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/patterns/EmptyState';
import { StatusChip } from '@/components/patterns/StatusChip';
import { saveCatalogueAction } from '../actions';
import type { CatalogueRow } from '../queries';
import { SERVICE_CATEGORIES, SERVICE_UNITS } from '../schema';

const selectCls = 'min-h-11 rounded-lg border border-input bg-card px-3';

function ServiceDialog({ s, programs, trigger }: { s?: CatalogueRow; programs: { id: string; name: string }[]; trigger: React.ReactNode }) {
  const t = useTranslations('program');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [programIds, setProgramIds] = useState<string[]>(s?.programIds ?? []);
  const [active, setActive] = useState(s?.active ?? true);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent closeLabel={t('close')} className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{s ? t('catalogue.editTitle') : t('catalogue.newTitle')}</DialogTitle>
          <DialogDescription>{t('catalogue.formIntro')}</DialogDescription>
        </DialogHeader>
        <form
          className="grid gap-4 sm:grid-cols-2"
          action={(fd) =>
            start(async () => {
              setError(undefined);
              const res = await saveCatalogueAction({
                serviceId: s?.id,
                code: fd.get('code'),
                nameEn: fd.get('nameEn'),
                nameHi: fd.get('nameHi'),
                category: fd.get('category'),
                unit: fd.get('unit'),
                description: fd.get('description'),
                programIds,
                active,
              });
              if (!res.ok) return void setError(Object.values(res.fieldErrors ?? {})[0] ?? res.error);
              toast.success(t('catalogue.saved'));
              setOpen(false);
              router.refresh();
            })
          }
        >
          {error && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2">
              {t(`errors.${error}`)}
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ct-code">{t('catalogue.code')}</Label>
            <Input id="ct-code" name="code" defaultValue={s?.code} required className="font-mono uppercase" maxLength={20} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ct-cat">{t('catalogue.category')}</Label>
            <select id="ct-cat" name="category" defaultValue={s?.category ?? 'other'} className={selectCls}>
              {SERVICE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {t(`categories.${c}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ct-en">{t('catalogue.nameEn')}</Label>
            <Input id="ct-en" name="nameEn" defaultValue={s?.nameEn} required maxLength={120} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ct-hi">{t('catalogue.nameHi')}</Label>
            <Input id="ct-hi" name="nameHi" defaultValue={s?.nameHi ?? ''} lang="hi" maxLength={120} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ct-unit">{t('catalogue.unit')}</Label>
            <select id="ct-unit" name="unit" defaultValue={s?.unit ?? 'session'} className={selectCls}>
              {SERVICE_UNITS.map((u) => (
                <option key={u} value={u}>
                  {t(`units.${u}`)}
                </option>
              ))}
            </select>
          </div>
          <label className="flex min-h-11 items-center gap-2 self-end text-sm">
            <Checkbox checked={active} onCheckedChange={(v) => setActive(v === true)} />
            {t('catalogue.active')}
          </label>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="ct-desc">{t('catalogue.description')}</Label>
            <Textarea id="ct-desc" name="description" defaultValue={s?.description ?? ''} maxLength={500} />
          </div>
          <fieldset className="flex flex-col gap-2 sm:col-span-2">
            <legend className="text-sm font-medium">{t('catalogue.programs')}</legend>
            <p className="text-xs text-muted-foreground">{t('catalogue.programsHelp')}</p>
            <div className="flex flex-wrap gap-3">
              {programs.map((p) => (
                <label key={p.id} className="flex min-h-11 items-center gap-2 text-sm">
                  <Checkbox checked={programIds.includes(p.id)} onCheckedChange={(v) => setProgramIds((x) => (v === true ? [...x, p.id] : x.filter((y) => y !== p.id)))} />
                  {p.name}
                </label>
              ))}
            </div>
          </fieldset>
          <DialogFooter className="sm:col-span-2">
            <Button type="submit" disabled={pending}>
              {t('catalogue.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Admin → Services catalogue: what the NGO provides, grouped by category, optionally limited to some programs. */
export function CatalogueEditor({ rows, programs }: { rows: CatalogueRow[]; programs: { id: string; name: string }[] }) {
  const t = useTranslations('program');
  const hi = useLocale() === 'hi';
  const names = new Map(programs.map((p) => [p.id, p.name]));
  return (
    <div className="flex flex-col gap-4">
      <ServiceDialog
        programs={programs}
        trigger={
          <Button className="self-end">
            <PlusIcon aria-hidden /> {t('catalogue.add')}
          </Button>
        }
      />
      {rows.length === 0 ? (
        <EmptyState title={t('catalogue.emptyTitle')} body={t('catalogue.emptyBody')} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 rounded-xl bg-card p-5 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold">{(hi && s.nameHi) || s.nameEn}</h2>
                  <p className="font-mono text-xs text-muted-foreground">{s.code}</p>
                </div>
                <StatusChip status={s.active ? 'active' : 'deactivated'} label={s.active ? t('providers.on') : t('providers.off')} />
              </div>
              <p className="text-sm text-muted-foreground">
                {t(`categories.${s.category}`)} · {t(`units.${s.unit}`)}
              </p>
              <p className="text-sm">{s.programIds.map((id) => names.get(id)).filter(Boolean).join(', ') || t('catalogue.allPrograms')}</p>
              <ServiceDialog
                s={s}
                programs={programs}
                trigger={
                  <Button variant="outline" className="self-start">
                    <PencilIcon aria-hidden /> {t('catalogue.edit')}
                  </Button>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
