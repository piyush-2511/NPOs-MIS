/**
 * THE registry for navigation and routes (hard rule 2): a page is marked `built: true` in the same
 * phase that creates its route. The Sidebar shows only built pages, so the nav never links to a missing page.
 * Replaced in every phase (see references/phase-delivery.md).
 */
import { hasPermission } from '@/lib/authz/permissions';

export type Release = 'mvp' | 'v1' | 'v2';
export type PageDef = {
  id: string;
  /** Path under the module, '' for the module root. */
  href: string;
  labelKey: string;
  permission?: string;
  release: Release;
  built: boolean;
  inMenu?: boolean;
  /** Highlighted only on this exact path, because the other pages of the module are below it. */
  exact?: boolean;
  children?: PageDef[];
};
export type ModuleDef = {
  id: string;
  labelKey: string;
  planFeature: string;
  /** A module with `href` and no pages is a single page (Home, Finance). */
  href?: string;
  built?: boolean;
  pages?: PageDef[];
};

const page = (
  id: string,
  href: string,
  release: Release,
  built = false,
  children?: PageDef[],
  permission?: string,
): PageDef => ({
  id,
  href,
  labelKey: `nav.${id}`,
  release,
  built,
  children,
  permission,
});

export const MODULES: ModuleDef[] = [
  { id: 'home', labelKey: 'nav.home.title', planFeature: 'module.home', href: '/', built: true },
  { id: 'dashboard', labelKey: 'nav.dashboard.title', planFeature: 'module.home', href: '/dashboard', built: true },
  {
    id: 'program',
    labelKey: 'nav.program.title',
    planFeature: 'module.program',
    pages: [
      page('program.overview', '/program/overview', 'mvp', true, undefined, 'program.report.view'),
      page('program.programs', '/program/programs', 'mvp', true, undefined, 'program.program.view'),
      page('program.beneficiaries', '/program/beneficiaries', 'mvp', true, undefined, 'program.beneficiary.view'),
      page(
        'program.services',
        '/program/services',
        'mvp',
        true,
        [
          page('program.servicesScheduled', '/program/services/scheduled', 'mvp', true, undefined, 'program.service.view'),
          page('program.servicesAvailed', '/program/services/availed', 'mvp', true, undefined, 'program.service.view'),
          page('program.servicesSessions', '/program/services/sessions', 'mvp', true, undefined, 'program.service.view'),
          page('program.servicesProviders', '/program/services/providers', 'mvp', true, undefined, 'program.service.view'),
        ],
        'program.service.view',
      ),
      page('program.activities', '/program/activities', 'mvp', false, undefined, 'program.view'),
      page('program.batches', '/program/batches', 'mvp', true, undefined, 'program.batch.view'),
      page('program.assessments', '/program/assessments', 'mvp', true, [page('program.assessmentTools', '/program/assessments/tools', 'mvp', true, undefined, 'program.assessment.tools')], 'program.assessment.view'),
      page('program.camps', '/program/camps', 'mvp', true, undefined, 'program.camp.view'),
      page('program.externalPrograms', '/program/external-programs', 'mvp', true, undefined, 'program.external.view'),
      page('program.goalSheets', '/program/goal-sheets', 'mvp', true, undefined, 'program.beneficiary.view'),
      page(
        'program.placement',
        '/program/placement',
        'mvp',
        true,
        [
          page('program.recruiters', '/program/placement/recruiters', 'mvp', true, undefined, 'program.placement.view'),
          page('program.opportunities', '/program/placement/opportunities', 'mvp', true, undefined, 'program.placement.view'),
        ],
        'program.placement.view',
      ),
      page('program.followUps', '/program/follow-ups', 'mvp', false, undefined, 'program.beneficiary.view'),
      page('program.indicators', '/program/indicators', 'mvp', false, undefined, 'program.view'),
      page('program.milestones', '/program/milestones', 'mvp', false, undefined, 'program.view'),
      page('program.reports', '/program/reports', 'mvp', true, undefined, 'program.report.view'),
    ],
  },
  {
    id: 'finance',
    labelKey: 'nav.finance.title',
    planFeature: 'module.finance',
    pages: [
      { ...page('finance.dashboard', '/finance', 'mvp', true, undefined, 'finance.view'), exact: true },
      page('finance.entries', '/finance/entries', 'mvp', true, undefined, 'finance.view'),
      page('finance.review', '/finance/review', 'mvp', true, undefined, 'finance.review'),
      page('finance.claims', '/finance/claims', 'mvp', true, undefined, 'finance.view'),
      page('finance.budgets', '/finance/budgets', 'mvp', true, undefined, 'finance.view'),
      page('finance.reports', '/finance/reports', 'mvp', true, undefined, 'finance.view'),
      page('finance.tally', '/finance/tally', 'mvp', true, undefined, 'finance.tally'),
      page('finance.categories', '/finance/categories', 'mvp', true, undefined, 'finance.setup'),
      page('finance.sources', '/finance/sources', 'mvp', true, undefined, 'finance.setup'),
      page('finance.settings', '/finance/settings', 'mvp', true, undefined, 'finance.setup'),
    ],
  },
  {
    id: 'fundraising',
    labelKey: 'nav.fundraising.title',
    planFeature: 'module.fundraising',
    pages: [
      page('fundraising.donors', '/fundraising/donors', 'mvp', true, undefined, 'fundraising.donor.view'),
      page('fundraising.donations', '/fundraising/donations', 'mvp', true, undefined, 'fundraising.donation.view'),
      page('fundraising.inKind', '/fundraising/in-kind', 'mvp', true, undefined, 'fundraising.donation.view'),
      page('fundraising.summary', '/fundraising/summary', 'mvp', true, undefined, 'fundraising.report.view'),
      page('fundraising.links', '/fundraising/links', 'mvp', true, undefined, 'fundraising.donor.view'),
      page('fundraising.engagements', '/fundraising/engagements', 'mvp', true, undefined, 'fundraising.donor.view'),
      page('fundraising.reports', '/fundraising/reports', 'mvp', true, undefined, 'fundraising.report.view'),
      page('fundraising.settings', '/fundraising/settings', 'mvp', true, undefined, 'fundraising.setup'),
    ],
  },
  {
    id: 'marketing',
    labelKey: 'nav.marketing.title',
    planFeature: 'module.marketing',
    pages: [
      { ...page('marketing.dashboard', '/marketing', 'mvp', true, undefined, 'marketing.content.view'), exact: true },
      page('marketing.upload', '/marketing/upload', 'mvp', true, undefined, 'marketing.photo.upload'),
      page('marketing.review', '/marketing/review', 'mvp', true, undefined, 'marketing.photo.review'),
      page('marketing.gallery', '/marketing/gallery', 'mvp', true, undefined, 'marketing.photo.view'),
      page('marketing.calendar', '/marketing/calendar', 'mvp', true, undefined, 'marketing.content.view'),
      page('marketing.stories', '/marketing/stories', 'mvp', true, undefined, 'marketing.content.view'),
      page('marketing.storage', '/marketing/storage', 'mvp', true, undefined, 'marketing.storage'),
    ],
  },
  {
    id: 'hr',
    labelKey: 'nav.hr.title',
    planFeature: 'module.hr',
    pages: [
      { ...page('hr.dashboard', '/hr', 'mvp', true, undefined, 'hr.employee.view'), exact: true },
      page('hr.employees', '/hr/employees', 'mvp', true, undefined, 'hr.employee.view'),
      page('hr.inductions', '/hr/inductions', 'mvp', true, undefined, 'hr.employee.view'),
      page('hr.attendance', '/hr/attendance', 'mvp', true, undefined, 'hr.attendance'),
      page('hr.leave', '/hr/leave', 'mvp', true, undefined, 'hr.leave.view'),
      page('hr.payroll', '/hr/payroll', 'mvp', true, undefined, 'hr.payroll'),
      page('hr.holidays', '/hr/holidays', 'mvp', true, undefined, 'hr.employee.view'),
      page('hr.leaveTypes', '/hr/leave-types', 'mvp', true, undefined, 'hr.leave.view'),
      page('hr.volunteers', '/hr/volunteers', 'mvp', true, undefined, 'hr.volunteer.view'),
      page('hr.volunteerActivities', '/hr/volunteer-activities', 'mvp', true, undefined, 'hr.volunteer.view'),
      page('hr.volunteerAssessments', '/hr/volunteer-assessments', 'mvp', true, undefined, 'hr.volunteer.view'),
      page('hr.settings', '/hr/settings', 'mvp', true, undefined, 'hr.setup'),
    ],
  },
  {
    id: 'governance',
    labelKey: 'nav.governance.title',
    planFeature: 'module.governance',
    pages: [
      { ...page('governance.overview', '/governance', 'mvp', true, undefined, 'governance.view'), exact: true },
      page('governance.board', '/governance/board', 'mvp', true, undefined, 'governance.view'),
      page('governance.meetings', '/governance/meetings', 'mvp', true, undefined, 'governance.view'),
      page('governance.resolutions', '/governance/resolutions', 'mvp', true, undefined, 'governance.view'),
      page('governance.policies', '/governance/policies', 'mvp', true, undefined, 'governance.view'),
      page('governance.members', '/governance/members', 'mvp', true, undefined, 'governance.view'),
      page('governance.registrations', '/governance/registrations', 'mvp', true, undefined, 'governance.view'),
      page('governance.filings', '/governance/filings', 'mvp', true, undefined, 'governance.view'),
      page('governance.readiness', '/governance/readiness', 'mvp', true, undefined, 'governance.view'),
      page('governance.settings', '/governance/settings', 'mvp', true, undefined, 'governance.setup'),
    ],
  },
  {
    id: 'admin',
    labelKey: 'nav.admin.title',
    planFeature: 'module.admin',
    pages: [
      page('admin.organisation', '/admin/organisation', 'mvp', true, undefined, 'admin.organization'),
      page('admin.branches', '/admin/branches', 'mvp', true, undefined, 'admin.branches'),
      page(
        'admin.parameters', '/admin/parameters', 'mvp', true,
        [
          page('admin.parametersBeneficiary', '/admin/parameters/beneficiary', 'mvp', true, undefined, 'admin.parameters'),
          page('admin.parametersDonor', '/admin/parameters/donor', 'mvp', true, undefined, 'admin.parameters'),
          page('admin.parametersEmployee', '/admin/parameters/employee', 'mvp', true, undefined, 'admin.parameters'),
          page('admin.parametersVolunteer', '/admin/parameters/volunteer', 'mvp', true, undefined, 'admin.parameters'),
          page('admin.parametersLists', '/admin/parameters/lists', 'mvp', true, undefined, 'admin.parameters'),
          page('admin.parametersNumbering', '/admin/parameters/numbering', 'mvp', true, undefined, 'admin.parameters'),
        ],
        'admin.parameters',
      ),
      page('admin.departments', '/admin/departments', 'mvp', true, undefined, 'admin.branches'),
      page('admin.roles', '/admin/roles', 'mvp', true, undefined, 'admin.users'),
      page('admin.users', '/admin/users', 'mvp', true, undefined, 'admin.users'),
      // Opened from the updates icon in the top bar, so it is not in the menu.
      { ...page('admin.flashUpdates', '/admin/flash-updates', 'mvp', true, undefined, 'admin.flash_updates'), inMenu: false },
      page('admin.positions', '/admin/positions', 'mvp', false, undefined, 'admin.positions.view'),
      page('admin.servicesCatalogue', '/admin/services-catalogue', 'mvp', true, undefined, 'program.catalogue.manage'),
      page('admin.places', '/admin/places', 'mvp', true, undefined, 'admin.places'),
      page('admin.activityTypes', '/admin/activity-types', 'mvp', false, undefined, 'media.manage'),
      page('admin.problemThemes', '/admin/problem-themes', 'mvp', false, undefined, 'media.manage'),
      page('admin.activityLogs', '/admin/activity-logs', 'mvp', false, undefined, 'admin.audit.view'),
      page('admin.billing', '/admin/billing', 'mvp', false, undefined, 'admin.billing.manage'),
      page('admin.supportAccess', '/admin/support-access', 'mvp', false, undefined, 'admin.support.manage'),
    ],
  },
];

