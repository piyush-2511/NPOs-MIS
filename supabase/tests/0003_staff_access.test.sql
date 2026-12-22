-- The Admin > User page (migration 0008). Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000d1', 'admin@d.example', now()),
  ('00000000-0000-0000-0000-0000000000d2', 'office@d.example', now()),
  ('00000000-0000-0000-0000-0000000000d3', 'field@d.example', now()),
  ('00000000-0000-0000-0000-0000000000e1', 'admin@e.example', now());

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1"}';
select set_config('t.e', public.create_organization('Org E', 'E', 'org-e-test')::text, true);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1"}';
select set_config('t.d', public.create_organization('Org D', 'D', 'org-d-test')::text, true);
select set_config('t.ho', (select id::text from public.branches where organization_id = current_setting('t.d')::uuid), true);
insert into public.branches (organization_id, name, code) values (current_setting('t.d')::uuid, 'Barhi', 'BRH');
select set_config('t.brh', (select id::text from public.branches where code = 'BRH' and organization_id = current_setting('t.d')::uuid), true);
select set_config('t.full', (select id::text from public.roles where full_access and organization_id = current_setting('t.d')::uuid), true);
select set_config('t.fw', (select id::text from public.roles where key = 'field_worker' and organization_id = current_setting('t.d')::uuid), true);
insert into public.roles (organization_id, name) values (current_setting('t.d')::uuid, 'Office');
select set_config('t.office', (select id::text from public.roles where name = 'Office' and organization_id = current_setting('t.d')::uuid), true);
-- Office can manage users and has everything a field worker has (Program, and photo upload in Marketing), so it may change a field worker's access.
insert into public.role_permissions select current_setting('t.d')::uuid, current_setting('t.office')::uuid, p
  from (select 'admin.users' p union select permission from public.role_permissions where role_id = current_setting('t.fw')::uuid) x;
insert into public.invitations (organization_id, email, role_id, modules, main_branch_id, token_hash) values
  (current_setting('t.d')::uuid, 'office@d.example', current_setting('t.office')::uuid, array['admin', 'program', 'marketing'], current_setting('t.brh')::uuid, encode(sha256('d-office'), 'hex')),
  (current_setting('t.d')::uuid, 'field@d.example', current_setting('t.fw')::uuid, array['program', 'finance'], current_setting('t.ho')::uuid, encode(sha256('d-field'), 'hex'));
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d2"}';
select public.accept_invitation('d-office');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d3"}';
select public.accept_invitation('d-field');
select set_config('t.field', app.my_member_id(current_setting('t.d')::uuid)::text, true);

-- ---------- emails ----------
select is((select count(*)::int from public.staff_emails(current_setting('t.d')::uuid)), 0, 'a field worker cannot read colleagues'' emails');
select throws_ok($$ select public.save_member_access(current_setting('t.field')::uuid, current_setting('t.fw')::uuid, '{}', true, '{}', null, null) $$, 'P0002', null, 'a field worker cannot change access');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000e1"}';
select is((select count(*)::int from public.staff_emails(current_setting('t.d')::uuid)), 0, 'another NGO cannot read the emails');
select throws_ok($$ select public.save_member_access(current_setting('t.field')::uuid, current_setting('t.fw')::uuid, '{}', false, '{}', null, null) $$, 'P0002', null, 'another NGO cannot change access');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d1"}';
select is((select string_agg(email, ',' order by email) from public.staff_emails(current_setting('t.d')::uuid)), 'admin@d.example,field@d.example,office@d.example', 'the admin sees all emails of the NGO');
select set_config('t.me', app.my_member_id(current_setting('t.d')::uuid)::text, true);

-- ---------- a full-access admin ----------
select lives_ok($$ select public.save_member_access(current_setting('t.field')::uuid, current_setting('t.fw')::uuid, array['finance', 'hr'], false, array[current_setting('t.ho')::uuid, current_setting('t.brh')::uuid], current_setting('t.brh')::uuid, null) $$, 'the admin changes modules and branches');
select is((select array_agg(module order by module) from public.member_modules where member_id = current_setting('t.field')::uuid), array['finance', 'hr'], 'modules are exactly the ticked ones');
select is((select count(*)::int from public.member_branches where member_id = current_setting('t.field')::uuid), 2, 'both branches are given');
select throws_ok($$ select public.save_member_access(current_setting('t.field')::uuid, current_setting('t.fw')::uuid, array['nonsense'], false, '{}', null, null) $$, null, null, 'an unknown module is refused');
select is((select array_agg(module order by module) from public.member_modules where member_id = current_setting('t.field')::uuid), array['finance', 'hr'], 'and nothing is half saved');
select throws_ok($$ select public.save_member_access(current_setting('t.me')::uuid, current_setting('t.fw')::uuid, '{}', false, '{}', null, null) $$, '42501', null, 'nobody changes their own access');

-- ---------- module switched on or off takes effect at once ----------
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d3"}';
select is(app.can(current_setting('t.d')::uuid, 'program.beneficiary.view'), false, 'without the Program module, the role alone gives nothing');
select is((select count(*)::int from app.orgs_with_module('finance')), 1, 'the person has the module they were given');

-- ---------- a limited admin ----------
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000d2"}';
select lives_ok($$ select public.save_member_access(current_setting('t.field')::uuid, current_setting('t.fw')::uuid, array['program', 'finance', 'hr'], false, array[current_setting('t.ho')::uuid], null, null) $$, 'a limited admin can give what they have');
select is((select array_agg(module order by module) from public.member_modules where member_id = current_setting('t.field')::uuid), array['finance', 'hr', 'program'], 'Program is added');
select is((select array_agg(branch_id) from public.member_branches where member_id = current_setting('t.field')::uuid), array[current_setting('t.ho')::uuid], 'they can take away only a branch they see');
select lives_ok($$ select public.save_member_access(current_setting('t.field')::uuid, current_setting('t.fw')::uuid, '{}', false, '{}', null, null) $$, 'unticking everything');
select is((select array_agg(module order by module) from public.member_modules where member_id = current_setting('t.field')::uuid), array['finance', 'hr'], 'leaves modules the limited admin does not have');
select throws_ok($$ select public.save_member_access(current_setting('t.field')::uuid, current_setting('t.full')::uuid, '{}', false, '{}', null, null) $$, '42501', null, 'a limited admin cannot make a full-access admin');
select throws_ok($$ select public.save_member_access(current_setting('t.field')::uuid, current_setting('t.fw')::uuid, array['governance'], false, '{}', null, null) $$, '42501', null, 'or give a module they lack');

select * from finish();
rollback;
