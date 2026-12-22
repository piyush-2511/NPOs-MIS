-- The flexible set-up and beneficiaries (migrations 0005 and 0007). Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(57);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@a.example', now()),
  ('00000000-0000-0000-0000-0000000000a2', 'field@a.example', now()),
  ('00000000-0000-0000-0000-0000000000b1', 'admin@b.example', now());

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
select set_config('t.b', public.create_organization('Org B', 'B', 'org-b')::text, true);
select set_config('t.b_type', (select id::text from public.record_types where entity = 'beneficiary' and key = 'village'), true);
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
select set_config('t.a', public.create_organization('Org A', 'A', 'org-a')::text, true);
insert into public.branches (organization_id, name, code) values (current_setting('t.a')::uuid, 'Barhi', 'BRH');
select set_config('t.ho', (select id::text from public.branches where code = 'HO'), true);
select set_config('t.brh', (select id::text from public.branches where code = 'BRH'), true);
select set_config('t.village', (select id::text from public.record_types where entity = 'beneficiary' and key = 'village'), true);
select set_config('t.person', (select id::text from public.record_types where entity = 'beneficiary' and key = 'individual'), true);
select set_config('t.main', (select id::text from public.form_sections where entity = 'beneficiary' and key = 'personal_details'), true);
select set_config('t.addr', '{"address_first_line":"Main Road","country":"india","state":"jharkhand","district":"Hazaribagh","city_or_taluk":"Barhi"}', true);

select is((select array_agg(name order by sort) from public.record_types where entity = 'beneficiary'), array['Individual', 'School', 'Village'], 'a new NGO starts with the types from the mock');
select ok((select count(*) from public.form_fields where entity = 'beneficiary') > 150, 'and all fields of the beneficiary file');

-- ---------- the starting form ----------
insert into public.beneficiaries (organization_id, type_id, name, branch_id, data)
  values (current_setting('t.a')::uuid, current_setting('t.village')::uuid, 'Sonpura', current_setting('t.ho')::uuid,
          current_setting('t.addr')::jsonb || '{"population":"501_1000","purpose_of_visit":"construction"}');
select set_config('t.v1', (select id::text from public.beneficiaries where name = 'Sonpura'), true);
select ok((select file_no ~ '^HO[0-9]{4}00001$' from public.beneficiaries), 'a village is saved and gets a file number');
select is((select v.label from public.beneficiaries b join public.lookup_values v on v.id = b.status_id), 'Active', 'the first open status is used');
select throws_ok($$ insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (current_setting('t.a')::uuid, current_setting('t.person')::uuid, 'Anjali', current_setting('t.ho')::uuid, current_setting('t.addr')::jsonb || '{"purpose_of_visit":"awareness"}') $$,
  '22023', 'Date of Birth is needed', 'a person needs a date of birth, a village does not');
select lives_ok($$ insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (current_setting('t.a')::uuid, current_setting('t.person')::uuid, 'Anjali', current_setting('t.ho')::uuid, current_setting('t.addr')::jsonb || '{"purpose_of_visit":"awareness","date_of_birth":"2015-03-04","gender":"female"}') $$, 'a person is saved');
select set_config('t.p1', (select id::text from public.beneficiaries where name = 'Anjali'), true);

-- ---------- the admin adds a type that nobody planned for ----------
insert into public.record_types (organization_id, entity, name, counts_as) values (current_setting('t.a')::uuid, 'beneficiary', 'Self-help group', 'group');
select set_config('t.shg', (select id::text from public.record_types where name = 'Self-help group'), true);
insert into public.lookup_lists (organization_id, name) values (current_setting('t.a')::uuid, 'Group Activity');
select set_config('t.list', (select id::text from public.lookup_lists where name = 'Group Activity'), true);
insert into public.lookup_values (organization_id, list_id, label) values (current_setting('t.a')::uuid, current_setting('t.list')::uuid, 'Goat rearing'), (current_setting('t.a')::uuid, current_setting('t.list')::uuid, 'बुनाई');
insert into public.form_fields (organization_id, entity, section_id, label, type, required, min_value) values (current_setting('t.a')::uuid, 'beneficiary', current_setting('t.main')::uuid, 'Number of Members', 'number', true, 5);
insert into public.form_fields (organization_id, entity, section_id, label, type, list_id) values (current_setting('t.a')::uuid, 'beneficiary', current_setting('t.main')::uuid, 'Group Activities', 'multi_choice', current_setting('t.list')::uuid);
insert into public.form_field_types (organization_id, field_id, type_id) select organization_id, id, current_setting('t.shg')::uuid from public.form_fields where label in ('Number of Members', 'Group Activities');
select set_config('t.f1', (select key from public.form_fields where label = 'Number of Members'), true);
select set_config('t.f2', (select key from public.form_fields where label = 'Group Activities'), true);
select set_config('t.goat', (select key from public.lookup_values where label = 'Goat rearing'), true);
select set_config('t.weave', (select key from public.lookup_values where label = 'बुनाई'), true);
select ok(current_setting('t.weave') ~ '^item_', 'Hindi labels work');

