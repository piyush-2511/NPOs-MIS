import 'server-only';
import { supabaseAdmin } from '@/lib/legacy/supabase';
import { generateJson, AiError } from '@/lib/ai/provider';
import { REPORT_IMPROVE_PURPOSE, REPORT_IMPROVE_SYSTEM, reportImproveInput, reportImproveSchema } from '@/lib/ai/prompts/report-improve';
import { inngest } from '../client';
import { withJobLog } from './log';

/**
 * After a field report is uploaded: write the AI-improved draft beside the staff text (never over it). Skipped when AI
 * is off or the allowance is used up; reviewers can still accept the staff text as is.
 */
export const analyseReport = inngest.createFunction(
  { id: 'analyse-report', retries: 2, concurrency: { limit: 4 }, triggers: [{ event: 'media/report.created' }] },
  async ({ event, step, runId, attempt }) => {
    const { reportId, orgId } = event.data as { reportId: string; orgId: string };
    return step.run('improve', () =>
      withJobLog('analyse-report', orgId, runId, attempt, async () => {
        const db = supabaseAdmin();
        const { data: r } = await db
          .from('field_reports')
          .select('id, organization_id, activity_type, theme_keys, report_date, what_happened, problem_seen, who_affected, result, language, ai_status, place:places(path)')
          .eq('id', reportId)
          .eq('organization_id', orgId)
          .maybeSingle();
        if (!r || r.ai_status !== 'pending') return { skipped: true };
        const [{ data: type }, { data: themes }, { data: org }] = await Promise.all([
          db.from('activity_types').select('name_en').eq('organization_id', orgId).eq('key', r.activity_type).maybeSingle(),
          db.from('problem_themes').select('name_en').eq('organization_id', orgId).in('key', r.theme_keys),
          db.from('organizations').select('locale').eq('id', orgId).maybeSingle(),
        ]);
        try {
          const { data } = await generateJson({
            orgId,
            purpose: REPORT_IMPROVE_PURPOSE,
            system: REPORT_IMPROVE_SYSTEM,
            input: reportImproveInput({
              activity: type?.name_en ?? r.activity_type,
              themes: (themes ?? []).map((t) => t.name_en),
              // Village names are kept (they matter to the story); people's details are redacted by generateJson.
              place: r.place?.path ?? '',
              date: r.report_date,
              what_happened: r.what_happened,
              problem_seen: r.problem_seen,
              who_affected: r.who_affected,
              result: r.result,
              wantHindi: r.language === 'hi' || org?.locale === 'hi',
            }),
            schema: reportImproveSchema,
          });
          await db.from('field_reports').update({ ai_report: data, ai_status: 'ready' }).eq('id', r.id).eq('ai_status', 'pending');
          return { ready: true };
        } catch (e) {
          const code = e instanceof AiError ? e.code : 'provider';
          await db
            .from('field_reports')
            .update({ ai_status: code === 'disabled' || code === 'allowance' ? 'skipped' : 'failed' })
            .eq('id', r.id)
            .eq('ai_status', 'pending');
          if (code === 'provider') throw e; // retried by Inngest
          return { skipped: code };
        }
      }),
    );
  },
);
