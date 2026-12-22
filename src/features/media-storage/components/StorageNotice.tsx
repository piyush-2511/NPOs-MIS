import { getTranslations } from 'next-intl/server';
import { fileSize } from '@/lib/files/size';
import type { StorageState } from '../queries';

/** Nothing while there is room. A warning when it gets tight, and the reason when photos are refused. */
export async function StorageNotice({ state }: { state: StorageState }) {
  if (!state.warn) return null;
  const t = await getTranslations('mkt.storage');
  const values = { used: fileSize(state.used), limit: fileSize(state.limit), percent: state.percent };
  return <p role="status" className={`rounded-md px-3 py-2 text-sm ${state.full ? 'bg-bad-bg text-bad-fg' : 'bg-warn-bg text-warn-fg'}`}>{state.full ? t('full', values) : t('tight', values)}</p>;
}
