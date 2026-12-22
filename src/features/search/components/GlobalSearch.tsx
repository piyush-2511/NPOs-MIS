'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { SearchIcon } from 'lucide-react';
import { Command, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { searchEverywhere, type SearchHit } from '../actions';

/** Search in the top bar, or press "/" anywhere. It finds only what the person may open. */
export function GlobalSearch() {
  const t = useTranslations('home.search');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[]>([]);
  /** The words the results belong to, so "nothing found" is not shown while the person still types. */
  const [asked, setAsked] = useState('');
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const seq = useRef(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === '/' && !open && !['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) && !el.isContentEditable) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    const term = q.trim();
    const id = setTimeout(() => {
      const mine = ++seq.current;
      if (term.length < 2) return setHits([]);
      start(async () => {
        const r = await searchEverywhere({ q: term }).catch(() => null);
        if (mine !== seq.current) return;
        setHits(r?.ok ? r.data : []);
        setFailed(!r?.ok);
        setAsked(term);
      });
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  // Results of earlier words stay in sight, but cannot be opened by mistake.
  const current = asked === q.trim();
  const groups = [...new Set(hits.map((h) => h.kind))];
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t('title')}
        className="flex size-10 items-center justify-center gap-2 rounded-lg text-left text-sm sm:w-full sm:max-w-xl sm:justify-start sm:bg-secondary sm:px-3 sm:text-muted-foreground"
      >
        <SearchIcon className="size-4 shrink-0" aria-hidden />
        <span className="hidden flex-1 truncate sm:inline">{t('placeholder')}</span>
        <kbd className="hidden rounded border border-border px-1.5 font-mono text-xs sm:inline">/</kbd>
      </button>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) {
            setQ('');
            setHits([]);
            setAsked('');
          }
        }}
      >
        <DialogContent className="top-[15%] translate-y-0 gap-0 p-0" closeLabel={t('close')}>
          <DialogTitle className="sr-only">{t('title')}</DialogTitle>
          <Command shouldFilter={false} label={t('title')}>
            <CommandInput value={q} onValueChange={setQ} placeholder={t('placeholder')} autoFocus />
            <CommandList className="max-h-[60dvh]">
              {q.trim().length >= 2 && !hits.length && <p role="status" className="px-3 py-6 text-center text-sm text-muted-foreground">{pending || !current ? t('looking') : failed ? t('failed') : t('none')}</p>}
              {q.trim().length < 2 && (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">{t('hint')}</p>
              )}
              {groups.map((g) => (
                <CommandGroup key={g} heading={t(`kinds.${g}`)}>
                  {hits
                    .filter((h) => h.kind === g)
                    .map((h) => (
                      <CommandItem
                        key={`${h.kind}-${h.id}`}
                        disabled={!current}
                        value={`${h.kind}-${h.id}`}
                        onSelect={() => {
                          setOpen(false);
                          setQ('');
                          setHits([]);
                          router.push(h.href);
                        }}
                      >
                        <span className="flex min-w-0 flex-col py-1.5">
                          <span className="break-words">{h.title}</span>
                          {h.detail && <span className="text-xs text-muted-foreground">{h.detail}</span>}
                        </span>
                      </CommandItem>
                    ))}
                </CommandGroup>
              ))}
            </CommandList>
          </Command>
        </DialogContent>
      </Dialog>
    </>
  );
}
