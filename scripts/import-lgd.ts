/**
 * Load the Local Government Directory (LGD) into public.places (organization_id null).
 *
 * Download the CSVs from https://lgdirectory.gov.in (Download Directory → "All Districts", "All Sub-Districts/Blocks",
 * "All Gram Panchayats", "All Villages"), then run for one state or all:
 *
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… npx tsx scripts/import-lgd.ts \
 *     --districts districts.csv --blocks blocks.csv --panchayats gps.csv --villages villages.csv [--state 10]
 *
 * Column names differ slightly between LGD downloads; the script accepts the common variants (see COLS). It upserts by
 * (level, lgd_code), so re-running after a new LGD release only adds and renames; it never deletes. States/UTs are
 * seeded by migration 0007. Runs with the service role: never ship this key to the browser.
 */
import { readFileSync } from 'node:fs';
import Papa from 'papaparse';
import { createClient } from '@supabase/supabase-js';

type Level = 'district' | 'block' | 'panchayat' | 'village';
type Row = Record<string, string>;

const COLS: Record<Level, { code: string[]; name: string[]; nameLocal: string[]; parent: string[]; parentLevel: Level | 'state' }> = {
  district: { code: ['District Code', 'district_code', 'District LGD Code'], name: ['District Name (In English)', 'District Name', 'district_name'], nameLocal: ['District Name (In Local)', 'district_name_local'], parent: ['State Code', 'state_code', 'State LGD Code'], parentLevel: 'state' },
  block: { code: ['Block Code', 'block_code', 'Sub-District Code', 'Subdistrict Code'], name: ['Block Name (In English)', 'Block Name', 'Sub-District Name (In English)', 'block_name'], nameLocal: ['Block Name (In Local)', 'Sub-District Name (In Local)'], parent: ['District Code', 'district_code'], parentLevel: 'district' },
  panchayat: { code: ['Local Body Code', 'Gram Panchayat Code', 'gp_code'], name: ['Local Body Name (In English)', 'Gram Panchayat Name', 'gp_name'], nameLocal: ['Local Body Name (In Local)'], parent: ['Block Code', 'block_code', 'Sub-District Code'], parentLevel: 'block' },
  village: { code: ['Village Code', 'village_code'], name: ['Village Name (In English)', 'Village Name', 'village_name'], nameLocal: ['Village Name (In Local)'], parent: ['Local Body Code', 'Gram Panchayat Code', 'Block Code', 'Sub-District Code'], parentLevel: 'panchayat' },
};

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
}
const pick = (r: Row, keys: string[]) => keys.map((k) => r[k]).find((v) => v !== undefined && v !== '')?.trim();
const titleCase = (s: string) => s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());

async function main() {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  const db = createClient(url, key, { auth: { persistSession: false } });
  const onlyState = arg('state') ? Number(arg('state')) : null;
  const ids = new Map<string, string>(); // `${level}:${code}` → uuid

  const { data: states, error } = await db.from('places').select('id, lgd_code').eq('level', 'state').is('organization_id', null);
  if (error) throw error;
  for (const s of states ?? []) ids.set(`state:${s.lgd_code}`, s.id);

  for (const level of ['district', 'block', 'panchayat', 'village'] as Level[]) {
    const file = arg(`${level === 'block' ? 'blocks' : level === 'panchayat' ? 'panchayats' : `${level}s`}`);
    if (!file) continue;
    const parsed = Papa.parse<Row>(readFileSync(file, 'utf8'), { header: true, skipEmptyLines: true });
    const c = COLS[level];
    const rows: { lgd_code: number; level: Level; name: string; name_hi: string | null; parent_id: string }[] = [];
    let skipped = 0;
    for (const r of parsed.data) {
      const code = Number(pick(r, c.code));
      const name = pick(r, c.name);
      const parentCode = pick(r, c.parent);
      // Villages without a panchayat in the file hang under their block.
      const parent =
        ids.get(`${c.parentLevel}:${parentCode}`) ?? (level === 'village' ? ids.get(`block:${pick(r, ['Block Code', 'Sub-District Code'])}`) : undefined);
      if (!code || !name || !parent) {
        skipped++;
        continue;
      }
      if (onlyState && level === 'district' && Number(parentCode) !== onlyState) continue;
      rows.push({ lgd_code: code, level, name: titleCase(name), name_hi: pick(r, c.nameLocal) ?? null, parent_id: parent });
    }
    for (let i = 0; i < rows.length; i += 1000) {
      const { data, error: upErr } = await db
        .from('places')
        .upsert(rows.slice(i, i + 1000), { onConflict: 'level,lgd_code' })
        .select('id, lgd_code');
      if (upErr) throw upErr;
      for (const d of data ?? []) ids.set(`${level}:${d.lgd_code}`, d.id);
    }
    console.log(`${level}: ${rows.length} loaded, ${skipped} skipped (missing code, name or parent)`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
