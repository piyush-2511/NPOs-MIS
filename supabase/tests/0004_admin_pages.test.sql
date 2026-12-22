-- The Admin pages (migration 0009): flash updates, roles, and the form set-up. Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(39);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@p.example', now()),
  ('00000000-0000-0000-0000-0000000000a2', 'field@p.example', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'setup@p.example', now()),
  ('00000000-0000-0000-0000-0000000000b1', 'admin@q.example', now());

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
select set_config('t.q', public.create_organization('Org Q', 'Q', 'org-q-test')::text, true);
select set_config('t.qtype', (select id::text from public.record_types where organization_id = current_setting('t.q')::uuid and entity = 'beneficiary' and key = 'school'), true);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
select set_config('t.p', public.create_organization('Org P', 'P', 'org-p-test')::text, true);
select set_config('t.ho', (select id::text from public.branches where organization_id = current_setting('t.p')::uuid), true);
insert into public.branches (organization_id, name, code) values (current_setting('t.p')::uuid, 'Barhi', 'BRH');
select set_config('t.brh', (select id::text from public.branches where code = 'BRH' and organization_id = current_setting('t.p')::uuid), true);
insert into public.departments (organization_id, name) values (current_setting('t.p')::uuid, 'Accounts') on conflict do nothing;
select set_config('t.dep', (select id::text from public.departments where name = 'Accounts' and organization_id = current_setting('t.p')::uuid), true);
insert into public.roles (organization_id, name) values (current_setting('t.p')::uuid, 'Setup');
select set_config('t.setup', (select id::text from public.roles where name = 'Setup' and organization_id = current_setting('t.p')::uuid), true);
select set_config('t.full', (select id::text from public.roles where full_access and organization_id = current_setting('t.p')::uuid), true);
select set_config('t.fw', (select id::text from public.roles where key = 'field_worker' and organization_id = current_setting('t.p')::uuid), true);

-- ---------- role permissions ----------
select lives_ok($$ select public.save_role_permissions(current_setting('t.setup')::uuid, array['admin.parameters', 'admin.flash_updates', 'admin.users']) $$, 'the admin sets the permissions of a role');
select lives_ok($$ select public.save_role_permissions(current_setting('t.setup')::uuid, array['admin.parameters', 'admin.flash_updates']) $$, 'and changes them');
select is((select array_agg(permission order by permission) from public.role_permissions where role_id = current_setting('t.setup')::uuid), array['admin.flash_updates', 'admin.parameters'], 'the role has exactly the ticked ones');
select throws_ok($$ select public.save_role_permissions(current_setting('t.setup')::uuid, array['nonsense']) $$, null, null, 'an unknown permission is refused');
select is((select count(*)::int from public.role_permissions where role_id = current_setting('t.setup')::uuid), 2, 'and nothing is half saved');
select throws_ok($$ select public.save_role_permissions(current_setting('t.full')::uuid, '{}') $$, '42501', null, 'the full-access role cannot be changed');

insert into public.invitations (organization_id, email, role_id, modules, main_branch_id, token_hash) values
  (current_setting('t.p')::uuid, 'field@p.example', current_setting('t.fw')::uuid, array['program'], current_setting('t.ho')::uuid, encode(sha256('p-field'), 'hex')),
  (current_setting('t.p')::uuid, 'setup@p.example', current_setting('t.setup')::uuid, array['admin'], current_setting('t.ho')::uuid, encode(sha256('p-setup'), 'hex'));
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2"}';
select public.accept_invitation('p-field');
select set_config('t.field', app.my_member_id(current_setting('t.p')::uuid)::text, true);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a3"}';
select public.accept_invitation('p-setup');
select throws_ok($$ select public.save_role_permissions(current_setting('t.setup')::uuid, array['admin.users']) $$, '42501', null, 'a limited admin cannot give their own role more');

-- ---------- flash updates ----------
select lives_ok($$ insert into public.flash_updates (organization_id, name, description, starts_on, ends_on) values (current_setting('t.p')::uuid, 'For all', 'Everyone', app.today() - 1, app.today()) $$, 'a role with the permission writes an update');
insert into public.flash_updates (organization_id, name, description, starts_on, ends_on) values
  (current_setting('t.p')::uuid, 'Old', 'Ended', app.today() - 5, app.today() - 1), (current_setting('t.p')::uuid, 'Later', 'Not started', app.today() + 1, app.today() + 5);