/** The menu of one person: finished pages they have the permission for, in menu order. */
export function menuFor(permissions: readonly string[]): ModuleDef[] {
  const shown = (p: PageDef) => p.built && p.inMenu !== false && (!p.permission || hasPermission(permissions, p.permission));
  const menu = MODULES.flatMap((m) => {
    if (!m.pages) return m.built ? [m] : [];
    const pages = m.pages.filter(shown).map((p) => ({ ...p, children: p.children?.filter(shown) }));
    return pages.length ? [{ ...m, pages }] : [];
  });
  // The dashboard counts work, so it is only for people with a module besides Admin.
  return menu.some((m) => m.pages && m.id !== 'admin') ? menu : menu.filter((m) => m.id !== 'dashboard');
}

/** Every page in the menu of one person. A number or a search result is shown only if its page is here. */
export function openPages(permissions: readonly string[]): Set<string> {
  return new Set(menuFor(permissions).flatMap((m) => (m.pages ? m.pages.flatMap((p) => [p.href, ...(p.children ?? []).map((c) => c.href)]) : [m.href!])));
}

const under = (path: string, href: string) => path === href || path.startsWith(`${href}/`);

/**
 * Pages written for the old database stay in the code as a source of parts, but cannot be opened: a path inside a
 * module opens only once its page is marked `built`. Used by src/proxy.ts.
 */
export function isClosedPage(path: string): boolean {
  const modules = MODULES.filter((m) => m.pages && under(path, `/${m.id}`));
  return modules.length > 0 && !modules.some((m) => m.pages!.some((p) => p.built && under(path, p.href)));
}
