import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import Link from 'next/link';
import { KpiCards } from '@/components/patterns/KpiCards';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { postTone } from '@/features/content-calendar/components/tone';
import { addDays, daysBetween, daysUntil } from '@/features/content-calendar/month';
import { postChoices, postsBetween, specialDays } from '@/features/content-calendar/queries';
import { marketingNumbers } from '@/features/marketing-dashboard/queries';
import { StorageNotice } from '@/features/media-storage/components/StorageNotice';
import { storageState } from '@/features/media-storage/queries';
import { PhotoGrid } from '@/features/photos/components/PhotoGrid';
import { newestPhotos, photoChoices } from '@/features/photos/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';
import { localName } from '@/lib/i18n/label';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.dash'))('title') };
}

export default async function MarketingDashboardPage() {
  await requireUser('/marketing');
  const me = await requirePermission('marketing.content.view');
  const org = me.organization.id;
  const locale = (await getLocale()) as Locale;
  const today = todayIST();
  const [seePhotos, review, upload, edit] = await Promise.all([can('marketing.photo.view'), can('marketing.photo.review'), can('marketing.photo.upload'), can('marketing.content.edit')]);
  const [n, posts, days, choices, photos, pc, space, t, tc] = await Promise.all([
    marketingNumbers(org), postsBetween(org, today, addDays(today, 14)), specialDays(org), postChoices(org, locale), seePhotos ? newestPhotos(org, 6) : [], photoChoices(org, locale), storageState(org), getTranslations('mkt.dash'), getTranslations('admin')]);
  const num = (v: number) => formatNumber(v, locale);
  const label = (k: keyof typeof choices.lists, v: string) => choices.lists[k].find((x) => x.id === v)?.label ?? '';
  const month = today.slice(0, 7);
  const next = daysBetween(days, today, addDays(today, 90)).slice(0, 6);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }]} title={t('title')}>
        {upload && <Button asChild><Link href="/marketing/upload" className="no-underline">{t('upload')}</Link></Button>}
        {edit && <Button asChild variant="quiet"><Link href="/marketing/calendar/new" className="no-underline">{t('plan')}</Link></Button>}
      </PageHead>
      <StorageNotice state={space} />
      <KpiCards items={[
        ...(review ? [{ label: t('waiting'), value: num(n('waiting')), href: '/marketing/review' }] : []),
        ...(seePhotos ? [{ label: t('approved'), value: num(n('approved')), href: '/marketing/gallery' }, { label: t('month'), value: num(n('month')), href: `/marketing/gallery?f_on_from=${month}-01` }, { label: t('notUsable'), value: num(n('notUsable')), href: '/marketing/gallery?f_use=not' }] : []),
        { label: t('posts'), value: num(n('posts')), href: '/marketing/calendar' }, { label: t('stories'), value: num(n('stories')), href: '/marketing/stories' },
      ]} />
      <div className="grid items-start gap-3.5 lg:grid-cols-2">
        <Card>
          <CardBar>{t('next14')}</CardBar>
          {posts.length ? (
            <ul className="flex flex-col divide-y divide-border">
              {posts.map((p) => <li key={p.id} className="py-2.5 text-sm first:pt-0 last:pb-0"><span className="flex flex-wrap items-center gap-2"><Link href={`/marketing/calendar/${p.id}`} className="font-medium">{p.title}</Link> <Badge tone={postTone(choices.lists.post_status.find((s) => s.id === p.status_id)?.behaviour)}>{label('post_status', p.status_id)}</Badge></span><span className="text-muted-foreground">{[formatDate(p.publish_on!, locale), label('platform', p.platform_id), label('production_stage', p.stage_id)].join(', ')}</span></li>)}
            </ul>
          ) : <p className="text-sm text-muted-foreground">{t('nothing')}</p>}
        </Card>
        <Card>
          <CardBar>{t('days')}</CardBar>
          {next.length ? (
            <ul className="flex flex-col divide-y divide-border">
              {next.map((d) => <li key={d.id} className="flex items-center justify-between gap-3 py-2.5 text-sm first:pt-0 last:pb-0"><span><b>{localName(locale, d.name, d.name_hi)}</b><span className="block text-muted-foreground">{[formatDate(d.date, locale), t('inDays', { n: daysUntil(today, d.date) })].join(', ')}</span></span>{edit && <Link href={`/marketing/calendar/new?date=${d.date}&day=${d.id}`}>{t('planOne')}</Link>}</li>)}
            </ul>
          ) : <p className="text-sm text-muted-foreground">{t('noDays')}</p>}
        </Card>
      </div>
      {seePhotos && <Card><CardBar>{t('newest')}</CardBar><PhotoGrid photos={photos} activities={pc.activities} empty={t('noPhotos')} /></Card>}
    </>
  );
}