select set_config('t.shg_data', (current_setting('t.addr')::jsonb || '{"purpose_of_visit":"awareness"}')::text, true);
select throws_ok($$ insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (current_setting('t.a')::uuid, current_setting('t.shg')::uuid, 'Roshni', current_setting('t.brh')::uuid, current_setting('t.shg_data')::jsonb) $$, '22023', 'Number of Members is needed', 'the new required field is enforced');
select throws_ok($$ insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (current_setting('t.a')::uuid, current_setting('t.shg')::uuid, 'Roshni', current_setting('t.brh')::uuid, current_setting('t.shg_data')::jsonb || jsonb_build_object(current_setting('t.f1'), 3)) $$, '22023', 'Number of Members must be at least 5', 'so is its limit');
select throws_ok($$ insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (current_setting('t.a')::uuid, current_setting('t.shg')::uuid, 'Roshni', current_setting('t.brh')::uuid, current_setting('t.shg_data')::jsonb || jsonb_build_object(current_setting('t.f1'), 12, current_setting('t.f2'), array['fishing'])) $$, '22023', null, 'and its dropdown list');
select lives_ok($$ insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (current_setting('t.a')::uuid, current_setting('t.shg')::uuid, 'Roshni', current_setting('t.brh')::uuid, current_setting('t.shg_data')::jsonb || jsonb_build_object(current_setting('t.f1'), 12, current_setting('t.f2'), array[current_setting('t.goat'), current_setting('t.weave')])) $$, 'a self-help group is saved without any change to the app');
select set_config('t.g1', (select id::text from public.beneficiaries where name = 'Roshni'), true);
select ok((select file_no ~ '^BRH' from public.beneficiaries where name = 'Roshni'), 'its file number has the branch code');
select lives_ok($$ update public.beneficiaries set name = 'Sonpura village' where id = current_setting('t.v1')::uuid $$, 'villages are not asked for the new field');

-- ---------- a new tab ----------
insert into public.form_sections (organization_id, entity, name, storage) values (current_setting('t.a')::uuid, 'beneficiary', 'Loans', 'list');
select set_config('t.loans', (select id::text from public.form_sections where name = 'Loans'), true);
insert into public.form_fields (organization_id, entity, section_id, label, type, required) values (current_setting('t.a')::uuid, 'beneficiary', current_setting('t.loans')::uuid, 'Loan Amount', 'money', true);
select set_config('t.amt', (select key from public.form_fields where label = 'Loan Amount'), true);
insert into public.form_section_types values (current_setting('t.a')::uuid, current_setting('t.loans')::uuid, current_setting('t.shg')::uuid);
insert into public.beneficiary_entries (organization_id, beneficiary_id, section_id, data) select current_setting('t.a')::uuid, current_setting('t.g1')::uuid, current_setting('t.loans')::uuid, jsonb_build_object(current_setting('t.amt'), x) from unnest(array[5000, 7500.50]) x;
select is((select count(*)::int from public.beneficiary_entries), 2, 'a new list tab takes many rows');
select throws_ok($$ insert into public.beneficiary_entries (organization_id, beneficiary_id, section_id, data) values (current_setting('t.a')::uuid, current_setting('t.g1')::uuid, current_setting('t.loans')::uuid, '{}') $$, '22023', 'Loan Amount is needed', 'its required field is enforced');
select throws_ok($$ insert into public.beneficiary_entries (organization_id, beneficiary_id, section_id, data) values (current_setting('t.a')::uuid, current_setting('t.v1')::uuid, current_setting('t.loans')::uuid, jsonb_build_object(current_setting('t.amt'), 1)) $$, '22023', '"Loans" is not used for this type of beneficiary', 'a tab can be for some types only');
select set_config('t.rem', (select id::text from public.form_sections where entity = 'beneficiary' and key = 'remarks'), true);
insert into public.beneficiary_entries (organization_id, beneficiary_id, section_id, data) values (current_setting('t.a')::uuid, current_setting('t.v1')::uuid, current_setting('t.rem')::uuid, '{"remarks__remarks":"Good road"}');
select throws_ok($$ insert into public.beneficiary_entries (organization_id, beneficiary_id, section_id, data) values (current_setting('t.a')::uuid, current_setting('t.v1')::uuid, current_setting('t.rem')::uuid, '{}') $$, '23505', null, 'a tab that is filled once has one row');

