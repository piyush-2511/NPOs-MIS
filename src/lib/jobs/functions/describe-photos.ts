import 'server-only';
import { supabaseAdmin } from '@/lib/legacy/supabase';
import { storageFor } from '@/lib/storage';
import { generateJson, AiError } from '@/lib/ai/provider';
import { PHOTO_DESCRIBE_PURPOSE, PHOTO_DESCRIBE_SYSTEM, photoDescribeInput, photoDescribeSchema } from '@/lib/ai/prompts/photo-describe';
import { inngest } from '../client';
import { withJobLog } from './log';

/**
 * Describe and tag new photos for search. Only the 400 px thumbnail is sent, and only for photos with consent "yes"
 * and no children present; originals never leave storage. No face identification is ever asked for.
 */
export const describePhotos = inngest.createFunction(
  { id: 'describe-photos', retries: 2, concurrency: { limit: 2 }, triggers: [{ event: 'media/photos.added' }] },
  async ({ event, step, runId, attempt }) => {
    const { photoIds, orgId } = event.data as { photoIds: string[]; orgId: string };
    let described = 0;
    for (const id of photoIds.slice(0, 50)) {
      described += await step.run(`describe-${id}`, () =>
        withJobLog('describe-photos', orgId, runId, attempt, async () => {
          const db = supabaseAdmin();
          const { data: p } = await db
            .from('photos')
            .select('id, consent, children_present, caption, ai_description, thumb:storage_files!photos_thumb_file_id_fkey(*), report:field_reports(activity_type, theme_keys)')
            .eq('id', id)
            .eq('organization_id', orgId)
            .maybeSingle();
          if (!p || p.ai_description || p.consent !== 'yes' || p.children_present || !p.thumb || p.thumb.status !== 'ready') return 0;
          const store = await storageFor(p.thumb);
          const bytes = await store.get(p.thumb.provider === 'drive' ? p.thumb.drive_file_id! : p.thumb.object_key!);
          if (!bytes || bytes.byteLength > 300_000) return 0;
          try {
            const { data } = await generateJson({
              orgId,
              purpose: PHOTO_DESCRIBE_PURPOSE,
              system: PHOTO_DESCRIBE_SYSTEM,
              input: photoDescribeInput({ activity: p.report?.activity_type ?? '', themes: p.report?.theme_keys ?? [], caption: p.caption }),
              schema: photoDescribeSchema,
              images: [{ mime: 'image/jpeg', base64: Buffer.from(bytes).toString('base64') }],
            });
            const tags = [...new Set([...data.tags, ...(data.close_up ? ['close_up'] : []), ...(data.suitable_for_public ? [] : ['not_for_public'])])];
            await db.from('photos').update({ ai_description: data.description, ai_tags: tags }).eq('id', p.id);
            return 1;
          } catch (e) {
            if (e instanceof AiError && (e.code === 'disabled' || e.code === 'allowance')) return 0;
            throw e;
          }
        }),
      );
    }
    return { described };
  },
);
