'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FileField, type StoredFile } from '@/components/patterns/FileField';
import { cn } from '@/lib/utils';
import { dobFromAge, isMinor } from '@/lib/program/dedupe';
import { PlacePicker, type PickedPlace } from '@/features/places/components/PlacePicker';
import { checkDuplicatesAction, registerBeneficiaryAction } from '../actions';
import { GUARDIAN_RELATIONS, SEXES } from '../schema';
import { ConsentCapture, emptyConsent, type ConsentValue } from './ConsentCapture';
import { DuplicateWarning, type Duplicate } from './DuplicateWarning';

const REQ = ' *';
const selectCls = 'min-h-12 w-full rounded-lg border border-[#A3B3C2] bg-card px-3 text-base';
const inputCls = 'min-h-12 border-[#A3B3C2] text-base';

/**
 * Quick registration, designed for a phone in the field: about ten fields, a photo, consent, then save. Duplicate
 * checks run as the name, birth date, phone and Aadhaar are filled in.
 */
export function QuickRegister({
  programs,
  branches,
  homeState,
  today,
}: {
  programs: { id: string; name: string }[];
  branches: { id: string; name: string }[];
  homeState: { id: string; name: string; level: string; path: string } | null;
  today: string;
}) {
  const t = useTranslations('program');
  const router = useRouter();
  const [pending, start] = useTransition();
  const [name, setName] = useState('');
  const [sex, setSex] = useState<(typeof SEXES)[number] | ''>('');
  const [useAge, setUseAge] = useState(false);
  const [dob, setDob] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [aadhaar, setAadhaar] = useState('');
  const [place, setPlace] = useState<PickedPlace | null>(null);
  const [programId, setProgramId] = useState(programs.length === 1 ? programs[0]!.id : '');
  const [photo, setPhoto] = useState<StoredFile | null>(null);
  const [consent, setConsent] = useState<ConsentValue>(emptyConsent(false));
  const [dups, setDups] = useState<Duplicate[]>([]);
  const [confirmDup, setConfirmDup] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();

  const effectiveDob = useAge ? (age ? dobFromAge(Number(age), today) : '') : dob;
  const minor = isMinor(effectiveDob || null, today);
  useEffect(() => {
    // A minor's consent is always the guardian's.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (minor && consent.givenBy !== 'guardian') setConsent((c) => ({ ...c, givenBy: 'guardian' }));
  }, [minor, consent.givenBy]);

  useEffect(() => {
    if (name.trim().length < 3) return;
    const id = setTimeout(async () => {
      const res = await checkDuplicatesAction({ fullName: name, dob: useAge ? '' : dob, ageYears: useAge && age ? Number(age) : undefined, phone, aadhaar });
      if (res.ok) setDups(res.data);
    }, 600);
    return () => clearTimeout(id);
  }, [name, dob, age, useAge, phone, aadhaar]);

  const err = (k: string) =>
    errors[k] ? (
      <p className="text-sm text-destructive" role="alert">
        {t(`errors.${errors[k]}`)}
      </p>
    ) : null;
  const blocked = dups.some((d) => d.reason === 'aadhaar');

  return (
    <form
      className="mx-auto flex w-full max-w-xl flex-col gap-5 pb-28"
      action={(fd) =>
        start(async () => {
          setErrors({});
          setFormError(undefined);
          if (!place) return void setErrors({ placeId: 'placeRequired' });
          if (!sex) return void setErrors({ sex: 'required' });
          const res = await registerBeneficiaryAction({
            fullName: name,
            sex,
            dob: useAge ? '' : dob,
            ageYears: useAge && age !== '' ? Number(age) : undefined,
            guardianName: fd.get('guardianName'),
            guardianRelation: fd.get('guardianRelation'),
            phone,
            placeId: place.id,
            address: fd.get('address'),
            programId,
            branchId: fd.get('branchId'),
            aadhaar,
            photoFileId: photo?.id ?? '',
            consent: {
              items: consent.items,
              givenBy: consent.givenBy,
              guardianName: consent.guardianName || (fd.get('guardianName') as string) || '',
              guardianRelation: consent.guardianRelation || (fd.get('guardianRelation') as string) || '',
              method: consent.method,
              language: consent.language,
              fileId: consent.file?.id ?? '',
            },
            confirmDuplicate: confirmDup,
          });
          if (!res.ok) {
            setErrors(res.fieldErrors ?? {});
            return void setFormError(res.error);
          }
          toast.success(t('register.saved', { code: res.data.code }));
          router.push(`/program/beneficiaries/${res.data.id}`);
        })
      }
    >
      {formError && formError !== 'invalid' && (
        <p role="alert" className="rounded-lg bg-bad-bg px-3 py-2 text-sm text-bad-fg">
          {t(`errors.${formError}`)}
        </p>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rg-name">{t('beneficiaries.name')}{REQ}</Label>
        <Input id="rg-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={120} autoComplete="off" />
        {err('fullName')}
      </div>
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-sm font-medium">{t('beneficiaries.sex')}{REQ}</legend>
        <div role="radiogroup" className="grid grid-cols-3 gap-2">
          {SEXES.map((s) => (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={sex === s}
              onClick={() => setSex(s)}
              className={cn('min-h-12 rounded-lg border text-base', sex === s ? 'border-primary bg-primary text-primary-foreground' : 'border-[#A3B3C2] bg-card')}
            >
              {t(`sexes.${s}`)}
            </button>
          ))}
        </div>
        {err('sex')}
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor={useAge ? 'rg-age' : 'rg-dob'}>{useAge ? t('register.ageYears') : t('beneficiaries.dob')}{REQ}</Label>
          <Button type="button" variant="link" className="h-auto px-0" onClick={() => setUseAge((v) => !v)}>
            {useAge ? t('register.knowDob') : t('register.onlyAge')}
          </Button>
        </div>
        {useAge ? (
          <Input id="rg-age" className={inputCls} inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, '').slice(0, 3))} required />
        ) : (
          <Input id="rg-dob" className={inputCls} type="date" max={today} value={dob} onChange={(e) => setDob(e.target.value)} required />
        )}
        {err('dob')}
      </div>
      {minor && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rg-guardian">{t('beneficiaries.guardian')}{REQ}</Label>
            <Input id="rg-guardian" name="guardianName" className={inputCls} required maxLength={120} />
            {err('guardianName')}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="rg-rel">{t('beneficiaries.guardianRelation')}</Label>
            <select id="rg-rel" name="guardianRelation" className={selectCls}>
              <option value="">—</option>
              {GUARDIAN_RELATIONS.map((r) => (
                <option key={r} value={r}>
                  {t(`relations.${r}`)}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rg-phone">{t('beneficiaries.phone')}</Label>
        <Input id="rg-phone" className={inputCls} type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={14} />
        {err('phone')}
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rg-program">{t('beneficiaries.program')}{REQ}</Label>
        <select id="rg-program" className={selectCls} value={programId} onChange={(e) => setProgramId(e.target.value)} required>
          <option value="">—</option>
          {programs.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      {branches.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="rg-branch">{t('beneficiaries.branch')}</Label>
          <select id="rg-branch" name="branchId" className={selectCls}>
            <option value="">—</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <PlacePicker id="rg-place" label={t('beneficiaries.village')} value={place} onChange={setPlace} initialChain={homeState ? [homeState] : []} required />
      {err('placeId')}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rg-address">{t('beneficiaries.address')}</Label>
        <Input id="rg-address" name="address" className={inputCls} maxLength={300} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rg-photo">{t('beneficiaries.photo')}</Label>
        <FileField id="rg-photo" purpose="photo" entity="beneficiaries" value={photo} onChange={setPhoto} accept="image/*" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rg-aadhaar">{t('beneficiaries.aadhaar')}</Label>
        <Input id="rg-aadhaar" className={cn(inputCls, 'font-mono')} inputMode="numeric" value={aadhaar} onChange={(e) => setAadhaar(e.target.value.replace(/[^\d ]/g, '').slice(0, 14))} autoComplete="off" />
        <p className="text-xs text-muted-foreground">{t('register.aadhaarNote')}</p>
        {err('aadhaar')}
      </div>
      <DuplicateWarning items={dups} confirmed={confirmDup} onConfirm={setConfirmDup} />
      <ConsentCapture value={consent} onChange={setConsent} minor={minor} />
      {err('consent')}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] md:static md:border-0 md:bg-transparent md:p-0">
        <Button type="submit" className="min-h-14 w-full text-base" disabled={pending || blocked || !consent.items.data || (dups.length > 0 && !confirmDup && !blocked)}>
          {pending ? t('register.saving') : t('register.save')}
        </Button>
      </div>
    </form>
  );
}
