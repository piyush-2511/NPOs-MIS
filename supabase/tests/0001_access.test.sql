-- Organisations, roles, modules, branches and invitations (migrations 0001 to 0004 and 0006). Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@a.example', now()),
  ('00000000-0000-0000-0000-0000000000a2', 'office@a.example', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'field@a.example', now()),
  ('00000000-0000-0000-0000-0000000000b1', 'admin@b.example', now()),
  ('00000000-0000-0000-0000-0000000000c1', 'new@c.example', null);

select is((select full_name from public.profiles where id = '00000000-0000-0000-0000-0000000000a1'), 'admin', 'a new login gets a profile');

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000c1"}';
select throws_ok($$ select public.create_organization('C', 'C', 'org-c') $$, '42501', null, 'an unconfirmed email cannot create an organisation');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
select set_config('t.b', public.create_organization('Org B', 'B', 'org-b')::text, true);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
select set_config('t.a', public.create_organization('Org A', 'A', 'org-a')::text, true);
select throws_ok($$ select public.create_organization('Bad', 'X', 'admin') $$, '23514', null, 'reserved web addresses are refused');
select set_config('t.admin_role', (select id::text from public.roles where organization_id = current_setting('t.a')::uuid and full_access), true);
select set_config('t.ho', (select id::text from public.branches where organization_id = current_setting('t.a')::uuid), true);
select set_config('t.me', app.my_member_id(current_setting('t.a')::uuid)::text, true);

-- ---------- one NGO cannot see or touch another ----------
select is((select count(*)::int from public.organizations), 1, 'a person sees only their own organisation');
select is((select count(*)::int from public.branches where organization_id = current_setting('t.b')::uuid), 0, 'branches of another organisation are hidden');
select throws_ok($$ insert into public.branches (organization_id, name, code) values (current_setting('t.b')::uuid, 'Spy', 'SPY') $$, '42501', null, 'a branch cannot be added to another organisation');
do $x$ declare n int; begin update public.organization_details set phone = '1' where organization_id = current_setting('t.b')::uuid; get diagnostics n = row_count; perform set_config('t.n', n::text, true); end $x$;
select is(current_setting('t.n'), '0', 'another organisation cannot be edited');

-- ---------- branches ----------
insert into public.branches (organization_id, name, code, reports_to) values (current_setting('t.a')::uuid, 'Barhi', 'BRH', current_setting('t.ho')::uuid);
select set_config('t.brh', (select id::text from public.branches where code = 'BRH'), true);
select throws_ok($$ update public.branches set reports_to = current_setting('t.brh')::uuid where id = current_setting('t.ho')::uuid $$, '22023', 'A branch cannot report to itself', 'reporting cannot go in a circle');
select throws_ok($$ update public.branches set organization_id = current_setting('t.b')::uuid where id = current_setting('t.brh')::uuid $$, '42501', null, 'a record cannot move to another organisation');

-- ---------- roles ----------
insert into public.roles (organization_id, name) values (current_setting('t.a')::uuid, 'Office');
select set_config('t.office', (select id::text from public.roles where name = 'Office'), true);
insert into public.role_permissions select current_setting('t.a')::uuid, current_setting('t.office')::uuid, p from unnest(array['admin.users', 'admin.branches', 'program.beneficiary.view']) p;
select throws_ok($$ insert into public.roles (organization_id, name, full_access) values (current_setting('t.a')::uuid, 'Boss', true) $$, '42501', null, 'a second full-access role cannot be made');
do $x$ declare n int; begin update public.roles set active = false where full_access; get diagnostics n = row_count; perform set_config('t.n', n::text, true); end $x$;
select is(current_setting('t.n'), '0', 'the full-access role cannot be switched off');
select throws_ok($$ update public.organization_members set status = 'inactive' where id = current_setting('t.me')::uuid $$, '42501', null, 'the last admin cannot remove themselves');

-- ---------- invitations ----------
insert into public.invitations (organization_id, email, role_id, modules, branch_ids, token_hash)
  values (current_setting('t.a')::uuid, 'Office@A.example', current_setting('t.office')::uuid, array['admin', 'program'], array[current_setting('t.brh')::uuid], encode(sha256('office-token'), 'hex'));
select throws_ok($$ select token_hash from public.invitations $$, '42501', null, 'the invitation fingerprint cannot be read');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a3"}';
select throws_ok($$ select public.accept_invitation('office-token') $$, '42501', null, 'only the invited email address can join');
select throws_ok($$ select public.accept_invitation('wrong') $$, '22023', null, 'a wrong link is refused');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2"}';
select is((select count(*)::int from public.organizations), 0, 'before joining, nothing is visible');
select lives_ok($$ select public.accept_invitation('office-token') $$, 'the invited person joins');
select throws_ok($$ select public.accept_invitation('office-token') $$, '22023', null, 'a link works only once');
select is((select array_agg(b) from app.my_branches() b), array[current_setting('t.brh')::uuid], 'they see only their branch');
select is((select array_agg(module order by module) from public.member_modules where member_id = app.my_member_id(current_setting('t.a')::uuid)), array['admin', 'program'], 'they have only the modules they were given');

