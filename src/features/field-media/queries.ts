import 'server-only';
import { supabaseServer } from '@/lib/legacy/supabase';
import { checkLimit } from '@/lib/billing/limits';
import type { AiReportStatus, Json, PhotoConsent } from '@/lib/legacy/database.types';

export type ListItem = { key: string; nameEn: string; nameHi: string | null; color: string; active: boolean; sortOrder: number; id: string };

export async function listActivityTypes(orgId: string, includeInactive = false): Promise<ListItem[]> {
  const supabase = await supabaseServer();
  let q = supabase.from('activity_types').select('*').eq('organization_id', orgId).order('sort_order').order('name_en');
  if (!includeInactive) q = q.eq('active', true);
  const { data } = await q;
  return (data ?? []).map((t) => ({ id: t.id, key: t.key, nameEn: t.name_en, nameHi: t.name_hi, color: t.color, active: t.active, sortOrder: t.sort_order }));
}

export async function listThemes(orgId: string, includeInactive = false): Promise<ListItem[]> {
  const supabase = await supabaseServer();
  let q = supabase.from('problem_themes').select('*').eq('organization_id', orgId).order('sort_order').order('name_en');
  if (!includeInactive) q = q.eq('active', true);
  const { data } = await q;
  return (data ?? []).map((t) => ({ id: t.id, key: t.key, nameEn: t.name_en, nameHi: t.name_hi, color: t.color, active: t.active, sortOrder: t.sort_order }));
}

/** Storage use against the plan: warn at 70 %, banner at 85 %, uploads stop at 95 %. */
export async function storageQuota(orgId: string): Promise<{ usedGb: number; limitGb: number | null; share: number }> {
  const q = await checkLimit(orgId, 'storage_gb', 0);
  return { usedGb: q.used, limitGb: q.limit, share: q.limit ? q.used / q.limit : 0 };
}

export type GalleryFilters = {
  program?: string;
  district?: string;
  panchayat?: string;
  village?: string;
  types: string[];
  themes: string[];
  from?: string;
  to?: string;
  unused: boolean;
  accepted: boolean;
  consent?: PhotoConsent;
  page: number;
};

export type GalleryPhoto = {
  id: string;
  thumbFileId: string;
  consent: PhotoConsent;
  childrenPresent: boolean;
  caption: string | null;
  reportId: string;
  reportDate: string;
  programId: string;
  activityType: string;
  themeKeys: string[];
  placePath: string;
  headline: string | null;
  aiStatus: AiReportStatus;
  used: boolean;
};

export const GALLERY_PAGE = 60;

/** Places under a tree node (district / panchayat / village) as a list of village-or-place ids for filtering. */
async function placeIdsUnder(nodeId: string): Promise<string[]> {
  const supabase = await supabaseServer();
  const ids = new Set([nodeId]);
  let frontier = [nodeId];
  for (let depth = 0; depth < 4 && frontier.length; depth++) {
    const { data } = await supabase.from('places').select('id').in('parent_id', frontier).limit(5000);
    frontier = (data ?? []).map((p) => p.id).filter((id) => !ids.has(id));
    frontier.forEach((id) => ids.add(id));
  }
  return [...ids];
}

