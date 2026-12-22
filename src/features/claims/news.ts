import 'server-only';
import type { ActionContext } from '@/lib/actions/action';
import { rupees, sumMoney } from '@/lib/finance/money';
import { notify, usersWho } from '@/lib/notify';
import { supabaseAdmin } from '@/lib/supabase/admin';

/** Tells the next person that a claim waits for them, or the owner what happened to it. */
export async function claimNews(ctx: ActionContext, claimId: string, event: 'moved' | 'returned' | 'paid', note = ''): Promise<void> {
  try {
    const admin = supabaseAdmin();
    const { data: c, error } = await admin
      .from('expense_claims').select('number, status, purpose, person_id, bills:expense_claim_bills(amount)').eq('id', claimId).eq('organization_id', ctx.orgId).single();
    if (error) throw error;
    const settings = await admin.from('finance_settings').select('claim_supervisor_id').eq('organization_id', ctx.orgId).single();
    const members = await admin.from('organization_members').select('id, user_id, profile:profiles!inner(full_name)').eq('organization_id', ctx.orgId)
      .in('id', [c.person_id, settings.data?.claim_supervisor_id].filter((x): x is string => !!x));
    if (members.error) throw members.error;
    const owner = members.data.find((m) => m.id === c.person_id);
    const send = (key: string, to: (string | null | undefined)[]) => notify({
      orgId: ctx.orgId, from: ctx.user.id, key, to: to.map((x) => x ?? null), link: `/claims/${claimId}`,
      values: { number: c.number, purpose: c.purpose, person: owner?.profile.full_name ?? '', amount: rupees(sumMoney(c.bills.map((b) => b.amount))), note },
    });
    if (event !== 'moved') return await send(event, [owner?.user_id]);
    if (c.status === 'supervisor') return await send('toApprove', [members.data.find((m) => m.id === settings.data?.claim_supervisor_id)?.user_id]);
    if (c.status === 'approval') return await send('toApprove', await usersWho(ctx.orgId, 'finance.claim.approve'));
    if (c.status === 'payment') {
      const payers = (await usersWho(ctx.orgId, 'finance.claim.pay')).filter((u) => u !== owner?.user_id);
      await Promise.all([send('approved', [owner?.user_id]), send('toPay', payers)]);
    }
  } catch (e) {
    console.error('[claims] news', e);
  }
}
