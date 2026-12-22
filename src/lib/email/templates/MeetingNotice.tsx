import { EmailLayout, type EmailLocale } from '../layout';

const COPY = {
  en: { subject: (title: string, date: string) => `Notice: ${title}, ${date}`, hello: (n: string) => `Dear ${n},`, body: (org: string) => `${org} invites you to this meeting.`, type: 'Meeting', when: 'Date and time', where: 'Place', agenda: 'Agenda', ask: 'If you cannot come, reply to this email.', footer: (org: string) => `Sent by ${org} with ImpactOS.` },
  hi: { subject: (title: string, date: string) => `सूचना: ${title}, ${date}`, hello: (n: string) => `आदरणीय ${n},`, body: (org: string) => `${org} आपको इस बैठक में आमंत्रित करता है।`, type: 'बैठक', when: 'तिथि और समय', where: 'स्थान', agenda: 'कार्यसूची', ask: 'न आ सकें तो इस ईमेल का जवाब दें।', footer: (org: string) => `${org} ने ImpactOS से भेजा।` },
} as const;

export const noticeSubject = (locale: EmailLocale, title: string, date: string) => COPY[locale].subject(title, date);

export function MeetingNotice({ locale, org, name, type, title, when, venue, agenda, note }: { locale: EmailLocale; org: string; name: string; type: string; title: string; when: string; venue: string; agenda: string[]; note: string | null }) {
  const c = COPY[locale];
  const p = { margin: '0 0 16px' };
  const heading = `${title} (${type})`;
  return (
    <EmailLayout locale={locale} preview={c.subject(title, when)} footer={c.footer(org)}>
      <p style={p}>{c.hello(name)}</p>
      <p style={p}>{c.body(org)}</p>
      <p style={p}>
        <strong>{c.type}:</strong> {heading}<br />
        <strong>{c.when}:</strong> {when}<br />
        <strong>{c.where}:</strong> {/^https?:\/\/\S+$/.test(venue) ? <a href={venue}>{venue}</a> : venue}
      </p>
      <p style={{ margin: '0 0 4px' }}><strong>{c.agenda}</strong></p>
      <ol style={{ margin: '0 0 16px', paddingLeft: 20 }}>{agenda.map((a, i) => <li key={i}>{a}</li>)}</ol>
      {note && <p style={{ ...p, whiteSpace: 'pre-line' }}>{note}</p>}
      <p style={{ margin: 0 }}>{c.ask}</p>
    </EmailLayout>
  );
}