export async function listGallery(orgId: string, f: GalleryFilters): Promise<{ photos: GalleryPhoto[]; total: number }> {
  const supabase = await supabaseServer();
  let q = supabase
    .from('photos')
    .select(
      'id, thumb_file_id, consent, children_present, caption, report_id, created_at, report:field_reports!inner(report_date, program_id, activity_type, theme_keys, place_id, ai_status, ai_report, accepted_report, deleted_at, place:places(path)), photo_links(id)',
      { count: 'exact' },
    )
    .eq('organization_id', orgId)
    .eq('status', 'active')
    .is('report.deleted_at', null);
  if (f.program) q = q.eq('report.program_id', f.program);
  const node = f.village ?? f.panchayat ?? f.district;
  if (node) q = q.in('report.place_id', await placeIdsUnder(node));
  if (f.types.length) q = q.in('report.activity_type', f.types);
  if (f.themes.length) q = q.overlaps('report.theme_keys', f.themes);
  if (f.from) q = q.gte('report.report_date', f.from);
  if (f.to) q = q.lte('report.report_date', f.to);
  if (f.accepted) q = q.eq('report.ai_status', 'accepted');
  if (f.consent) q = q.eq('consent', f.consent);
  const from = (f.page - 1) * GALLERY_PAGE;
  const { data, count, error } = await q.order('created_at', { ascending: false }).range(from, from + GALLERY_PAGE - 1);
  if (error) throw error;
  let photos = (data ?? []).map((p) => {
    const r = p.report!;
    const report = (r.accepted_report ?? r.ai_report) as { headline?: string } | null;
    return {
      id: p.id,
      thumbFileId: p.thumb_file_id,
      consent: p.consent,
      childrenPresent: p.children_present,
      caption: p.caption,
      reportId: p.report_id,
      reportDate: r.report_date,
      programId: r.program_id,
      activityType: r.activity_type,
      themeKeys: r.theme_keys,
      placePath: r.place?.path ?? '',
      headline: report?.headline ?? null,
      aiStatus: r.ai_status,
      used: (p.photo_links ?? []).length > 0,
    };
  });
  // "Not used yet": no links at all (filtered after the join; pages may be shorter than 60).
  if (f.unused) photos = photos.filter((p) => !p.used);
  return { photos, total: count ?? 0 };
}

export type TreeNode = { id: string; name: string; count: number; children: TreeNode[] };

