'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { saveListItemAction } from '../actions';
import type { ListItem } from '../queries';
import { MAX_THEMES } from '../schema';

/** Coloured chips: pick 1–3 problem themes (or one activity type with `single`). Ids (keys) are stored, never labels. */
export function ThemePicker({
  label,
  items,
  value,
  onChange,
  single,
  max = MAX_THEMES,
}: {
  label: string;
  items: ListItem[];
  value: string[];
  onChange: (v: string[]) => void;
  single?: boolean;
  max?: number;
}) {
  const t = useTranslations('media');
  const hi = useLocale() === 'hi';
  const toggle = (k: string) =>
    onChange(single ? [k] : value.includes(k) ? value.filter((x) => x !== k) : value.length >= max ? value : [...value, k]);
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      {!single && <p className="text-xs text-muted-foreground">{t('themes.pick', { max, n: value.length })}</p>}
      <div className="flex flex-wrap gap-2" role={single ? 'radiogroup' : 'group'}>
        {items.map((it) => {
          const on = value.includes(it.key);
          return (
            <button
              key={it.key}
              type="button"
              role={single ? 'radio' : 'checkbox'}
              aria-checked={on}
              onClick={() => toggle(it.key)}
              disabled={!single && !on && value.length >= max}
              className="inline-flex min-h-11 items-center gap-2 rounded-full border-2 px-4 text-sm disabled:opacity-50"
              style={{ borderColor: it.color, background: on ? it.color : undefined, color: on ? '#fff' : undefined }}
            >
              <span className="size-2.5 rounded-full" style={{ background: on ? '#fff' : it.color }} aria-hidden />
              {(hi && it.nameHi) || it.nameEn}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Admin editor for activity types and problem themes: name in both languages, colour, order, in use. */
export function ColouredListEditor({ kind, items }: { kind: 'activity' | 'theme'; items: ListItem[] }) {
  const t = useTranslations('media');
  const hi = useLocale() === 'hi';
  const router = useRouter();
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [pending, start] = useTransition();
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').replace(/^(\d)/, 'x_$1').slice(0, 40);
  const form = (it?: ListItem) => (
    <form
      className="grid gap-3 rounded-xl bg-secondary p-4 sm:grid-cols-[1fr_1fr_120px_100px_auto]"
      action={(fd) =>
        start(async () => {
          const nameEn = String(fd.get('nameEn') ?? '');
          const res = await saveListItemAction({
            kind,
            id: it?.id,
            key: it?.key ?? slug(nameEn),
            nameEn,
            nameHi: fd.get('nameHi'),
            color: fd.get('color'),
            active: fd.get('active') === 'on',
            sortOrder: fd.get('sortOrder'),
          });
          if (!res.ok) return void toast.error(t(`errors.${Object.values(res.fieldErrors ?? {})[0] ?? res.error}`));
          toast.success(t('lists.saved'));
          setEditing(null);
          router.refresh();
        })
      }
    >
      <div className="flex flex-col gap-1">
        <Label htmlFor={`le-en-${it?.id ?? 'new'}`}>{t('lists.nameEn')}</Label>
        <Input id={`le-en-${it?.id ?? 'new'}`} name="nameEn" defaultValue={it?.nameEn} required maxLength={80} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`le-hi-${it?.id ?? 'new'}`}>{t('lists.nameHi')}</Label>
        <Input id={`le-hi-${it?.id ?? 'new'}`} name="nameHi" defaultValue={it?.nameHi ?? ''} lang="hi" maxLength={80} />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`le-c-${it?.id ?? 'new'}`}>{t('lists.colour')}</Label>
        <Input id={`le-c-${it?.id ?? 'new'}`} name="color" type="color" defaultValue={it?.color ?? '#2E6FB0'} className="h-11 p-1" />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`le-o-${it?.id ?? 'new'}`}>{t('lists.order')}</Label>
        <Input id={`le-o-${it?.id ?? 'new'}`} name="sortOrder" inputMode="numeric" defaultValue={it?.sortOrder ?? 100} />
      </div>
      <div className="flex items-end gap-2">
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="active" defaultChecked={it?.active ?? true} className="size-5" />
          {t('lists.inUse')}
        </label>
        <Button type="submit" disabled={pending}>
          {t('lists.save')}
        </Button>
      </div>
    </form>
  );
  return (
    <div className="flex flex-col gap-3">
      {editing === 'new' ? (
        form()
      ) : (
        <Button className="self-end" onClick={() => setEditing('new')}>
          <PlusIcon aria-hidden /> {kind === 'activity' ? t('lists.addType') : t('lists.addTheme')}
        </Button>
      )}
      <ul className="flex flex-col gap-2">
        {items.map((it) => (
          <li key={it.id}>
            {editing === it.id ? (
              form(it)
            ) : (
              <button
                type="button"
                onClick={() => setEditing(it.id)}
                className="flex min-h-12 w-full items-center gap-3 rounded-xl bg-card px-4 text-left shadow-sm hover:ring-2 hover:ring-border"
              >
                <span className="size-4 rounded-full" style={{ background: it.color }} aria-hidden />
                <span className="flex-1 font-medium">{(hi && it.nameHi) || it.nameEn}</span>
                <span className="font-mono text-xs text-muted-foreground">{it.key}</span>
                {!it.active && <span className="text-xs text-muted-foreground">{t('lists.notInUse')}</span>}
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
