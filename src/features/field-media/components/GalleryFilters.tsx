'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { ListItem } from '../queries';

/** Activity and theme chips, dates, "not used yet", "AI report accepted" and consent. Everything lives in the URL. */
export function GalleryFilters({ types, themes }: { types: ListItem[]; themes: ListItem[] }) {
  const t = useTranslations('media');
  const hi = useLocale() === 'hi';
  const router = useRouter();
  const sp = useSearchParams();
  const list = (k: string) => (sp.get(k) ?? '').split(',').filter(Boolean);
  const set = (k: string, v: string | null) => {
    const p = new URLSearchParams(sp.toString());
    if (v) p.set(k, v);
    else p.delete(k);
    p.delete('page');
    router.push(`/media/gallery?${p.toString()}`);
  };
  const toggle = (k: string, key: string) => {
    const cur = list(k);
    set(k, (cur.includes(key) ? cur.filter((x) => x !== key) : [...cur, key]).join(',') || null);
  };
  const chip = (k: string, it: ListItem) => {
    const on = list(k).includes(it.key);
    return (
      <button
        key={it.key}
        type="button"
        aria-pressed={on}
        onClick={() => toggle(k, it.key)}
        className="inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs"
        style={{ borderColor: it.color, background: on ? it.color : undefined, color: on ? '#fff' : undefined }}
      >
        <span className="size-2 rounded-full" style={{ background: on ? '#fff' : it.color }} aria-hidden />
        {(hi && it.nameHi) || it.nameEn}
      </button>
    );
  };
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-card p-4 shadow-sm" aria-label={t('gallery.filters')}>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('gallery.activity')}>
        {types.map((x) => chip('type', x))}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('gallery.themes')}>
        {themes.map((x) => chip('theme', x))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor="gf-from" className="text-xs">
            {t('gallery.from')}
          </Label>
          <Input id="gf-from" type="date" value={sp.get('from') ?? ''} onChange={(e) => set('from', e.target.value || null)} />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="gf-to" className="text-xs">
            {t('gallery.to')}
          </Label>
          <Input id="gf-to" type="date" value={sp.get('to') ?? ''} onChange={(e) => set('to', e.target.value || null)} />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="gf-consent" className="text-xs">
            {t('gallery.consent')}
          </Label>
          <select id="gf-consent" className="min-h-11 rounded-lg border border-input bg-card px-3 text-sm" value={sp.get('consent') ?? ''} onChange={(e) => set('consent', e.target.value || null)}>
            <option value="">{t('gallery.any')}</option>
            {(['yes', 'no', 'not_asked'] as const).map((c) => (
              <option key={c} value={c}>
                {t(`consent.${c}`)}
              </option>
            ))}
          </select>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5" checked={sp.get('unused') === '1'} onChange={(e) => set('unused', e.target.checked ? '1' : null)} />
          {t('gallery.unused')}
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="size-5" checked={sp.get('accepted') === '1'} onChange={(e) => set('accepted', e.target.checked ? '1' : null)} />
          {t('gallery.accepted')}
        </label>
      </div>
    </section>
  );
}
