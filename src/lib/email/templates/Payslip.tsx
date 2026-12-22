import { EmailLayout, type EmailLocale } from '../layout';

const COPY = {
  en: {
    subject: (org: string, month: string) => `Your payslip for ${month} from ${org}`, hello: (name: string) => `Dear ${name},`, body: (month: string) => `Your salary for ${month} has been paid. Your payslip is attached to this email.`,
    ask: 'If something looks wrong, reply to this email.', footer: (org: string) => `Sent by ${org} with ImpactOS.`,
  },
  hi: {
    subject: (org: string, month: string) => `${org} से ${month} की आपकी वेतन पर्ची`, hello: (name: string) => `आदरणीय ${name},`, body: (month: string) => `${month} का आपका वेतन दे दिया गया है। आपकी वेतन पर्ची इस ईमेल के साथ लगी है।`,
    ask: 'कुछ गलत लगे तो इस ईमेल का जवाब दें।', footer: (org: string) => `${org} ने ImpactOS से भेजा।`,
  },
} as const;

export const payslipSubject = (locale: EmailLocale, org: string, month: string) => COPY[locale].subject(org, month);

/** The amount is only in the attached file, not in the text that shows on a locked phone. */
export function PayslipEmail({ locale, org, name, month }: { locale: EmailLocale; org: string; name: string; month: string }) {
  const c = COPY[locale];
  return (
    <EmailLayout locale={locale} preview={c.subject(org, month)} footer={c.footer(org)}>
      <p style={{ margin: '0 0 16px' }}>{c.hello(name)}</p>
      <p style={{ margin: '0 0 16px' }}>{c.body(month)}</p>
      <p style={{ margin: 0 }}>{c.ask}</p>
    </EmailLayout>
  );
}
