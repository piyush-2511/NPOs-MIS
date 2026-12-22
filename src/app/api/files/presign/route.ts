import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { can } from '@/lib/authz/can';
import { fileUser } from '@/lib/files/access';
import { getActiveOrg } from '@/lib/org/active-org';
import { defaultStorage, objectKey, UPLOAD_RULES } from '@/lib/storage';
import { supabaseAdmin } from '@/lib/supabase/admin';

const schema = z.object({
  name: z.string().trim().min(1).max(255),
  mime: z.string().max(120),
  size: z.number().int().positive(),
  // Other kinds of files are opened with the pages that need them.
  purpose: z.enum(['bill', 'document', 'photo', 'gallery']),
});
/** Enough for a person who enters a month of bills, and far too few to fill the storage. */
const PER_HOUR = 200;
/** Each gallery photo is two files: the photo and its small copy. */
const PHOTOS_PER_HOUR = 800;

/**
 * Step 1 of an upload: checks type and size, notes the file as "pending", and says where to send the bytes: straight to
 * Cloudflare R2, or through this app on a developer's computer.
 */
export async function POST(request: NextRequest) {
  const [user, me] = await Promise.all([fileUser(), getActiveOrg()]);
  if (!user || !me) return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'invalid' }, { status: 400 });
  const p = parsed.data;
  const rule = UPLOAD_RULES[p.purpose]!;
  if (!rule.mime.test(p.mime)) return NextResponse.json({ error: 'typeNotAllowed' }, { status: 415 });
  if (p.size > rule.maxBytes) return NextResponse.json({ error: 'tooLarge' }, { status: 413 });

  if (p.purpose === 'gallery' && !(await can('marketing.photo.upload'))) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  const admin = supabaseAdmin();
  // New photos stop a little before the limit, so there is always room for bills and papers.
  const space = await admin.rpc('storage_state', { p_org: me.organization.id }).single();
  if (space.error) return NextResponse.json({ error: 'failed' }, { status: 500 });
  if (Number(space.data.percent) >= (p.purpose === 'gallery' ? space.data.stop_percent : 100)) return NextResponse.json({ error: 'storageFull' }, { status: 507 });
  const hour = new Date(Date.now() - 3_600_000).toISOString();
  const recent = await admin.from('files').select('id', { count: 'exact', head: true }).eq('uploaded_by', user.id).gte('created_at', hour);
  if (recent.error) return NextResponse.json({ error: 'failed' }, { status: 500 });
  if ((recent.count ?? 0) >= (p.purpose === 'gallery' ? PHOTOS_PER_HOUR : PER_HOUR)) return NextResponse.json({ error: 'tooMany' }, { status: 429 });

  const id = crypto.randomUUID();
  const storage_key = objectKey(me.organization.id, p.purpose, id, p.name);
  const { error } = await admin.from('files').insert({ id, organization_id: me.organization.id, storage_key, name: p.name, mime: p.mime, size_bytes: p.size, uploaded_by: user.id });
  if (error) return NextResponse.json({ error: 'failed' }, { status: 500 });
  const slot = await defaultStorage().presignUpload(storage_key, p.mime, p.size);
  return NextResponse.json({ fileId: id, url: slot?.url ?? `/api/files/${id}`, headers: slot?.headers ?? { 'Content-Type': p.mime } });
}
