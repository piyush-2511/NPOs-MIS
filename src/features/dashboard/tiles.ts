type Tile = { key: string; /** The page the number belongs to. Without it in the menu, the person does not see the number. */ page: string; /** The filter of that page for the period. Money tiles open a report, which takes the two dates as they are. */ range?: string; query?: string; money?: boolean };

/** What the dashboard counts, by module. Each number is the length of the list it opens, or the total of the report it opens. */
export const DASHBOARD: { module: string; tiles: Tile[] }[] = [
  { module: 'program', tiles: [
    { key: 'beneficiaries', page: '/program/beneficiaries', range: 'registered' }, { key: 'scheduled', page: '/program/services/scheduled', range: 'on' }, { key: 'availed', page: '/program/services/availed', range: 'on' },
    { key: 'sessions', page: '/program/services/sessions', range: 'on' }, { key: 'assessments', page: '/program/assessments', range: 'on' }, { key: 'goal_sheets', page: '/program/goal-sheets', range: 'on', query: 'f_mine=0' },
    { key: 'camps', page: '/program/camps', range: 'on' }, { key: 'external', page: '/program/external-programs', range: 'on' }, { key: 'batches', page: '/program/batches', range: 'formed' }, { key: 'programs', page: '/program/programs', range: 'starts' },
  ] },
  { module: 'finance', tiles: [{ key: 'income', page: '/finance/reports', money: true }, { key: 'spending', page: '/finance/reports', money: true }] },
  { module: 'fundraising', tiles: [{ key: 'received', page: '/fundraising/summary', money: true }, { key: 'donations', page: '/fundraising/donations', range: 'on' }, { key: 'donors', page: '/fundraising/donors', range: 'registered' }] },
  { module: 'marketing', tiles: [{ key: 'photos', page: '/marketing/gallery', range: 'on' }] },
  { module: 'hr', tiles: [{ key: 'volunteers', page: '/hr/volunteers', range: 'registered' }] },
  { module: 'governance', tiles: [{ key: 'meetings', page: '/governance/meetings', range: 'meets_on' }, { key: 'resolutions', page: '/governance/resolutions', range: 'decided_on' }] },
];

/** The address behind a number, with the same period. */
export function tileHref(tile: Tile, from: string, to: string): string {
  const dates = !tile.range ? `from=${from}&to=${to}` : `f_${tile.range}_from=${from}&f_${tile.range}_to=${to}`;
  return `${tile.page}?${[tile.query, dates].filter(Boolean).join('&')}`;
}

export const openTiles = (open: Set<string>) => DASHBOARD.map((g) => ({ ...g, tiles: g.tiles.filter((x) => open.has(x.page)) })).filter((g) => g.tiles.length > 0);
