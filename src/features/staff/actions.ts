'use server';

import { createClient } from '@supabase/supabase-js';
import { revalidatePath } from 'next/cache';
import { publicEnv, serverEnv } from '@/config/env';
import { action, check, must, type ActionContext } from '@/lib/actions/action';
import { ActionError } from '@/lib/actions/errors';
import { logAuthEvent } from '@/lib/auth/events';
import { generateInviteToken, hashInviteToken, inviteUrl } from '@/lib/auth/invites';
import { generatePassword, syntheticEmail } from '@/lib/auth/username';
import { sendEmail } from '@/lib/email/send';
import { InviteEmail, inviteSubject } from '@/lib/email/templates/Invite';
import { supabaseAdmin } from '@/lib/supabase/admin';
import type { Database } from '@/lib/supabase/database.types';
import { usernamesOf } from './queries';
import { coversRole } from './rules';
import { inviteSchema, invitationSchema, memberSchema, staffAccessSchema, staffStatusSchema, usernameStaffSchema, type AccessInput } from './schema';

const permission = 'admin.users';
const done = () => {
  revalidatePath('/admin/users');
  revalidatePath('/hr', 'layout');
};
/** The generated types do not say that these arguments may be empty; the database accepts null. */
const orNull = (v: string | null) => v as string;

/** Saves an invitation as the signed-in person, so the database refuses any role, module or branch they cannot give. */
async function addInvitation(ctx: ActionContext, email: string, a: AccessInput, employeeId: string | null): Promise<{ id: string; token: string }> {
  const token = generateInviteToken();
  const { data, error } = await ctx.supabase
    .from('invitations')
    .insert({
      organization_id: ctx.orgId, email, role_id: a.roleId, modules: a.modules, all_branches: a.allBranches,
      branch_ids: a.branchIds, main_branch_id: a.mainBranchId, department_id: a.departmentId, employee_id: employeeId, token_hash: await hashInviteToken(token),
    })
    .select('id').single();
  if (error?.code === '23505') throw new ActionError('alreadyInvited');
  if (error) throw error;
  return { id: data.id, token };
}

const cancelInvitation = async (ctx: ActionContext, id: string) =>
  must(
    await ctx.supabase.from('invitations').update({ cancelled_at: new Date().toISOString() })
      .eq('id', id).eq('organization_id', ctx.orgId).is('accepted_at', null).is('cancelled_at', null)
      .select('id, email, role_id, modules, all_branches, branch_ids, main_branch_id, department_id, employee_id').maybeSingle(),
  );

/** Emails the link. If the email cannot be sent the invitation is cancelled, so a retry starts clean. */
async function inviteByEmail(ctx: ActionContext, email: string, locale: 'en' | 'hi', a: AccessInput, employeeId: string | null) {
  const { id, token } = await addInvitation(ctx, email, a, employeeId);
  const url = inviteUrl(publicEnv.NEXT_PUBLIC_APP_URL, token);
  const { data: me } = await ctx.supabase.from('profiles').select('full_name').eq('id', ctx.user.id).maybeSingle();
  const org = ctx.org.organization.name;
  const sent = await sendEmail({
    to: email, subject: inviteSubject(locale, org),
    react: InviteEmail({ locale, inviter: me?.full_name || org, org, url }), tags: { kind: 'invite' },
  });
  if (!sent.sent && sent.reason !== 'no-provider') {
    await cancelInvitation(ctx, id);
    throw new ActionError('emailFailed');
  }
  await logAuthEvent('invited', { userId: ctx.user.id, orgId: ctx.orgId });
  done();
  // Only on a developer's computer without working email. In production the link must reach the inbox, never the admin:
  // opening it is what proves that the address belongs to the person.
  return { email, devLink: sent.reason === 'no-provider' && process.env.NODE_ENV === 'development' ? url : null };
}

export const inviteStaffAction = action({ permission, schema: inviteSchema }, async ({ email, locale, employeeId, ...access }, ctx) => {
  const emails = must(await ctx.supabase.rpc('staff_emails', { p_org: ctx.orgId }));
  if (emails.some((e) => e.email?.toLowerCase() === email)) throw new ActionError('invalid', undefined, { email: 'alreadyMember' });
  // An expired invitation would block a new one to the same address.
  check(
    await ctx.supabase.from('invitations').update({ cancelled_at: new Date().toISOString() })
      .eq('organization_id', ctx.orgId).eq('email', email).is('accepted_at', null).is('cancelled_at', null).lt('expires_at', new Date().toISOString()),
  );
  return inviteByEmail(ctx, email, locale, access, employeeId);
});

/** A new link with the same access. The earlier link stops working. */
export const resendInvitationAction = action({ permission, schema: invitationSchema }, async (input, ctx) => {
  const old = await cancelInvitation(ctx, input.invitationId);
  return inviteByEmail(ctx, String(old.email), input.locale, {
    roleId: old.role_id, modules: old.modules, allBranches: old.all_branches, branchIds: old.branch_ids,
    mainBranchId: old.main_branch_id, departmentId: old.department_id,
  }, old.employee_id);
});

export const cancelInvitationAction = action({ permission, schema: invitationSchema }, async (input, ctx) => {
  await cancelInvitation(ctx, input.invitationId);
  done();
  return null;
});

