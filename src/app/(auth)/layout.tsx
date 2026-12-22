import { getTranslations } from 'next-intl/server';
import { LanguageSwitch } from '@/components/shell/LanguageSwitch';

/** Sign-in screens, as in the app mock: a dark-blue side with what ImpactOS is for, and the form beside it. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const t = await getTranslations('auth.side');
  return (
    <div className="grid min-h-dvh bg-card lg:grid-cols-2">
      <aside className="hidden flex-col justify-center gap-8 bg-linear-to-br from-[#062746] to-[#17395b] p-14 text-white lg:flex">
        <p className="text-4xl font-bold leading-tight">
          {t('title')}<span className="block text-green">{t('title2')}</span>
        </p>
        <ul className="grid max-w-xl grid-cols-3 gap-5 text-sm">
          {(['one', 'two', 'three'] as const).map((k) => <li key={k} className="border-t-2 border-white/30 pt-3">{t(k)}</li>)}
        </ul>
      </aside>
      <div className="flex flex-col px-4 py-5 sm:px-8">
        <LanguageSwitch className="self-end" />
        <main id="main" className="m-auto flex w-full max-w-md flex-col gap-5 py-6">
          <div className="flex flex-col items-center gap-1">
            <span aria-hidden className="grid size-16 place-items-center rounded-xl border border-border bg-white text-[26px] font-bold leading-none text-[#062746]"><span>i<span className="text-green">O</span></span></span>
            <span className="font-bold">ImpactOS</span>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
