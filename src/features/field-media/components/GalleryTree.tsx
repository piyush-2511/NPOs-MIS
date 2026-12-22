'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronRightIcon, FolderIcon, FolderOpenIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TreeNode } from '../queries';

const LEVELS = ['program', 'district', 'panchayat', 'village'] as const;

/** Folder tree Program › District › Panchayat › Village with photo counts. Choosing a folder filters the grid. */
export function GalleryTree({ tree }: { tree: TreeNode[] }) {
  const t = useTranslations('media');
  const router = useRouter();
  const sp = useSearchParams();
  const selected = LEVELS.map((l) => sp.get(l));
  const [open, setOpen] = useState<Set<string>>(new Set(selected.filter((x): x is string => !!x)));
  const go = (path: string[]) => {
    const p = new URLSearchParams(sp.toString());
    LEVELS.forEach((l, i) => (path[i] ? p.set(l, path[i]!) : p.delete(l)));
    p.delete('page');
    router.push(`/media/gallery?${p.toString()}`);
  };
  const render = (nodes: TreeNode[], depth: number, path: string[]) => (
    <ul role={depth === 0 ? 'tree' : 'group'} aria-label={depth === 0 ? t('gallery.folders') : undefined} className="flex flex-col">
      {nodes.map((n) => {
        const here = [...path, n.id];
        const isOpen = open.has(n.id);
        const active = selected[depth] === n.id && !selected[depth + 1];
        return (
          <li key={n.id} role="treeitem" aria-expanded={n.children.length ? isOpen : undefined} aria-selected={active}>
            <div className="flex items-center" style={{ paddingLeft: depth * 14 }}>
              {n.children.length > 0 ? (
                <button
                  type="button"
                  aria-label={isOpen ? t('gallery.collapse', { name: n.name }) : t('gallery.expand', { name: n.name })}
                  className="grid size-8 place-items-center"
                  onClick={() =>
                    setOpen((s) => {
                      const x = new Set(s);
                      if (x.has(n.id)) x.delete(n.id);
                      else x.add(n.id);
                      return x;
                    })
                  }
                >
                  <ChevronRightIcon className={cn('size-4 transition-transform', isOpen && 'rotate-90')} aria-hidden />
                </button>
              ) : (
                <span className="size-8" />
              )}
              <button
                type="button"
                onClick={() => go(here)}
                className={cn('flex min-h-10 flex-1 items-center gap-2 rounded-lg px-2 text-left text-sm', active ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary')}
              >
                {isOpen ? <FolderOpenIcon className="size-4" aria-hidden /> : <FolderIcon className="size-4" aria-hidden />}
                <span className="flex-1 truncate">{n.name}</span>
                <span className="font-mono text-xs opacity-80">{n.count}</span>
              </button>
            </div>
            {isOpen && n.children.length > 0 && render(n.children, depth + 1, here)}
          </li>
        );
      })}
    </ul>
  );
  return (
    <nav className="flex flex-col gap-2 rounded-xl bg-card p-3 shadow-sm" aria-label={t('gallery.folders')}>
      <button type="button" onClick={() => go([])} className={cn('min-h-10 rounded-lg px-2 text-left text-sm font-semibold', !selected[0] ? 'bg-primary text-primary-foreground' : 'hover:bg-secondary')}>
        {t('gallery.allPhotos')}
      </button>
      {tree.length ? render(tree, 0, []) : <p className="px-2 text-sm text-muted-foreground">{t('gallery.noFolders')}</p>}
    </nav>
  );
}
