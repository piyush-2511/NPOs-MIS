import { EmailLayout, type EmailLocale } from '../layout';

const COPY = {
  en: {
    subject: (org: string, number: string) => `Donation receipt ${number} from ${org}`, hello: (name: string) => `Dear ${name},`,
    body: (org: string, amount: string, date: string) => `Thank you for your gift of ${amount} to ${org}, received on ${date}. Your receipt is attached to this email.`,
    goods: (org: string, date: string) => `Thank you for the goods you gave to ${org} on ${date}. Your receipt is attached to this email.`,
    keep: 'Please keep it for your records.', footer: (org: string) => `Sent by ${org} with ImpactOS. Reply to this email to reach ${org}.`,
  },
  hi: {
    subject: (org: string, number: string) => `${org} की दान रसीद ${number}`, hello: (name: string) => `आदरणीय ${name},`,
    body: (org: string, amount: string, date: string) => `${org} को ${date} को ${amount} का दान देने के लिए धन्यवाद। आपकी रसीद इस ईमेल के साथ लगी है।`,
    goods: (org: string, date: string) => `${date} को ${org} को दी गई वस्तुओं के लिए धन्यवाद। आपकी रसीद इस ईमेल के साथ लगी है।`,
    keep: 'कृपया इसे अपने रिकॉर्ड के लिए सँभालकर रखें।', footer: (org: string) => `${org} ने ImpactOS से भेजा। ${org} से संपर्क के लिए इस ईमेल का जवाब दें।`,
  },
} as const;

export const receiptSubject = (locale: EmailLocale, org: string, number: string) => COPY[locale].subject(org, number);

export function ReceiptEmail({ locale, org, name, amount, date, number, goods }: { locale: EmailLocale; org: string; name: string; amount: string; date: string; number: string; goods: boolean }) {
  const c = COPY[locale];
  return (
    <EmailLayout locale={locale} preview={c.subject(org, number)} footer={c.footer(org)}>
      <p style={{ margin: '0 0 16px' }}>{c.hello(name)}</p>
      <p style={{ margin: '0 0 16px' }}>{goods ? c.goods(org, date) : c.body(org, amount, date)}</p>
      <p style={{ margin: 0 }}>{c.keep}</p>
    </EmailLayout>
  );
}
