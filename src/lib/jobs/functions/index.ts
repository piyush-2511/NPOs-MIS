import { analyseReport } from './analyse-report';
import { billingReminders } from './billing-reminders';
import { complianceReminders } from './compliance-reminders';
import { dailyDigest } from './daily-digest';
import { describePhotos } from './describe-photos';
import { importCommit } from './import-commit';
import { invoiceRun } from './invoice-run';
import { purgePhotos } from './purge-photos';
import { renderPdfJob } from './render-pdf';
import { sendEmailJob } from './send-email';

/** Every background function, registered with Inngest at /api/inngest. Later phases add theirs here. */
export const functions = [
  importCommit,
  renderPdfJob,
  sendEmailJob,
  dailyDigest,
  invoiceRun,
  billingReminders,
  analyseReport,
  describePhotos,
  purgePhotos,
  complianceReminders,
];
