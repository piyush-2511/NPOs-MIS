'use server';

import { getLocale, getTranslations } from 'next-intl/server';
import { z } from 'zod';
import { menuFor, openPages } from '@/config/modules';
import { action, must } from '@/lib/actions/action';
import { orgModules } from '@/lib/authz/can';
import type { Locale } from '@/lib/i18n/config';
import { formatDate } from '@/lib/i18n/format';
import { openKinds } from './kinds';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
export type SearchHit = { kind: string; id: string; title: string; detail: string | null; href: string };

/** Search across all modules: pages of the menu, and records this person may open. The database rules apply too. */
export const searchEverywhere = action({ schema: z.object({ q: z.string().trim().min(2).max(80) }) }, async ({ q }, ctx): Promise<SearchHit[]> => {
  const kinds = openKinds(openPages(ctx.permissions), await orgModules(ctx.orgId));
  const [found, t, locale] = await Promise.all([ctx.supabase.rpc('search_everywhere', { p_org: ctx.orgId, p_text: q, p_kinds: kinds.map((k) => k.kind) }), getTranslations('common'), getLocale() as Promise<Locale>]);
  const rows = must(found);
  const text = q.toLowerCase();
  const pages = menuFor(ctx.permissions).flatMap((m): { href: string; title: string; detail: string | null }[] =>
    m.pages ? m.pages.flatMap((p) => [p, ...(p.children ?? [])]).map((p) => ({ href: p.href, title: t(p.labelKey), detail: t(m.labelKey) })) : [{ href: m.href!, title: t(m.labelKey), detail: null }],
  );
  return [
    ...pages.filter((p) => p.title.toLowerCase().includes(text)).slice(0, 5).map((p) => ({ kind: 'page', id: p.href, ...p })),
    ...kinds.flatMap((k) => rows.filter((r) => r.kind === k.kind).map((r) => ({ kind: k.kind, id: r.id, title: r.title, detail: r.detail && DAY.test(r.detail) ? formatDate(r.detail, locale) : r.detail, href: k.href(r.target) }))),
  ];
});
