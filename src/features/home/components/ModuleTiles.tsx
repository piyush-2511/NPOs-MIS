import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { MODULE_ICONS } from '@/config/module-icons';
import { Badge } from '@/components/ui/badge';

const box = 'flex min-h-20 items-center gap-3 rounded-lg bg-card p-4 text-left text-foreground no-underline shadow-sm';

/** The modules of this person. `href` is empty while a module is still being built. */
export function ModuleTiles({ modules }: { modules: { key: string; href?: string }[] }) {
  const t = useTranslations();
  return (
    <ul className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {modules.map(({ key, href }) => {
        const Icon = MODULE_ICONS[key] ?? MODULE_ICONS.home!;
        const inside = (
          <>
            <span className="grid size-[42px] shrink-0 place-items-center rounded-lg bg-bar text-white"><Icon className="size-5" aria-hidden /></span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-2 font-semibold">{t(`admin.staff.module.${key}`)} {!href && <Badge>{t('common.shell.soon')}</Badge>}</span>
              <span className="block text-sm text-muted-foreground">{t(`common.home.about.${key}`)}</span>
            </span>
          </>
        );
        return (
          <li key={key}>
            {href ? <Link href={href} className={`${box} h-full hover:outline-2 hover:outline-green`}>{inside}</Link> : <div className={`${box} h-full opacity-80`}>{inside}</div>}
          </li>
        );
      })}
    </ul>
  );
}
