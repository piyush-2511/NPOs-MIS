import 'server-only';
import { purgeDue } from '@/features/media-storage/purge';
import { inngest } from '../client';

/** 02:30 IST every night: deletes the files of rejected photos and of photos that were in the trash long enough. */
export const purgePhotos = inngest.createFunction(
  { id: 'purge-photos', retries: 2, triggers: [{ cron: 'TZ=Asia/Kolkata 30 2 * * *' }] },
  async ({ step }) => step.run('purge', () => purgeDue(400)),
);
