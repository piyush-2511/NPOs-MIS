import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { PageHead } from '@/components/patterns/PageHead';
import { PlainTable } from '@/components/patterns/PlainTable';
import { Details } from '@/components/patterns/SidePanel';
import { Button } from '@/components/ui/button';
import { Card, CardBar } from '@/components/ui/card';
import { PrintButton } from '@/features/beneficiary-file/components/PrintButton';
import { beneficiaryChoices, beneficiaryFile, getBeneficiary } from '@/features/beneficiary-file/queries';
import { requireUser } from '@/lib/auth/user';
import { can, requirePermission } from '@/lib/authz/can';
import { showFlex, shownSections, type FlexField } from '@/lib/forms/flex-values';

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('work.ben'))('profile') };
}

/** Everything in the file on one page, to read or print. Only filled-in answers are shown. */
export default async function BeneficiaryProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/program/beneficiaries/${id}/profile`);
  const me = await requirePermission('program.beneficiary.view');
  const [ben, { form, statuses, branches }, file, priv, t, tw, tc] = await Promise.all([
    getBeneficiary(me, id), beneficiaryChoices(me, await getLocale()), beneficiaryFile(id), can('program.beneficiary.private'),
    getTranslations('work.ben'), getTranslations('work'), getTranslations('admin'),
  ]);
  if (!ben) notFound();
  const row = ben as unknown as Record<string, unknown>;
  const show = (f: FlexField, v: unknown) => {
    if (f.core === 'branch_id') return branches.find((b) => b.id === v)?.name ?? '';
    if (f.core === 'status_id') return statuses.find((s) => s.id === v)?.label ?? '';
    if (f.type === 'file') return v ? <Link href={`/api/files/${String(v)}`} target="_blank">{tw('form.savedFile')}</Link> : '';
    return showFlex(f, v, tw('yes'), tw('no'));
  };
  const items = (fields: FlexField[], data: Record<string, unknown>) =>
    fields.map((f) => [f.label, show(f, f.core ? row[f.core] : data[f.key])] as [string, React.ReactNode]).filter(([, v]) => v !== '' && v !== null);
  const main = shownSections(form, 'main', ben.type_id);
  const tabs = shownSections(form, 'tabs', ben.type_id).filter((s) => !s.isPrivate || priv);
  return (
    <>
      <PageHead home={tc('home')} trail={[{ label: t('crumb') }, { label: t('title'), href: '/program/beneficiaries' }, { label: ben.name, href: `/program/beneficiaries/${id}` }]} title={t('profile')}>
        <Button asChild variant="quiet"><Link href={`/program/beneficiaries/${id}`} className="no-underline">{t('file')}</Link></Button>
        <PrintButton />
      </PageHead>
      {[...main.map((s) => ({ s, entries: [{ id: 'main', data: ben.data }] })), ...tabs.map((s) => ({ s, entries: file.entries.filter((e) => e.section_id === s.id) }))].map(({ s, entries }) => {
        if (!entries.length) return null;
        if (s.storage === 'list') {
          const cols = s.fields.slice(0, 8);
          return (
            <Card key={s.id} className="break-inside-avoid">
              <CardBar>{s.name}</CardBar>
              <PlainTable caption={s.name} empty="" headers={cols.map((f) => f.label)} rows={entries.map((e) => ({ key: e.id, cells: cols.map((f) => show(f, e.data[f.key])) }))} />
            </Card>
          );
        }
        const shown = items(s.fields, entries[0]!.data);
        if (!shown.length) return null;
        return (
          <Card key={s.id} className="break-inside-avoid">
            <CardBar>{s.name}</CardBar>
            <div className="grid gap-x-8 md:grid-cols-2">
              <Details items={shown.slice(0, Math.ceil(shown.length / 2))} />
              <Details items={shown.slice(Math.ceil(shown.length / 2))} />
            </div>
          </Card>
        );
      })}
    </>
  );
}
