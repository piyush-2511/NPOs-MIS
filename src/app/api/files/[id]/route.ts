import { NextResponse, type NextRequest } from 'next/server';
import { fileUser, myUpload, openableFile } from '@/lib/files/access';
import { looksLike } from '@/lib/files/signature';
import { defaultStorage, storageOf } from '@/lib/storage';
import { supabaseAdmin } from '@/lib/supabase/admin';

type Ctx = { params: Promise<{ id: string }> };
const no = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Opens a file in the browser. Only PDFs and photos that were checked after the upload get this far. */
export async function GET(_req: NextRequest, { params }: Ctx) {
  if (!(await fileUser())) return no('unauthenticated', 401);
  const file = await openableFile((await params).id);
  if (!file) return no('notFound', 404);
  const storage = await storageOf(file.storage_key);
  const url = await storage.signedUrl(file.storage_key, file.name, 300, true);
  if (url) return NextResponse.redirect(url, { status: 302, headers: { 'Cache-Control': 'private, no-store' } });
  const bytes = await storage.get(file.storage_key);
  if (!bytes) return no('notFound', 404);
  return new NextResponse(Buffer.from(bytes), {
    headers: {
      'Content-Type': file.mime,
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}

/** Takes the bytes when the storage has no direct upload (a developer's computer). Only the uploader, and only once. */
export async function PUT(request: NextRequest, { params }: Ctx) {
  if (!(await fileUser())) return no('unauthenticated', 401);
  const file = await myUpload((await params).id);
  const storage = defaultStorage();
  if (!file || file.status !== 'pending' || storage.kind === 'r2') return no('notFound', 404);
  if (Number(request.headers.get('content-length') ?? 0) > file.size_bytes) return no('tooLarge', 413);
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.byteLength !== file.size_bytes) return no('uploadIncomplete', 409);
  await storage.put(file.storage_key, body, file.mime);
  return NextResponse.json({ ok: true });
}

/** Last step: looks at the real file, and only then lets it be attached to a record. */
export async function POST(_req: NextRequest, { params }: Ctx) {
  if (!(await fileUser())) return no('unauthenticated', 401);
  const file = await myUpload((await params).id);
  if (!file) return no('notFound', 404);
  if (file.status === 'ready') return NextResponse.json({ ok: true });
  if (file.status !== 'pending') return no('notFound', 404);
  const storage = defaultStorage();
  const admin = supabaseAdmin();
  const bytes = await storage.get(file.storage_key);
  if (!bytes || bytes.byteLength !== file.size_bytes) return no('uploadIncomplete', 409);
  if (!looksLike(file.mime, bytes)) {
    await storage.delete(file.storage_key);
    await admin.from('files').update({ status: 'trash' }).eq('id', file.id);
    return no('typeNotAllowed', 415);
  }
  const { error } = await admin.from('files').update({ status: 'ready' }).eq('id', file.id).eq('status', 'pending');
  return error ? no('failed', 500) : NextResponse.json({ ok: true });
}
