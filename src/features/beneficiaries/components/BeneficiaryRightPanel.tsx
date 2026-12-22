'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarPlusIcon, CheckCircleIcon, ClipboardListIcon, FolderOpenIcon, MapPinIcon, PencilIcon, UserIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { StatusChip } from '@/components/patterns/StatusChip';
import { useCan } from '@/hooks/useCan';
import { ageOn } from '@/lib/program/dedupe';
import { formatDate } from '@/lib/i18n/format';
import { ScheduleDialog } from '@/features/services/components/ScheduleDialog';
import { AvailDialog } from '@/features/services/components/AvailDialog';
import type { ServiceOptions } from '@/features/services/queries';
import type { BeneficiaryRow } from '../queries';
import { ChangeLocationDialog } from './ChangeLocationDialog';
import { IdCardButton } from './IdCardButton';

/**
 * Right panel for the selected beneficiary (list page) and the profile sidebar: summary plus the actions in a
 * two-column grid — edit, file, profile, ID card, schedule service, avail service, change location, add assessment.
 */
export function BeneficiaryRightPanel({ person, options, today }: { person: BeneficiaryRow; options: ServiceOptions; today: string }) {
  const t = useTranslations('program');
  const lc = useLocale() === 'hi' ? 'hi' : 'en';
  const canUpdate = useCan('program.beneficiary.update');
  const canService = useCan('program.service.manage');
  const tile = 'h-auto min-h-14 flex-col gap-1 whitespace-normal py-2 text-xs';
  const ben = { id: person.id, name: person.fullName, programId: person.programId };
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-muted-foreground">{t('beneficiaries.code')}</dt>
          <dd className="font-mono">{person.code}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('beneficiaries.age')}</dt>
          <dd>{person.dob ? `${ageOn(person.dob, today)}${person.dobEstimated ? ` (${t('beneficiaries.estimated')})` : ''}` : '—'}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-muted-foreground">{t('beneficiaries.village')}</dt>
          <dd>{person.placePath ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('beneficiaries.program')}</dt>
          <dd>{person.programName ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">{t('beneficiaries.registered')}</dt>
          <dd>{formatDate(person.registeredOn, lc)}</dd>
        </div>
        <div className="col-span-2">
          <StatusChip
            status={person.consentStatus}
            label={t(`consentStatuses.${person.consentStatus}`)}
            tone={person.consentStatus === 'missing' || person.consentStatus === 'withdrawn' ? 'warn' : 'ok'}
          />
        </div>
      </dl>
      <div className="grid grid-cols-2 gap-2">
        {canUpdate && (
          <Button asChild variant="outline" className={tile}>
            <Link href={`/program/beneficiaries/${person.id}?edit=1`} className="no-underline">
              <PencilIcon aria-hidden /> {t('panel.edit')}
            </Link>
          </Button>
        )}
        <Button asChild variant="outline" className={tile}>
          <Link href={`/program/beneficiaries/${person.id}/file`} className="no-underline">
            <FolderOpenIcon aria-hidden /> {t('panel.file')}
          </Link>
        </Button>
        <Button asChild variant="outline" className={tile}>
          <Link href={`/program/beneficiaries/${person.id}`} className="no-underline">
            <UserIcon aria-hidden /> {t('panel.profile')}
          </Link>
        </Button>
        <IdCardButton ids={[person.id]} />
        {canService && (
          <>
            <ScheduleDialog
              beneficiaries={[ben]}
              options={options}
              today={today}
              trigger={
                <Button variant="outline" className={tile}>
                  <CalendarPlusIcon aria-hidden /> {t('panel.schedule')}
                </Button>
              }
            />
            <AvailDialog
              beneficiary={ben}
              options={options}
              today={today}
              trigger={
                <Button variant="outline" className={tile}>
                  <CheckCircleIcon aria-hidden /> {t('panel.avail')}
                </Button>
              }
            />
          </>
        )}
        {canUpdate && (
          <ChangeLocationDialog
            beneficiaryId={person.id}
            currentPath={person.placePath}
            today={today}
            trigger={
              <Button variant="outline" className={tile}>
                <MapPinIcon aria-hidden /> {t('panel.location')}
              </Button>
            }
          />
        )}
        <Button variant="outline" className={tile} disabled title={t('panel.assessmentSoon')}>
          <ClipboardListIcon aria-hidden /> {t('panel.assessment')}
        </Button>
      </div>
    </div>
  );
}
