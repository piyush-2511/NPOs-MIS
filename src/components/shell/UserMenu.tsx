'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { BookOpenCheckIcon, BriefcaseIcon, LogOutIcon, ReceiptIndianRupeeIcon, UserIcon } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { signOutAction } from '@/features/auth/actions';

/** `claims` shows the person's own expense claims: everyone may claim when their NGO uses Finance. `work` shows own leave, attendance and payslips. `policies` shows what everyone should read. */
export function UserMenu({ name, detail, claims, work, policies }: { name: string; detail: string; claims?: boolean; work?: boolean; policies?: boolean }) {
  const t = useTranslations('account.menu');
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex min-h-11 items-center gap-2 rounded-md px-1 hover:bg-secondary" aria-label={t('open')}>
        <span className="hidden max-w-40 truncate text-sm lg:block">{name}</span>
        <Avatar>
          <AvatarFallback>{initials}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel className="flex flex-col">
          <span className="text-sm font-semibold text-foreground">{name}</span>
          <span className="font-normal">{detail}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account" className="no-underline">
            <UserIcon aria-hidden /> {t('account')}
          </Link>
        </DropdownMenuItem>
        {work && (
          <DropdownMenuItem asChild>
            <Link href="/me" className="no-underline">
              <BriefcaseIcon aria-hidden /> {t('work')}
            </Link>
          </DropdownMenuItem>
        )}
        {claims && (
          <DropdownMenuItem asChild>
            <Link href="/claims" className="no-underline">
              <ReceiptIndianRupeeIcon aria-hidden /> {t('claims')}
            </Link>
          </DropdownMenuItem>
        )}
        {policies && (
          <DropdownMenuItem asChild>
            <Link href="/policies" className="no-underline">
              <BookOpenCheckIcon aria-hidden /> {t('policies')}
            </Link>
          </DropdownMenuItem>
        )}
        <form action={signOutAction}>
          <DropdownMenuItem asChild>
            <button type="submit" className="w-full">
              <LogOutIcon aria-hidden /> {t('signOut')}
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
