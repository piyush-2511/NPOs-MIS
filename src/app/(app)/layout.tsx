import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { AppShell } from '@/components/shell/AppShell';
import { OrgSwitcher } from '@/components/shell/OrgSwitcher';
import { UserMenu } from '@/components/shell/UserMenu';
import { getProfile, requireUser } from '@/lib/auth/user';
import { requireEmailCode, roleNeedsCode } from '@/lib/auth/two-step';
import { getActiveOrg, listMyOrgs } from '@/lib/org/active-org';
import { getPermissions, orgModules } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { LanguageSwitch } from '@/components/shell/LanguageSwitch';
import { PermissionsProvider } from '@/hooks/useCan';
import { myEmployee } from '@/features/employees/queries';
import { NotificationBell } from '@/features/notifications/components/NotificationBell';
import { GlobalSearch } from '@/features/search/components/GlobalSearch';
import { FlashUpdatesButton } from '@/features/flash-updates/components/FlashUpdatesButton';
import { myFlashUpdates } from '@/features/flash-updates/queries';
import { recentNotifications } from '@/features/notifications/queries';
import { formatDate } from '@/lib/i18n/format';

/**
 * NGO workspace (app.theimpactos.in). Guard order: signed in → forced password change → member of an organisation →
 * two-step sign-in when the role needs it. Every page below can rely on an active organisation.
 * Help and plan banners come back when they are connected to the new database.
 */
export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const path = (await headers()).get('x-impactos-path') ?? '/';
  const user = await requireUser(path);
  const profile = await getProfile();
  if (profile?.must_change_password) redirect(`/change-password?next=${encodeURIComponent(path)}`);
  const active = await getActiveOrg();
  if (!active) redirect('/setup-org');
  if (roleNeedsCode(active.role)) await requireEmailCode(path);

  const [orgs, permissions, modules, notes, updates, locale] = await Promise.all([
    listMyOrgs(),
    getPermissions(active.organization.id),
    orgModules(active.organization.id),
    recentNotifications(),
    myFlashUpdates(active.organization.id),
    getLocale(),
  ]);
  const staff = modules.includes('hr') ? await myEmployee(active) : null;
  const when = Object.fromEntries(
    notes.items.map((n) => [n.id, formatDate(n.createdAt, locale === 'hi' ? 'hi' : 'en')]),
  );
  const name = profile?.full_name || user.email?.split('@')[0] || '—';
  const isUsername = active.kind === 'username';
  return (
    <PermissionsProvider permissions={permissions}>
      <AppShell
        branch={active.branch}
        sidebarFooter={<LanguageSwitch tone="dark" className="w-fit sm:hidden" />}
        topStart={
          <OrgSwitcher active={active.organization} orgs={orgs.map((m) => m.organization)} canCreate={!isUsername} />
        }
        topSearch={<GlobalSearch />}
        topEnd={
          <>
            {notes.items.length > 0 && <NotificationBell items={notes.items} unread={notes.unread} when={when} />}
            <FlashUpdatesButton updates={updates} canManage={hasPermission(permissions, 'admin.flash_updates')} />
            <UserMenu name={name} detail={isUsername ? active.role.name : (user.email ?? '')} claims={modules.includes('finance')} work={!!staff} policies={modules.includes('governance')} />
          </>
        }
      >
        {children}
      </AppShell>
    </PermissionsProvider>
  );
}