-- ---------- wrong values are refused ----------
select set_config('t.try', $$ update public.beneficiaries set data = data || %L where id = current_setting('t.p1')::uuid $$, true);
select throws_ok(format(current_setting('t.try'), '{"date_of_birth":"2015-02-30"}'), '22023', 'Date of Birth must be a real date', 'an impossible date');
select throws_ok(format(current_setting('t.try'), '{"gender":"robot"}'), '22023', 'Gender must be a choice from the list', 'a choice that is not in the list');
select throws_ok(format(current_setting('t.try'), '{"aadhaar_last_4_digits":"123412341234"}'), '22023', null, 'a full Aadhaar number');
select throws_ok(format(current_setting('t.try'), '{"email":"abc"}'), '22023', null, 'a wrong email address');
select throws_ok(format(current_setting('t.try'), '{"made_up":"x"}'), '22023', 'There is no field called "made_up"', 'a field the admin never made');
select throws_ok(format(current_setting('t.try'), '{"gender":null}'), '22023', 'Gender is needed', 'emptying a required field');
select throws_ok(format(current_setting('t.try'), '{"approximate":1,"date_of_birth_is_approximate":"yes"}'), '22023', null, 'text where yes or no is expected');
select throws_ok($$ update public.beneficiaries set name = ' ' where id = current_setting('t.p1')::uuid $$, '23514', null, 'an empty name');
-- Since migration 0018 a status changes only through set_beneficiary_status, which keeps the history.
select throws_ok($$ select public.set_beneficiary_status(current_setting('t.p1')::uuid, (select id from public.lookup_values where label = 'Goat rearing')) $$, 'P0001', null, 'a status from another list');

-- ---------- changing the set-up never damages old records ----------
update public.lookup_values set label = 'Girl or woman' where key = 'female';
select is((select data ->> 'gender' from public.beneficiaries where id = current_setting('t.p1')::uuid), 'female', 'renaming a choice keeps old records linked');
update public.lookup_values set active = false where key = 'female' and list_id = (select id from public.lookup_lists where key = 'gender');
select lives_ok($$ update public.beneficiaries set data = data || '{"parent_guardian":"Rekha"}' where id = current_setting('t.p1')::uuid $$, 'an old record with a hidden choice can still be edited');
select throws_ok($$ insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (current_setting('t.a')::uuid, current_setting('t.person')::uuid, 'New', current_setting('t.ho')::uuid, current_setting('t.addr')::jsonb || '{"purpose_of_visit":"awareness","date_of_birth":"2015-03-04","gender":"female"}') $$, '22023', null, 'but a new record cannot use it');
insert into public.form_fields (organization_id, entity, section_id, label, type, required) values (current_setting('t.a')::uuid, 'beneficiary', current_setting('t.main')::uuid, 'Ward Number', 'text', true);
select lives_ok($$ update public.beneficiaries set phone = '9800000001' where id = current_setting('t.v1')::uuid $$, 'a new required field does not block small changes to old records');
select throws_ok($$ delete from public.lookup_values $$, '42501', null, 'choices are hidden, never deleted');
select throws_ok($$ update public.form_fields set type = 'number' where label = 'Ward Number' $$, '42501', null, 'the kind of a field cannot change');
select throws_ok($$ update public.form_fields set active = false where core_column = 'name' $$, '23514', null, 'a field the app needs cannot be hidden');
select lives_ok($$ update public.form_fields set label = 'Name of Beneficiary', label_hi = 'लाभार्थी का नाम' where core_column = 'name' $$, 'but it can be renamed');

-- ---------- statuses: any name, known behaviour ----------
select set_config('t.st', (select id::text from public.lookup_lists where key = 'beneficiary_status'), true);
select throws_ok($$ insert into public.lookup_values (organization_id, list_id, label) values (current_setting('t.a')::uuid, current_setting('t.st')::uuid, 'Moved away') $$, '22023', null, 'a new status must say how it behaves');
select lives_ok($$ insert into public.lookup_values (organization_id, list_id, label, behaviour) values (current_setting('t.a')::uuid, current_setting('t.st')::uuid, 'Moved away', 'closed') $$, 'the admin can add any status');
select throws_ok($$ update public.lookup_values set active = false where list_id = current_setting('t.st')::uuid and label = 'Active' $$, '22023', null, 'the last open status cannot be hidden');

