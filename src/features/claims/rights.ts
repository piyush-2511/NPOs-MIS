import { hasPermission } from '@/lib/authz/permissions';

type Input = { status: string; mine: boolean; partPaid: boolean; fullAccess: boolean; supervisor: boolean; permissions: readonly string[] };

/** Which buttons a person sees on a claim. The functions in the database check the same rules again. */
export function claimRights({ status, mine, partPaid, fullAccess, supervisor, permissions }: Input) {
  const admin = hasPermission(permissions, 'finance.claim.approve');
  const pay = hasPermission(permissions, 'finance.claim.pay');
  const decides = admin ? status === 'supervisor' || status === 'approval' : status === 'supervisor' && supervisor;
  return {
    // Nobody approves their own claim, except a full-access admin: a small NGO may have only one.
    approve: decides && (!mine || fullAccess),
    sendBack: !partPaid && ((decides && (!mine || fullAccess)) || (status === 'payment' && (admin || pay))),
    pay: status === 'payment' && pay,
    undoPayment: pay,
    fix: mine && status === 'returned',
  };
}
