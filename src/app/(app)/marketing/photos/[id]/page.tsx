import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Details } from '@/components/patterns/SidePanel';
import { Card, CardBar } from '@/components/ui/card';
import { placeChain } from '@/features/place-list/queries';
import { UseBadge } from '@/features/photos/components/PhotoGrid';
import { HomeButton, PeopleCard, PhotoEdit, ReportCard } from '@/features/photos/components/PhotoEdit';
import { getPhoto, photoChoices } from '@/features/photos/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { todayIST } from '@/lib/dates';
import type { Locale } from '@/lib/i18n/config';
import { formatDate, formatNumber } from '@/lib/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('mkt.photo'))('title') };
}

export default async function PhotoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/marketing/photos/${id}`);
  const me = await requirePermission('marketing.photo.view', 'marketing.photo.upload', 'marketing.photo.review', 'program.program.view');
  const org = me.organization.id;
  const locale = (await getLocale()) as Locale;
  const [photo, choices, edit, home, seeBens, t, tr, tg, tc] = await Promise.all([
    getPhoto(org, id), photoChoices(org, locale), can('marketing.photo.edit'), can('marketing.home'), can('program.beneficiary.view'), getTranslations('mkt.photo'), getTranslations('mkt.report'), getTranslations('mkt.gallery'), getTranslations('admin')]);
  if (!photo) notFound();
  const r = photo.report;
  const mine = photo.created_by === user.id && photo.status === 'waiting';
  const canEdit = (edit && ['waiting', 'approved'].includes(photo.status)) || mine;
  const activity = choices.activities.find((a) => a.id === r.activity_type_id)?.label ?? '';
  const place = photo.place.split(',')[0]!;
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: tg('title'), href: '/marketing/gallery' }]} title={[place, formatDate(r.event_on, locale)].join(', ')}>
        {home && <HomeButton photo={photo} suggest={t('homeSuggest', { activity, place })} />}
      </PageHead>
      <div className="grid items-start gap-3.5 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden p-0">
          {photo.full
            // eslint-disable-next-line @next/next/no-img-element -- a private picture with a short address of its own
            ? <img src={photo.full} alt={t('alt', { activity, place })} className="max-h-[75vh] w-full bg-muted object-contain" />
            : <p className="p-6 text-sm text-muted-foreground">{t('gone')}</p>}
        </Card>
        <Card>
          <CardBar>{t('details')}</CardBar>
          <Details items={[
            [t('use'), <UseBadge key="u" photo={photo} />], [t('status'), t(`statuses.${photo.status}`)], [t('why'), photo.reject_reason], [tr('program'), choices.programs.find((p) => p.id === r.program_id)?.name], [tr('place'), photo.place], [tr('activity'), activity], [tr('date'), formatDate(r.event_on, locale)],
            [tr('takenBy'), r.taken_by], [t('sentBy'), photo.sentBy], [t('reviewedBy'), photo.reviewedBy && photo.reviewed_at ? `${photo.reviewedBy}, ${formatDate(photo.reviewed_at, locale)}` : null], [t('size'), photo.size_bytes ? t('kb', { n: formatNumber(Math.round(photo.size_bytes / 1024), locale) }) : null],
            [t('rating'), photo.rating ? t('of5', { n: photo.rating }) : null], [t('home'), photo.home_title], [t('usedIn'), photo.usedIn.length ? <ul key="x">{photo.usedIn.map((u) => <li key={u.href}><Link href={u.href}>{u.title}</Link></li>)}</ul> : t('notUsed')],
          ]} />
        </Card>
      </div>
      {canEdit && <PhotoEdit photo={photo} canTrash={edit} />}
      <PeopleCard photo={photo} canEdit={edit} canFind={seeBens} />
      <ReportCard photo={photo} choices={choices} chain={await placeChain(org, r.place_id)} today={todayIST()} canEdit={canEdit}>
        <Details items={[[tr('what'), r.what_happened], [tr('problem'), r.problem], [tr('who'), r.who_affected], [tr('result'), r.result], [tr('count'), r.beneficiaries_count === null ? null : formatNumber(r.beneficiaries_count, locale)], [tr('themesShort'), choices.themes.filter((x) => photo.themes.includes(x.id)).map((x) => x.label).join(', ')]]} />
      </ReportCard>
    </>
  );
}