insert into public.flash_updates (organization_id, audience, name, description, starts_on, ends_on) values (current_setting('t.p')::uuid, 'donor', 'Donors', 'Not for staff', app.today(), app.today());
insert into public.flash_updates (organization_id, branch_id, name, description, starts_on, ends_on) values (current_setting('t.p')::uuid, current_setting('t.brh')::uuid, 'Barhi only', 'Branch', app.today(), app.today());
insert into public.flash_updates (organization_id, department_id, name, description, starts_on, ends_on) values (current_setting('t.p')::uuid, current_setting('t.dep')::uuid, 'Accounts only', 'Department', app.today(), app.today());
select throws_ok($$ insert into public.flash_updates (organization_id, name, description, starts_on, ends_on) values (current_setting('t.p')::uuid, 'Wrong', 'Dates', app.today(), app.today() - 1) $$, '23514', null, 'an update cannot end before it starts');
select is((select count(*)::int from public.flash_updates), 6, 'the writer sees every update on the Admin page');
select is((select string_agg(name, ',') from public.my_flash_updates(current_setting('t.p')::uuid)), 'For all', 'but gets only their own in the top bar');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2"}';
select is((select string_agg(name, ',') from public.flash_updates), 'For all', 'a field worker sees only what is meant for them today');
select is((select is_new from public.my_flash_updates(current_setting('t.p')::uuid)), true, 'it is new at first');
select lives_ok($$ select public.read_flash_updates(current_setting('t.p')::uuid) $$, 'opening the icon');
select is((select is_new from public.my_flash_updates(current_setting('t.p')::uuid)), false, 'marks it as seen');
select lives_ok($$ select public.read_flash_updates(current_setting('t.p')::uuid) $$, 'opening it again is fine');
select throws_ok($$ insert into public.flash_updates (organization_id, name, description, starts_on, ends_on) values (current_setting('t.p')::uuid, 'No right', 'x x', app.today(), app.today()) $$, '42501', null, 'a field worker cannot write one');
update public.flash_updates set name = 'Changed';
select is((select name from public.flash_updates), 'For all', 'or change one');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
select is((select count(*)::int from public.my_flash_updates(current_setting('t.p')::uuid)), 3, 'a full-access admin gets those of every branch and department');
select is((select bool_and(is_new) from public.my_flash_updates(current_setting('t.p')::uuid)), true, 'what one person has seen is still new for another');
select lives_ok($$ select public.save_member_access(current_setting('t.field')::uuid, current_setting('t.fw')::uuid, array['program'], false, array[current_setting('t.brh')::uuid], current_setting('t.brh')::uuid, current_setting('t.dep')::uuid) $$, 'the field worker moves to Barhi and Accounts');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2"}';
select is((select count(*)::int from public.my_flash_updates(current_setting('t.p')::uuid)), 3, 'and now gets the updates of that branch and department');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
select is((select count(*)::int from public.flash_updates), 0, 'another NGO sees no update');
select is((select count(*)::int from public.my_flash_updates(current_setting('t.p')::uuid)), 0, 'not even by asking for that NGO');
select throws_ok($$ insert into public.flash_updates (organization_id, name, description, starts_on, ends_on) values (current_setting('t.p')::uuid, 'From Q', 'x x', app.today(), app.today()) $$, '42501', null, 'or writes one there');

-- ---------- the form set-up ----------
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a3"}';
select set_config('t.types', (select string_agg(id::text, ',' order by sort) from public.record_types where organization_id = current_setting('t.p')::uuid and entity = 'beneficiary'), true);
select set_config('t.gender', (select id::text from public.form_fields where organization_id = current_setting('t.p')::uuid and entity = 'beneficiary' and key = 'gender'), true);
select set_config('t.section', (select id::text from public.form_sections where organization_id = current_setting('t.p')::uuid and entity = 'beneficiary' and storage = 'single' order by sort limit 1), true);
select lives_ok($$ select public.set_field_types(current_setting('t.gender')::uuid, string_to_array(current_setting('t.types'), ',')::uuid[]) $$, 'a field is shown for chosen types');
select is((select count(*)::int from public.form_field_types where field_id = current_setting('t.gender')::uuid), 3, 'all three are saved');
select lives_ok($$ select public.set_field_types(current_setting('t.gender')::uuid, '{}') $$, 'or for every type again');
select is((select count(*)::int from public.form_field_types where field_id = current_setting('t.gender')::uuid), 0, 'which keeps no rows');
select throws_ok($$ select public.set_field_types(current_setting('t.gender')::uuid, array[current_setting('t.qtype')::uuid]) $$, null, null, 'a type of another NGO is refused');
select lives_ok($$ select public.set_section_types(current_setting('t.section')::uuid, (string_to_array(current_setting('t.types'), ',')::uuid[])[1:1]) $$, 'a tab is shown for one type');
select lives_ok($$ select public.sort_setup('record_types', (select array_agg(id order by sort desc) from public.record_types where organization_id = current_setting('t.p')::uuid and entity = 'beneficiary')) $$, 'types are put in another order');
select is((select string_agg(id::text, ',' order by sort desc) from public.record_types where organization_id = current_setting('t.p')::uuid and entity = 'beneficiary'), current_setting('t.types'), 'the order is turned around');
select throws_ok($$ select public.sort_setup('organizations', '{}') $$, '22023', null, 'only set-up tables can be sorted');

set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2"}';
select throws_ok($$ select public.set_field_types(current_setting('t.gender')::uuid, '{}') $$, '42501', null, 'a field worker cannot change the form');
select throws_ok($$ select public.set_section_types(current_setting('t.section')::uuid, '{}') $$, '42501', null, 'or its tabs');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
select throws_ok($$ select public.set_section_types(current_setting('t.section')::uuid, '{}') $$, '42501', null, 'and another NGO cannot either');
select lives_ok($$ select public.sort_setup('record_types', string_to_array(current_setting('t.types'), ',')::uuid[]) $$, 'sorting rows of another NGO');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a3"}';
select is((select string_agg(id::text, ',' order by sort desc) from public.record_types where organization_id = current_setting('t.p')::uuid and entity = 'beneficiary'), current_setting('t.types'), 'changes nothing');

select * from finish();
rollback;
