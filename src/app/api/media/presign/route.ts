import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getCurrentUser } from '@/lib/auth/user';
import { getActiveOrg } from '@/lib/org/active-org';
import { getPermissions } from '@/lib/authz/can';
import { hasPermission } from '@/lib/authz/permissions';
import { checkLimit, getPlanInfo } from '@/lib/billing/limits';
import { supabaseServer } from '@/lib/legacy/supabase';
import { defaultStorage, objectKey } from '@/lib/storage';

const schema = z.object({
  clientKey: z.string().uuid(),
  name: z.string().trim().min(1).max(200),
  fullSize: z.number().int().positive().max(2 * 1024 * 1024),
  thumbSize: z.number().int().positive().max(200 * 1024),
});

/** Uploads stop at this share of the plan's storage (warnings at 70 % and 85 % are shown on the upload page). */
const BLOCK_AT = 0.95;

/**
 * Two upload slots for one field photo: the compressed image (≤ 2 MB, usually 300–500 KB) and its 400 px thumbnail.
 * Both go straight from the phone to R2 by presigned PUT; the app only records pending storage_files rows, which the
 * phone confirms after each PUT (POST /api/files/[id]).
 */
export async function POST(request: NextRequest) {
  const [user, active] = await Promise.all([getCurrentUser(), getActiveOrg()]);
  if (!user || !active) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const orgId = active.organization.id;
  if (!hasPermission(await getPermissions(orgId), 'media.upload')) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
  const plan = await getPlanInfo(orgId);
  if (plan && (plan.status === 'read_only' || plan.status === 'cancelled')) return NextResponse.json({ error: 'readOnly' }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  const p = parsed.data;
  const addingGb = (p.fullSize + p.thumbSize) / 1024 ** 3;
  const quota = await checkLimit(orgId, 'storage_gb', addingGb);
  if (quota.limit !== null && quota.used + addingGb > quota.limit * BLOCK_AT) return NextResponse.json({ error: 'storageFull' }, { status: 507 });

  const supabase = await supabaseServer();
  const storage = defaultStorage();
  const base = p.name.replace(/\.[a-z0-9]+$/i, '').slice(0, 80) || 'photo';
  const slots = [
    { name: `${base}.jpg`, size: p.fullSize },
    { name: `${base}-thumb.jpg`, size: p.thumbSize },
  ].map((s) => ({ ...s, id: crypto.randomUUID() }));
  const rows = slots.map((s) => ({
    organization_id: orgId,
    provider: storage.kind,
    object_key: objectKey(orgId, 'photo', s.id, s.name),
    name: s.name,
    mime: 'image/jpeg',
    size_bytes: s.size,
    entity: 'photos',
    entity_id: p.clientKey,
    purpose: 'photo',
    uploaded_by: user.id,
  }));
  const { data: saved, error } = await supabase.from('storage_files').insert(rows).select('id, object_key');
  if (error || saved?.length !== 2) return NextResponse.json({ error: 'failed' }, { status: 500 });
  const ids = rows.map((r) => saved.find((x) => x.object_key === r.object_key)!.id);
  const urls = await Promise.all(rows.map((r) => storage.presignUpload(r.object_key, 'image/jpeg', r.size_bytes)));
  return NextResponse.json({
    fileId: ids[0],
    thumbFileId: ids[1],
    url: urls[0]?.url ?? `/api/files/${ids[0]}`,
    thumbUrl: urls[1]?.url ?? `/api/files/${ids[1]}`,
    headers: urls[0]?.headers ?? { 'Content-Type': 'image/jpeg' },
  });
}