-- ---------- a limited admin cannot gain or hand out more than they have ----------
select set_config('t.pm', (select id::text from public.roles where key = 'program_manager'), true);
select is(app.can(current_setting('t.a')::uuid, 'admin.users'), true, 'the role gives user management');
select is(app.can(current_setting('t.a')::uuid, 'admin.audit'), false, 'but not the history');
select throws_ok($$ update public.organization_members set role_id = current_setting('t.admin_role')::uuid where user_id = auth.uid() $$, '42501', null, 'they cannot promote themselves');
select throws_ok($$ insert into public.member_modules values (current_setting('t.a')::uuid, app.my_member_id(current_setting('t.a')::uuid), 'finance') $$, '42501', null, 'they cannot give themselves a module');
select throws_ok($$ insert into public.member_branches values (current_setting('t.a')::uuid, app.my_member_id(current_setting('t.a')::uuid), current_setting('t.ho')::uuid) $$, '42501', null, 'they cannot give themselves a branch');
select throws_ok($$ insert into public.role_permissions values (current_setting('t.a')::uuid, current_setting('t.office')::uuid, 'admin.audit') $$, '42501', null, 'they cannot add to their own role');
select throws_ok($$ update public.organization_members set status = 'inactive' where id = current_setting('t.me')::uuid $$, '42501', null, 'they cannot switch off the full-access admin');
select throws_ok($$ insert into public.invitations (organization_id, email, role_id, token_hash) values (current_setting('t.a')::uuid, 'x@a.example', current_setting('t.admin_role')::uuid, encode(sha256('1'), 'hex')) $$, '42501', null, 'they cannot invite a full-access admin');
select throws_ok($$ insert into public.invitations (organization_id, email, role_id, token_hash) values (current_setting('t.a')::uuid, 'x@a.example', current_setting('t.pm')::uuid, encode(sha256('1'), 'hex')) $$, '42501', null, 'or give a role with permissions they lack');
select throws_ok($$ insert into public.invitations (organization_id, email, role_id, modules, token_hash) values (current_setting('t.a')::uuid, 'x@a.example', current_setting('t.office')::uuid, array['finance'], encode(sha256('1'), 'hex')) $$, '42501', null, 'or give a module they lack');
select throws_ok($$ insert into public.invitations (organization_id, email, role_id, branch_ids, token_hash) values (current_setting('t.a')::uuid, 'x@a.example', current_setting('t.office')::uuid, array[current_setting('t.ho')::uuid], encode(sha256('1'), 'hex')) $$, '42501', null, 'or give a branch they cannot see');
select throws_ok($$ insert into public.invitations (organization_id, email, role_id, all_branches, token_hash) values (current_setting('t.a')::uuid, 'x@a.example', current_setting('t.office')::uuid, true, encode(sha256('1'), 'hex')) $$, '42501', null, 'or give all branches');
select throws_ok($$ select app.next_number(current_setting('t.a')::uuid, 'beneficiary') $$, '42501', null, 'numbers cannot be used up by hand');
select throws_ok($$ select app.apply_template(current_setting('t.a')::uuid, '{}') $$, '42501', null, 'the set-up function is not open to users');

-- ---------- history ----------
select is((select count(*)::int from public.audit_log), 0, 'without permission the history is hidden');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
select ok((select count(*) from public.audit_log where table_name = 'branches' and action = 'insert') >= 2, 'changes are written to the history');
select is((select count(*)::int from public.audit_log where organization_id is distinct from current_setting('t.a')::uuid), 0, 'only their own organisation''s history is shown');
select throws_ok($$ delete from public.audit_log $$, '42501', null, 'the history cannot be deleted');

-- ---------- an inactive person or a suspended NGO loses access at once ----------
update public.organization_members set status = 'inactive' where user_id = '00000000-0000-0000-0000-0000000000a2';
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2"}';
select is((select count(*)::int from public.branches), 0, 'an inactive person sees nothing');
reset role;
update public.organizations set status = 'suspended' where id = current_setting('t.a')::uuid;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
select is((select count(*)::int from public.branches), 0, 'a suspended organisation is closed to everyone');

reset role;
set local role anon;
select throws_ok($$ select * from public.organizations $$, '42501', null, 'visitors who are not signed in see nothing');
reset role;
select * from finish();
rollback;