/** Program › District › Panchayat › Village with photo counts (scope applies through RLS). */
export async function galleryTree(orgId: string): Promise<TreeNode[]> {
  const supabase = await supabaseServer();
  const { data: rows } = await supabase.rpc('media_tree', { p_org: orgId });
  const r = (rows ?? []).map((x) => ({ ...x, photos: Number(x.photos) }));
  const programIds = [...new Set(r.map((x) => x.program_id))];
  const placeIds = [...new Set(r.flatMap((x) => [x.district_id, x.panchayat_id, x.village_id]).filter((x): x is string => !!x))];
  const [{ data: programs }, { data: places }] = await Promise.all([
    programIds.length ? supabase.from('programs').select('id, name').in('id', programIds) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
    placeIds.length ? supabase.from('places').select('id, name').in('id', placeIds) : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);
  const name = new Map([...(programs ?? []), ...(places ?? [])].map((x) => [x.id, x.name]));
  const node = (id: string): TreeNode => ({ id, name: name.get(id) ?? '—', count: 0, children: [] });
  const tree = new Map<string, TreeNode>();
  for (const x of r) {
    const p = tree.get(x.program_id) ?? node(x.program_id);
    tree.set(x.program_id, p);
    p.count += x.photos;
    let parent = p;
    for (const id of [x.district_id, x.panchayat_id, x.village_id]) {
      if (!id) continue;
      let child = parent.children.find((c) => c.id === id);
      if (!child) parent.children.push((child = node(id)));
      child.count += x.photos;
      parent = child;
    }
  }
  const sort = (ns: TreeNode[]): TreeNode[] => ns.sort((a, b) => a.name.localeCompare(b.name)).map((n) => ({ ...n, children: sort(n.children) }));
  return sort([...tree.values()]);
}

export type PhotoDetail = {
  id: string;
  fileId: string;
  thumbFileId: string;
  consent: PhotoConsent;
  consentSource: 'staff' | 'beneficiary';
  childrenPresent: boolean;
  beneficiary: { id: string; name: string; code: string } | null;
  caption: string | null;
  takenAt: string | null;
  latitude: number | null;
  longitude: number | null;
  aiDescription: string | null;
  aiTags: string[];
  uploadedBy: string;
  createdAt: string;
  protected: boolean;
  links: { kind: string; refId: string; name: string | null; live: boolean }[];
  report: {
    id: string;
    programId: string;
    programName: string;
    placePath: string;
    activityType: string;
    activityId: string | null;
    reportDate: string;
    themeKeys: string[];
    whatHappened: string;
    problemSeen: string | null;
    whoAffected: string | null;
    result: string | null;
    aiStatus: AiReportStatus;
    aiReport: Json | null;
    acceptedReport: Json | null;
    reviewedBy: string | null;
    reviewedAt: string | null;
    uploadedBy: string;
  };
  siblings: { id: string; thumbFileId: string }[];
};

export async function getPhoto(orgId: string, id: string): Promise<PhotoDetail | null> {
  const supabase = await supabaseServer();
  const { data: p } = await supabase
    .from('photos')
    .select('*, beneficiary:beneficiaries(id, full_name, code), report:field_reports(*, program:programs(name), place:places(path))')
    .eq('organization_id', orgId)
    .eq('id', id)
    .maybeSingle();
  if (!p || !p.report) return null;
  const r = p.report;
  const [{ data: links }, { data: siblings }, { data: prot }] = await Promise.all([
    supabase.from('photo_links').select('kind, ref_id, live').eq('photo_id', id),
    supabase.from('photos').select('id, thumb_file_id').eq('report_id', r.id).eq('status', 'active').order('created_at'),
    supabase.rpc('photo_is_protected', { p_photo: id }),
  ]);
  const activityIds = (links ?? []).filter((l) => l.kind === 'activity').map((l) => l.ref_id);
  const { data: acts } = activityIds.length ? await supabase.from('activities').select('id, name').in('id', activityIds) : { data: [] as { id: string; name: string }[] };
  return {
    id: p.id,
    fileId: p.file_id,
    thumbFileId: p.thumb_file_id,
    consent: p.consent,
    consentSource: p.consent_source,
    childrenPresent: p.children_present,
    beneficiary: p.beneficiary ? { id: p.beneficiary.id, name: p.beneficiary.full_name, code: p.beneficiary.code } : null,
    caption: p.caption,
    takenAt: p.taken_at,
    latitude: p.latitude === null ? null : Number(p.latitude),
    longitude: p.longitude === null ? null : Number(p.longitude),
    aiDescription: p.ai_description,
    aiTags: p.ai_tags,
    uploadedBy: p.uploaded_by,
    createdAt: p.created_at,
    protected: prot === true,
    links: (links ?? []).map((l) => ({ kind: l.kind, refId: l.ref_id, live: l.live, name: (acts ?? []).find((a) => a.id === l.ref_id)?.name ?? null })),
    report: {
      id: r.id,
      programId: r.program_id,
      programName: r.program?.name ?? '—',
      placePath: r.place?.path ?? '',
      activityType: r.activity_type,
      activityId: r.activity_id,
      reportDate: r.report_date,
      themeKeys: r.theme_keys,
      whatHappened: r.what_happened,
      problemSeen: r.problem_seen,
      whoAffected: r.who_affected,
      result: r.result,
      aiStatus: r.ai_status,
      aiReport: r.ai_report,
      acceptedReport: r.accepted_report,
      reviewedBy: r.reviewed_by,
      reviewedAt: r.reviewed_at,
      uploadedBy: r.uploaded_by,
    },
    siblings: (siblings ?? []).map((s) => ({ id: s.id, thumbFileId: s.thumb_file_id })),
  };
}

/** Photos linked to (or reported for) an activity or a program, for their detail tabs. */
export async function photosFor(orgId: string, by: { activityId?: string; programId?: string }, limit = 24) {
  const supabase = await supabaseServer();
  if (by.activityId) {
    const [{ data: linked }, { data: reported }] = await Promise.all([
      supabase.from('photo_links').select('photo:photos(id, thumb_file_id, consent, status)').eq('kind', 'activity').eq('ref_id', by.activityId).limit(limit),
      supabase.from('photos').select('id, thumb_file_id, consent, status, report:field_reports!inner(activity_id)').eq('report.activity_id', by.activityId).limit(limit),
    ]);
    const all = [...(linked ?? []).map((l) => l.photo), ...(reported ?? [])].filter((p): p is NonNullable<typeof p> => !!p && p.status === 'active');
    const seen = new Set<string>();
    return all.filter((p) => !seen.has(p.id) && seen.add(p.id)).map((p) => ({ id: p.id, thumbFileId: p.thumb_file_id, consent: p.consent }));
  }
  const { data } = await supabase
    .from('photos')
    .select('id, thumb_file_id, consent, report:field_reports!inner(program_id)')
    .eq('organization_id', orgId)
    .eq('status', 'active')
    .eq('report.program_id', by.programId!)
    .order('created_at', { ascending: false })
    .limit(limit);
  return (data ?? []).map((p) => ({ id: p.id, thumbFileId: p.thumb_file_id, consent: p.consent }));
}