/** Signs in without touching the admin's own session. */
async function signInAs(email: string, password: string) {
  const client = createClient<Database>(publicEnv.NEXT_PUBLIC_SUPABASE_URL!, publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new ActionError('generic');
  return client;
}

/**
 * A login for someone without email. The new person joins through an invitation made by the admin, so the database
 * checks the admin's rights exactly as for an emailed invitation. The password is returned once, for the slip.
 */
export const createUsernameStaffAction = action({ permission, schema: usernameStaffSchema }, async ({ fullName, username, locale, employeeId, ...access }, ctx) => {
  const role = must(await ctx.supabase.from('roles').select('full_access').eq('id', access.roleId).eq('organization_id', ctx.orgId).maybeSingle());
  // Full access needs a code by email at every sign-in, which this person could not receive.
  if (role.full_access) throw new ActionError('invalid', undefined, { roleId: 'fullAccessNeedsEmail' });
  if ([...(await usernamesOf(ctx.orgId)).values()].some((u) => u.toLowerCase() === username)) {
    throw new ActionError('invalid', undefined, { username: 'usernameTaken' });
  }
  const admin = supabaseAdmin();
  const email = syntheticEmail(username, serverEnv().SYNTHETIC_EMAIL_DOMAIN);
  const password = generatePassword();
  const invitation = await addInvitation(ctx, email, access, employeeId);
  let userId: string | undefined;
  try {
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: fullName, locale } });
    if (error || !data.user) throw new ActionError('generic');
    userId = data.user.id;
    const person = await signInAs(email, password);
    check(await person.rpc('accept_invitation', { p_token: invitation.token }));
    await person.auth.signOut({ scope: 'global' });
    check(await admin.from('username_logins').insert({ organization_id: ctx.orgId, username, user_id: userId }));
    check(await admin.from('profiles').update({ must_change_password: true, locale }).eq('id', userId));
  } catch (e) {
    // Remove the half-made login. It is minutes old and has no records.
    await admin.from('invitations').update({ cancelled_at: new Date().toISOString() }).eq('id', invitation.id).is('accepted_at', null);
    if (userId) {
      await admin.from('organization_members').delete().eq('organization_id', ctx.orgId).eq('user_id', userId);
      await admin.auth.admin.deleteUser(userId);
    }
    throw e;
  }
  done();
  return { fullName, username, password, orgCode: ctx.org.organization.slug };
});

export const saveStaffAccessAction = action({ permission, schema: staffAccessSchema }, async (input, ctx) => {
  const [member, role, usernames] = await Promise.all([
    ctx.supabase.from('organization_members').select('user_id').eq('id', input.memberId).eq('organization_id', ctx.orgId).maybeSingle(),
    ctx.supabase.from('roles').select('full_access').eq('id', input.roleId).eq('organization_id', ctx.orgId).maybeSingle(),
    usernamesOf(ctx.orgId),
  ]);
  if (must(role).full_access && usernames.has(must(member).user_id)) throw new ActionError('invalid', undefined, { roleId: 'fullAccessNeedsEmail' });
  check(
    await ctx.supabase.rpc('save_member_access', {
      p_member: input.memberId, p_role: input.roleId, p_modules: input.modules, p_all_branches: input.allBranches,
      p_branches: input.branchIds, p_main_branch: orNull(input.mainBranchId), p_department: orNull(input.departmentId),
    }),
  );
  done();
  return null;
});

/** People are switched off, never deleted, so their past work keeps its author. It takes effect at once. */
export const setStaffStatusAction = action({ permission, schema: staffStatusSchema }, async (input, ctx) => {
  must(
    await ctx.supabase.from('organization_members').update({ status: input.status })
      .eq('id', input.memberId).eq('organization_id', ctx.orgId).select('id').maybeSingle(),
  );
  done();
  return null;
});

/** For staff without email: a new one-time password, and every device signed out. */
export const resetStaffPasswordAction = action({ permission, schema: memberSchema }, async (input, ctx) => {
  const m = must(
    await ctx.supabase
      .from('organization_members')
      .select('user_id, status, profile:profiles!inner(full_name), role:roles!inner(full_access, role_permissions(permission))')
      .eq('id', input.memberId).eq('organization_id', ctx.orgId).maybeSingle(),
  );
  const username = (await usernamesOf(ctx.orgId)).get(m.user_id);
  if (!username) throw new ActionError('onlyUsernameAccounts');
  if (m.status !== 'active') throw new ActionError('memberInactive');
  // The server key below skips the database rules, so check here that this person does not have more access.
  const me = { fullAccess: ctx.org.role.fullAccess, permissions: ctx.permissions };
  const theirs = { fullAccess: m.role.full_access, permissions: m.role.role_permissions.map((p) => p.permission) };
  if (m.user_id === ctx.user.id || !coversRole(me, theirs)) throw new ActionError('forbidden');

  const admin = supabaseAdmin();
  const password = generatePassword();
  check(await admin.from('profiles').update({ must_change_password: true }).eq('id', m.user_id));
  const { data, error } = await admin.auth.admin.updateUserById(m.user_id, { password });
  if (error || !data.user?.email) throw new ActionError('generic');
  // Whoever has the old phone must not stay signed in and choose the new password.
  await (await signInAs(data.user.email, password)).auth.signOut({ scope: 'global' });
  return { fullName: m.profile.full_name, username, password, orgCode: ctx.org.organization.slug };
});
