import 'server-only';
import { must, type ActionContext } from '@/lib/actions/action';

/** Ticks a step of the induction, or opens it again. */
export async function setStep(ctx: ActionContext, id: string, step: number, isDone: boolean) {
  const row = must(await ctx.supabase.from('inductions').select('done').eq('employee_id', id).maybeSingle());
  const next = [...new Set([...row.done.filter((s) => s !== step), ...(isDone ? [step] : [])])].sort((a, b) => a - b);
  must(await ctx.supabase.from('inductions').update({ done: next }).eq('employee_id', id).select('employee_id').maybeSingle());
}
