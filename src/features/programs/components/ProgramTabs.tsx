'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { ImageIcon, UserPlusIcon, UserMinusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { EmptyState } from '@/components/patterns/EmptyState';
import { StatusChip } from '@/components/patterns/StatusChip';
import { formatDate } from '@/lib/i18n/format';
import { programPhotosAction } from '@/features/field-media/actions';
import { addTeamMemberAction, endTeamMemberAction } from '../actions';
import type { TeamRow } from '../queries';
import { TEAM_ROLES } from '../schema';

type Data = {
  people: { id: string; code: string; full_name: string; sex: string; consent_status: string; enrolledOn: string }[];
  services: { id: string; status: string; date: string; person: { id: string; name: string; code: string } | null; service: { en: string; hi: string | null } | null }[];
  activities: { id: string; name: string; date: string; status: string; type: string }[];
};

/** Program detail tabs: beneficiaries, services, activities, media, documents, team. */
export function ProgramTabs({
  programId,
  data,
  team,
  members,
  canManage,
  today,
}: {
  programId: string;
  data: Data;
  team: TeamRow[];
  members: { id: string; name: string }[];
  canManage: boolean;
  today: string;
}) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const router = useRouter();
  const [pending, start] = useTransition();
  const [memberId, setMemberId] = useState('');
  const [role, setRole] = useState<(typeof TEAM_ROLES)[number]>('staff');
  const [scope, setScope] = useState(true);
  const list = 'flex flex-col divide-y divide-border rounded-xl bg-card shadow-sm';
  const row = 'flex flex-wrap items-center gap-3 px-4 py-3 text-sm';
  return (
    <Tabs defaultValue="beneficiaries" className="flex flex-col gap-4">
      <TabsList className="flex-wrap">
        {(['beneficiaries', 'services', 'activities', 'media', 'team'] as const).map((k) => (
          <TabsTrigger key={k} value={k}>
            {t(`programs.tabs.${k}`)}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="beneficiaries">
        {data.people.length === 0 ? (
          <EmptyState title={t('programs.tabsEmpty.beneficiaries')} />
        ) : (
          <ul className={list}>
            {data.people.map((p) => (
              <li key={p.id} className={row}>
                <Link href={`/program/beneficiaries/${p.id}`} className="flex-1 font-medium">
                  {p.full_name}
                </Link>
                <span className="font-mono text-xs text-muted-foreground">{p.code}</span>
                <span className="text-muted-foreground">{t(`sexes.${p.sex}`)}</span>
                <StatusChip status={p.consent_status} label={t(`consentStatuses.${p.consent_status}`)} tone={p.consent_status === 'missing' || p.consent_status === 'withdrawn' ? 'warn' : 'ok'} />
              </li>
            ))}
          </ul>
        )}
      </TabsContent>
      <TabsContent value="services">
        {data.services.length === 0 ? (
          <EmptyState title={t('programs.tabsEmpty.services')} />
        ) : (
          <ul className={list}>
            {data.services.map((s) => (
              <li key={s.id} className={row}>
                <span className="flex-1">{s.service ? (lc === 'hi' && s.service.hi) || s.service.en : '—'}</span>
                {s.person && <Link href={`/program/beneficiaries/${s.person.id}`}>{s.person.name}</Link>}
                <span className="text-muted-foreground">{formatDate(s.date, lc)}</span>
                <StatusChip status={s.status} label={t(`serviceStatuses.${s.status}`)} />
              </li>
            ))}
          </ul>
        )}
      </TabsContent>
      <TabsContent value="activities">
        {data.activities.length === 0 ? (
          <EmptyState title={t('programs.tabsEmpty.activities')} />
        ) : (
          <ul className={list}>
            {data.activities.map((a) => (
              <li key={a.id} className={row}>
                <Link href={`/program/activities/${a.id}`} className="flex-1 font-medium">
                  {a.name}
                </Link>
                <span className="text-muted-foreground">{formatDate(a.date, lc)}</span>
                <StatusChip status={a.status} label={t(`activityStatuses.${a.status}`)} />
              </li>
            ))}
          </ul>
        )}
      </TabsContent>
      <TabsContent value="media">
        <ProgramPhotos programId={programId} />
      </TabsContent>
      <TabsContent value="team" className="flex flex-col gap-4">
        {team.length === 0 ? (
          <EmptyState title={t('programs.tabsEmpty.team')} />
        ) : (
          <ul className={list}>
            {team.map((m) => (
              <li key={m.id} className={row}>
                <span className="flex-1 font-medium">{m.name}</span>
                <span>{t(`teamRoles.${m.role}`)}</span>
                <span className="text-muted-foreground">{t('programs.since', { date: formatDate(m.fromDate, lc) })}</span>
                {canManage && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('programs.removeFromTeam', { name: m.name })}
                    disabled={pending}
                    onClick={() =>
                      start(async () => {
                        const res = await endTeamMemberAction({ teamId: m.id });
                        if (!res.ok) return void toast.error(t(`errors.${res.error}`));
                        router.refresh();
                      })
                    }
                  >
                    <UserMinusIcon aria-hidden />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {canManage && (
          <form
            className="grid gap-3 rounded-xl bg-card p-4 shadow-sm sm:grid-cols-[1fr_180px_auto]"
            action={() =>
              start(async () => {
                const res = await addTeamMemberAction({ programId, memberId, role, fromDate: today, alsoScope: scope });
                if (!res.ok) return void toast.error(t(`errors.${res.error}`));
                toast.success(t('programs.teamAdded'));
                setMemberId('');
                router.refresh();
              })
            }
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor="tm-member">{t('programs.addPerson')}</Label>
              <select id="tm-member" value={memberId} onChange={(e) => setMemberId(e.target.value)} className="min-h-11 rounded-lg border border-input bg-card px-3" required>
                <option value="">—</option>
                {members
                  .filter((m) => !team.some((x) => x.memberId === m.id))
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="tm-role">{t('programs.role')}</Label>
              <select id="tm-role" value={role} onChange={(e) => setRole(e.target.value as (typeof TEAM_ROLES)[number])} className="min-h-11 rounded-lg border border-input bg-card px-3">
                {TEAM_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`teamRoles.${r}`)}
                  </option>
                ))}
              </select>
            </div>
            <Button type="submit" className="self-end" disabled={pending || !memberId}>
              <UserPlusIcon aria-hidden /> {t('programs.add')}
            </Button>
            <label className="flex items-center gap-2 text-sm sm:col-span-3">
              <Checkbox checked={scope} onCheckedChange={(v) => setScope(v === true)} />
              {t('programs.alsoScope')}
            </label>
            <Input type="hidden" value={today} readOnly />
          </form>
        )}
      </TabsContent>
    </Tabs>
  );
}

/** Field photos reported for this program (loaded when the tab opens; RLS limits them to what the user may see). */
function ProgramPhotos({ programId }: { programId: string }) {
  const t = useTranslations('program');
  const [photos, setPhotos] = useState<{ id: string; thumbFileId: string; consent: string }[] | null>(null);
  useEffect(() => {
    let live = true;
    void programPhotosAction({ id: programId }).then((res) => live && setPhotos(res.ok ? res.data : []));
    return () => {
      live = false;
    };
  }, [programId]);
  if (photos === null) return <p className="text-sm text-muted-foreground">{t('programs.loading')}</p>;
  if (!photos.length) return <EmptyState icon={ImageIcon} title={t('programs.tabsEmpty.media')} body={t('programs.tabsEmpty.mediaBody')} />;
  return (
    <div className="flex flex-col gap-3">
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {photos.map((p) => (
          <li key={p.id}>
            <Link href={`/media/photos/${p.id}`} className="block">
              {/* eslint-disable-next-line @next/next/no-img-element -- signed storage URL via /api/files */}
              <img src={`/api/files/${p.thumbFileId}`} alt={t('programs.fieldPhoto')} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
            </Link>
          </li>
        ))}
      </ul>
      <Link href={`/media/gallery?program=${programId}`} className="self-start text-sm">
        {t('programs.allPhotos')}
      </Link>
    </div>
  );
}
