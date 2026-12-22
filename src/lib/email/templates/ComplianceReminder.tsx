import { EmailLayout, type EmailLocale } from '../layout';

export type ReminderItem = { text: string; late: boolean };
const COPY = {
  en: { subject: (n: number, org: string) => (n === 1 ? `Reminder from ${org}: 1 date needs you` : `Reminder from ${org}: ${n} dates need you`), hello: (n: string) => `Dear ${n},`, late: 'The date has passed', soon: 'Coming up', open: 'Open the filings', footer: (org: string) => `Sent for ${org} by ImpactOS. Your CA should confirm every due date.` },
  hi: { subject: (n: number, org: string) => `${org} की ओर से याद: ${n} तिथियों पर ध्यान दें`, hello: (n: string) => `आदरणीय ${n},`, late: 'तिथि निकल चुकी है', soon: 'आने वाली तिथियाँ', open: 'दाख़िले खोलें', footer: (org: string) => `${org} के लिए ImpactOS ने भेजा। हर अंतिम तिथि की पुष्टि अपने सीए से करें।` },
} as const;
export const reminderSubject = (locale: EmailLocale, n: number, org: string) => COPY[locale].subject(n, org);

export function ComplianceReminder({ locale, org, name, items, url }: { locale: EmailLocale; org: string; name: string; items: ReminderItem[]; url: string }) {
  const c = COPY[locale];
  const list = (title: string, rows: ReminderItem[]) => rows.length > 0 && (
    <>
      <p style={{ margin: '0 0 4px' }}><strong>{title}</strong></p>
      <ul style={{ margin: '0 0 16px', paddingLeft: 20 }}>{rows.map((r) => <li key={r.text}>{r.text}</li>)}</ul>
    </>
  );
  return (
    <EmailLayout locale={locale} preview={c.subject(items.length, org)} footer={c.footer(org)}>
      <p style={{ margin: '0 0 16px' }}>{c.hello(name)}</p>
      {list(c.late, items.filter((i) => i.late))}
      {list(c.soon, items.filter((i) => !i.late))}
      <p style={{ margin: 0 }}><a href={url}>{c.open}</a></p>
    </EmailLayout>
  );
}