-- ---------- numbering ----------
select lives_ok($$ update public.number_series set pattern = 'AVS/{FY}/{N}', digits = 3, next_value = 500 $$, 'the admin can change the number style');
insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (current_setting('t.a')::uuid, current_setting('t.village')::uuid, 'Tetaria', current_setting('t.ho')::uuid, (select data from public.beneficiaries where id = current_setting('t.v1')::uuid) || jsonb_build_object((select key from public.form_fields where label = 'Ward Number'), '4'));
select ok((select file_no ~ '^AVS/[0-9]{4}/500$' from public.beneficiaries where name = 'Tetaria'), 'and the next record uses it');
select throws_ok($$ update public.number_series set next_value = 1 $$, '22023', null, 'numbers cannot go back');
select throws_ok($$ update public.number_series set pattern = 'AVS-{N}' $$, '23514', null, 'a yearly restart needs the year in the number');

-- ---------- two NGOs ----------
select throws_ok($$ insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (current_setting('t.a')::uuid, current_setting('t.b_type')::uuid, 'X', current_setting('t.ho')::uuid, '{}') $$, '22023', null, 'a type of another NGO cannot be used');
select throws_ok($$ insert into public.lookup_values (organization_id, list_id, label, parent_id) values (current_setting('t.b')::uuid, current_setting('t.list')::uuid, 'X', null) $$, '42501', null, 'another NGO''s set-up cannot be changed');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000b1"}';
select is((select count(*)::int from public.beneficiaries), 0, 'another NGO sees no beneficiaries');
select is((select count(*)::int from public.record_types where name = 'Self-help group'), 0, 'or custom types');

-- ---------- a field worker in one branch ----------
reset role;
insert into public.organization_members (organization_id, user_id, role_id) select current_setting('t.a')::uuid, '00000000-0000-0000-0000-0000000000a2', id from public.roles where organization_id = current_setting('t.a')::uuid and key = 'field_worker';
insert into public.member_branches select organization_id, id, current_setting('t.brh')::uuid from public.organization_members where user_id = '00000000-0000-0000-0000-0000000000a2';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2"}';
select is((select count(*)::int from public.beneficiaries), 0, 'without the Program module they see no beneficiaries, whatever their role');
reset role;
insert into public.member_modules select organization_id, id, 'program' from public.organization_members where user_id = '00000000-0000-0000-0000-0000000000a2';
set local role authenticated;
select is((select array_agg(name) from public.beneficiaries), array['Roshni'], 'with it, they see only their branch');
select throws_ok($$ insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (current_setting('t.a')::uuid, current_setting('t.village')::uuid, 'X', current_setting('t.ho')::uuid, '{}') $$, '42501', null, 'they cannot add to another branch');
select throws_ok($$ update public.beneficiaries set branch_id = current_setting('t.ho')::uuid $$, '42501', null, 'or move a record by editing it');
select throws_ok($$ select public.move_beneficiary(current_setting('t.g1')::uuid, current_setting('t.ho')::uuid) $$, '42501', null, 'or with Change Location, without permission');
select throws_ok($$ insert into public.record_types (organization_id, entity, name) values (current_setting('t.a')::uuid, 'beneficiary', 'Mine') $$, '42501', null, 'or change the set-up');

-- ---------- private tabs ----------
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a1"}';
select set_config('t.med', (select id::text from public.form_sections where entity = 'beneficiary' and key = 'medical_details'), true);
insert into public.beneficiary_entries (organization_id, beneficiary_id, section_id, data) values (current_setting('t.a')::uuid, current_setting('t.p1')::uuid, current_setting('t.med')::uuid, '{"medical_details__allergies":"Penicillin"}');
select ok(not exists (select 1 from public.audit_log where table_name = 'beneficiary_entries' and changes::text like '%Penicillin%'), 'health details are not copied into the history');
select lives_ok($$ select public.move_beneficiary(current_setting('t.p1')::uuid, current_setting('t.brh')::uuid, current_date, 'Family moved') $$, 'an admin moves a beneficiary');
select is((select reason from public.beneficiary_branch_changes), 'Family moved', 'and the history of branches is kept');
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a2"}';
select is((select count(*)::int from public.beneficiaries), 2, 'the field worker now sees this person');
select is((select count(*)::int from public.beneficiary_entries where section_id = current_setting('t.med')::uuid), 0, 'but not their health details');
select throws_ok($$ insert into public.beneficiary_entries (organization_id, beneficiary_id, section_id, data) values (current_setting('t.a')::uuid, current_setting('t.p1')::uuid, current_setting('t.med')::uuid, '{}') $$, '42501', null, 'and cannot write them');

reset role;
select * from finish();
rollback;
