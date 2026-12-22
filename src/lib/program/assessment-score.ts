/**
 * Assessment scoring. Each question scores 0..max (scale and number clamp to their range; yes/no is 0 or the max;
 * select uses the option's score), times its weight. The total and a percentage are stored with the answers, so a
 * later change to the tool never rewrites history (tool_version is kept too).
 */
export type QuestionType = 'scale' | 'number' | 'yes_no' | 'select';
export type Question = {
  key: string;
  label_en: string;
  label_hi?: string | null;
  type: QuestionType;
  min?: number;
  max?: number;
  weight?: number;
  options?: { key: string; label_en: string; label_hi?: string | null; score: number }[];
  required?: boolean;
};
export type Answers = Record<string, string | number | boolean | null>;

export function questionMax(q: Question): number {
  const w = q.weight ?? 1;
  if (q.type === 'select') return Math.max(0, ...(q.options ?? []).map((o) => o.score)) * w;
  if (q.type === 'yes_no') return (q.max ?? 1) * w;
  return Math.max(0, (q.max ?? 5) - (q.min ?? 0)) * w;
}

export const toolMax = (qs: Question[]) => Math.round(qs.reduce((a, q) => a + questionMax(q), 0) * 100) / 100;

export function questionScore(q: Question, v: Answers[string] | undefined): number {
  const w = q.weight ?? 1;
  if (v === null || v === undefined || v === '') return 0;
  switch (q.type) {
    case 'yes_no':
      return v === true || v === 'yes' ? (q.max ?? 1) * w : 0;
    case 'select':
      return (q.options?.find((o) => o.key === v)?.score ?? 0) * w;
    default: {
      const n = Number(v);
      if (!Number.isFinite(n)) return 0;
      const min = q.min ?? 0;
      const max = q.max ?? 5;
      return (Math.min(max, Math.max(min, n)) - min) * w;
    }
  }
}

export function scoreAnswers(qs: Question[], answers: Answers): { score: number; max: number; pct: number; missing: string[] } {
  const missing = qs.filter((q) => q.required && (answers[q.key] === undefined || answers[q.key] === null || answers[q.key] === '')).map((q) => q.key);
  const score = Math.round(qs.reduce((a, q) => a + questionScore(q, answers[q.key]), 0) * 100) / 100;
  const max = toolMax(qs);
  return { score, max, pct: max > 0 ? Math.round((score / max) * 10000) / 100 : 0, missing };
}

/** Problems in a tool definition (shown in the tool editor before saving). */
export function validateTool(qs: Question[]): string[] {
  const errs: string[] = [];
  const keys = new Set<string>();
  for (const q of qs) {
    if (!/^[a-z][a-z0-9_]{0,40}$/.test(q.key)) errs.push(`key:${q.key}`);
    if (keys.has(q.key)) errs.push(`duplicate:${q.key}`);
    keys.add(q.key);
    if (!q.label_en.trim()) errs.push(`label:${q.key}`);
    if ((q.type === 'scale' || q.type === 'number') && (q.max ?? 5) <= (q.min ?? 0)) errs.push(`range:${q.key}`);
    if (q.type === 'select' && !(q.options?.length ?? 0)) errs.push(`options:${q.key}`);
  }
  if (!qs.length) errs.push('empty');
  return errs;
}
