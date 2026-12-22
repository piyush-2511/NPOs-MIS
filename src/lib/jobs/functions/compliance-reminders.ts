import 'server-only';
import { orgsToRemind, remindOrg } from '@/features/filings/reminders';
import { inngest } from '../client';

/** 07:30 IST every day: reminds people of filings, registrations and policies. Each NGO is its own step, so a problem in one does not stop the others. */
export const complianceReminders = inngest.createFunction(
  { id: 'compliance-reminders', retries: 2, triggers: [{ cron: 'TZ=Asia/Kolkata 30 7 * * *' }] },
  async ({ step }) => {
    const orgs = await step.run('collect', () => orgsToRemind());
    let emails = 0;
    for (const id of orgs) emails += (await step.run(`org-${id}`, () => remindOrg(id))).emails;
    return { orgs: orgs.length, emails };
  },
);
