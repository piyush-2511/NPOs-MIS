/** The kinds of record that search finds, in the order they are shown, with the page a person needs and the address of one record. */
type Kind = { kind: string; page: string; href: (target: string) => string };
const words = (page: string) => (target: string) => `${page}?q=${encodeURIComponent(target)}`;
const opens = (page: string) => (target: string) => `${page}/${target}`;

const KINDS: Kind[] = [
  { kind: 'beneficiary', page: '/program/beneficiaries', href: opens('/program/beneficiaries') },
  { kind: 'program', page: '/program/programs', href: opens('/program/programs') },
  { kind: 'program', page: '/finance/budgets', href: opens('/finance/budgets') },
  { kind: 'batch', page: '/program/batches', href: opens('/program/batches') },
  { kind: 'camp', page: '/program/camps', href: opens('/program/camps') },
  { kind: 'external', page: '/program/external-programs', href: opens('/program/external-programs') },
  { kind: 'recruiter', page: '/program/placement/recruiters', href: words('/program/placement/recruiters') },
  { kind: 'opportunity', page: '/program/placement/opportunities', href: opens('/program/placement/opportunities') },
  { kind: 'donor', page: '/fundraising/donors', href: opens('/fundraising/donors') },
  { kind: 'receipt', page: '/fundraising/donations', href: opens('/fundraising') },
  { kind: 'entry', page: '/finance/entries', href: opens('/finance/entries') },
  { kind: 'claim', page: '/claims', href: opens('/claims') },
  { kind: 'employee', page: '/hr/employees', href: opens('/hr/employees') },
  { kind: 'volunteer', page: '/hr/volunteers', href: opens('/hr/volunteers') },
  { kind: 'post', page: '/marketing/calendar', href: opens('/marketing/calendar') },
  { kind: 'story', page: '/marketing/stories', href: opens('/marketing/stories') },
  { kind: 'meeting', page: '/governance/meetings', href: opens('/governance/meetings') },
  { kind: 'resolution', page: '/governance/resolutions', href: words('/governance/resolutions') },
  { kind: 'board', page: '/governance/board', href: words('/governance/board') },
  { kind: 'member', page: '/governance/members', href: words('/governance/members') },
  { kind: 'policy', page: '/governance/policies', href: words('/governance/policies') },
  { kind: 'policy', page: '/policies', href: () => '/policies' },
];

/** The kinds this person can open. Claims and policies are for everyone when the NGO has the module. */
export function openKinds(open: Set<string>, ngoModules: readonly string[]): Kind[] {
  const pages = new Set([...open, ...(ngoModules.includes('finance') ? ['/claims'] : []), ...(ngoModules.includes('governance') ? ['/policies'] : [])]);
  return KINDS.filter((k, i) => pages.has(k.page) && !KINDS.slice(0, i).some((b) => b.kind === k.kind && pages.has(b.page)));
}
