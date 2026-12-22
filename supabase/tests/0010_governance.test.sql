-- Governance (migrations 0041 to 0046): board, members and fees, meetings and minutes, policies, filings, readiness.
-- Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(99);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@g.example', now()), ('00000000-0000-0000-0000-0000000000a2', 'officer@g.example', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'field@g.example', now()), ('00000000-0000-0000-0000-0000000000b1', 'admin@i.example', now());
update public.profiles set full_name = initcap(split_part((select email from auth.users u where u.id = profiles.id), '@', 1)) where id::text like '00000000-0000-0000-0000-0000000000%';
create function pg_temp.org() returns uuid language sql stable as $$ select current_setting('t.g')::uuid $$;
create function pg_temp.g(p text) returns uuid language sql stable as $$ select current_setting('t.' || p)::uuid $$;
create function pg_temp.who(p text) returns void language sql as $$ select set_config('request.jwt.claims', format('{"sub":"00000000-0000-0000-0000-0000000000%s"}', p), true) $$;
create function pg_temp.val(p_list text, p_key text) returns uuid language sql stable security definer as $$
  select v.id from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = current_setting('t.g')::uuid and l.key = p_list and v.key = p_key $$;
create function pg_temp.fees() returns text language sql stable security definer as $$
  select format('%s %s %s', count(*), coalesce(sum(e.amount), 0), coalesce(min(c.label), '-')) from public.finance_entries e join public.finance_categories c on c.id = e.category_id where e.organization_id = current_setting('t.g')::uuid and e.origin = 'fee' $$;
create function pg_temp.member(p text) returns uuid language sql stable security definer as $$ select id from public.organization_members where organization_id = current_setting('t.g')::uuid and user_id = ('00000000-0000-0000-0000-0000000000' || p)::uuid $$;
create function pg_temp.fy() returns date language sql stable security definer as $$ select app.year_start(current_setting('t.g')::uuid, app.today()) $$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.who('b1');
select set_config('t.i', public.create_organization('Org I', 'I', 'org-i-test')::text, true);
select pg_temp.who('a1');
select set_config('t.g', public.create_organization('Org G', 'G', 'org-g-test')::text, true);
select set_config('t.ho', (select id::text from public.branches where organization_id = pg_temp.org()), true);
insert into public.invitations (organization_id, email, role_id, modules, main_branch_id, token_hash)
  select pg_temp.org(), 'officer@g.example', id, array['governance'], pg_temp.g('ho'), encode(sha256(convert_to('g-2', 'UTF8')), 'hex') from public.roles where organization_id = pg_temp.org() and key = 'governance_officer';
insert into public.invitations (organization_id, email, role_id, modules, main_branch_id, token_hash)
  select pg_temp.org(), 'field@g.example', id, array['program'], pg_temp.g('ho'), encode(sha256(convert_to('g-3', 'UTF8')), 'hex') from public.roles where organization_id = pg_temp.org() and key = 'field_worker';
select pg_temp.who('a2'); select public.accept_invitation('g-2');
select pg_temp.who('a3'); select public.accept_invitation('g-3');
select pg_temp.who('a2');

-- ---------- board ----------
select is((select count(*)::int from public.governance_settings), 1, 'the settings are there from the start');
select lives_ok($$ insert into public.board_members (organization_id, name, role_id, starts_on, is_signatory)
  select pg_temp.org(), n, pg_temp.val('board_role', r), app.today() - 700, r = 'treasurer' from (values ('Asha', 'chairperson'), ('Bina', 'secretary'), ('Chand', 'treasurer'), ('Dev', 'trustee'), ('Esha', 'trustee'), ('Farid', 'member'), ('Gita', 'member')) x (n, r) $$, 'the officer adds seven people');
insert into public.board_members (organization_id, name, role_id, starts_on, ends_on) values (pg_temp.org(), 'Old Hari', pg_temp.val('board_role', 'member'), app.today() - 900, app.today() - 100);
select set_config('t.' || lower(split_part(name, ' ', 1)), id::text, true) from public.board_members;
select throws_ok($$ insert into public.board_members (organization_id, name, role_id, starts_on, ends_on) values (pg_temp.org(), 'Wrong', pg_temp.val('board_role', 'member'), app.today(), app.today() - 1) $$, '23514', null, 'a term does not end before it starts');
select throws_ok($$ insert into public.board_members (organization_id, name, role_id, starts_on) values (pg_temp.org(), 'Wrong', pg_temp.val('membership_type', 'life'), app.today()) $$, 'P0001', 'Choose from the list', 'the role is from the list');
select throws_ok($$ insert into public.board_members (organization_id, name, role_id, starts_on, photo_file_id) values (pg_temp.org(), 'Wrong', pg_temp.val('board_role', 'member'), app.today(), gen_random_uuid()) $$, 'P0001', 'Upload it again', 'the photo must exist');
select lives_ok($$ insert into public.board_member_ids (board_member_id, organization_id, pan_encrypted, pan_last4, aadhaar_last4) values (pg_temp.g('asha'), pg_temp.org(), 'secret', '234F', '1234') $$, 'ID numbers are kept apart');
select throws_ok($$ insert into public.board_member_ids (board_member_id, organization_id, aadhaar_last4) values (pg_temp.g('bina'), pg_temp.org(), '123412341234') $$, '23514', null, 'never a whole Aadhaar number');

-- ---------- members and fees ----------
select lives_ok($$ insert into public.association_members (organization_id, name, type_id, joined_on, fee) values (pg_temp.org(), 'Yearly One', pg_temp.val('membership_type', 'annual'), app.today() - 800, 500),
  (pg_temp.org(), 'Life Two', pg_temp.val('membership_type', 'life'), app.today() - 800, 5000), (pg_temp.org(), 'Honorary Three', pg_temp.val('membership_type', 'honorary'), app.today() - 3, 300) $$, 'three members');
select is((select string_agg(number || ' ' || fee_status || ' ' || fee::int, ', ' order by number) from public.members_with_fees(pg_temp.org())), 'M-001 due 500, M-002 due 5000, M-003 none 0', 'numbers, and whose fee is due');
select set_config('t.y1', (select id::text from public.association_members where number = 'M-001'), true), set_config('t.l2', (select id::text from public.association_members where number = 'M-002'), true);
select throws_ok($$ insert into public.membership_payments (organization_id, member_id, year_start, amount, paid_on) values (pg_temp.org(), pg_temp.g('y1'), pg_temp.fy(), 1, app.today()) $$, '42501', null, 'a fee cannot be written directly');
select set_config('t.bank', (select id::text from public.fee_accounts(pg_temp.org()) where name = 'Bank Account'), true);
select throws_ok($$ select public.record_membership_fee(pg_temp.g('y1'), pg_temp.fy(), 500, app.today() + 1, pg_temp.g('bank'), null) $$, 'P0001', 'The date is in the future', 'no fee from tomorrow');
select throws_ok($$ select public.record_membership_fee(pg_temp.g('y1'), pg_temp.fy() + 1, 500, app.today(), pg_temp.g('bank'), null) $$, '22023', null, 'the year is a financial year');
select throws_ok($$ select public.record_membership_fee(pg_temp.g('y1'), pg_temp.fy(), 500, app.today(), null, null) $$, 'P0001', 'Choose an account', 'the account is needed');
select set_config('t.p1', public.record_membership_fee(pg_temp.g('y1'), pg_temp.fy(), 500, app.today(), pg_temp.g('bank'), 'UPI 1')::text, true);
select is(pg_temp.fees(), '1 500.00 Membership Fee', 'the fee is income in Finance');
select throws_ok($$ select public.record_membership_fee(pg_temp.g('y1'), pg_temp.fy(), 500, app.today(), pg_temp.g('bank'), null) $$, 'P0001', 'It is already recorded', 'once a year');
select lives_ok($$ select public.record_membership_fee(pg_temp.g('l2'), (pg_temp.fy() - interval '2 years')::date, 5000, app.today() - 600, pg_temp.g('bank'), null) $$, 'the life member paid long ago');
select is((select string_agg(fee_status, ' ' order by number) from public.members_with_fees(pg_temp.org())), 'paid paid none', 'and owes nothing now');
select lives_ok($$ select public.undo_membership_fee(pg_temp.g('p1')) $$, 'a mistake is taken back');
select is(pg_temp.fees(), '1 5000.00 Membership Fee', 'in Finance too');

-- ---------- meetings ----------
insert into public.meetings (organization_id, type_id, title, meets_on, starts_at, venue, chair_id, secretary_id, agenda) values
  (pg_temp.org(), pg_temp.val('meeting_type', 'board'), 'Autumn board', app.today() - 10, '11:00', 'Office', pg_temp.g('asha'), pg_temp.g('bina'), array['Budget', 'Policies']),
  (pg_temp.org(), pg_temp.val('meeting_type', 'board'), 'Winter board', app.today() + 10, '11:00', 'Office', null, null, array['Accounts']),
  (pg_temp.org(), pg_temp.val('meeting_type', 'annual_general'), 'General meeting', app.today() - 5, '10:00', 'Hall', null, null, array['Report']);
select set_config('t.m1', (select id::text from public.meetings where title = 'Autumn board'), true), set_config('t.m2', (select id::text from public.meetings where title = 'Winter board'), true), set_config('t.m3', (select id::text from public.meetings where title = 'General meeting'), true);
select throws_ok($$ update public.meetings set secretary_id = chair_id where id = pg_temp.g('m1') $$, 'P0001', 'Two different people', 'chair and secretary differ');
select throws_ok($$ update public.meetings set agenda = array['  '] where id = pg_temp.g('m1') $$, 'P0001', 'Agenda', 'no empty agenda line');
select throws_ok($$ update public.meetings set signed_at = now() where id = pg_temp.g('m1') $$, '42501', null, 'nobody signs by hand');
select throws_ok($$ update public.meetings set minutes = 'Text' where id = pg_temp.g('m2') $$, 'P0001', 'It has not happened yet', 'no minutes before the day');
select throws_ok($$ select public.set_attendance(pg_temp.g('m2'), array[pg_temp.g('asha')], null) $$, 'P0001', 'It has not happened yet', 'nobody is present before the day');
select is((select string_agg(name, ' ' order by name) from public.meeting_people(pg_temp.g('m1'))), 'Asha Bina Chand Dev Esha Farid Gita', 'the board of that day is expected, not a former member');
select is((select count(*)::int from public.meeting_people(pg_temp.g('m3'))), 2, 'a general meeting is for the members of that day');
select throws_ok($$ select public.set_attendance(pg_temp.g('m1'), array[pg_temp.g('old')], null) $$, '22023', null, 'a former member cannot be present');
select throws_ok($$ select public.set_attendance(pg_temp.g('m3'), array[pg_temp.g('asha')], null) $$, '22023', null, 'nor a board member as a member');
select lives_ok($$ select public.set_attendance(pg_temp.g('m1'), array[pg_temp.g('asha'), pg_temp.g('bina')], null) $$, 'two are present');
select is((select status from public.meetings where id = pg_temp.g('m1')), 'held', 'so it was held');
select is((select format('%s %s %s', needed, present, expected) from public.meeting_quorum(pg_temp.g('m1'))), '3 2 7', 'three of seven are needed');
select throws_ok($$ update public.meetings set status = 'cancelled' where id = pg_temp.g('m1') $$, 'P0001', 'It took place', 'a meeting with people is not cancelled');
select throws_ok($$ update public.meetings set type_id = pg_temp.val('meeting_type', 'annual_general') where id = pg_temp.g('m1') $$, 'P0001', 'People are marked', 'nor made into another kind');

-- ---------- resolutions ----------
create function pg_temp.res(p_meeting uuid, p_by uuid, p_second uuid, p_for int, p_against int, p_out int) returns void language sql as $$
  insert into public.resolutions (organization_id, resolution_text, decided_on, meeting_id, proposed_by, seconded_by, votes_for, votes_against, abstained) values (pg_temp.org(), 'Resolved to open a new centre', app.today() - 1, p_meeting, p_by, p_second, p_for, p_against, p_out) $$;
select throws_ok($$ select pg_temp.res(pg_temp.g('m1'), pg_temp.g('asha'), pg_temp.g('asha'), 2, 0, 0) $$, 'P0001', 'Two different people', 'nobody seconds their own proposal');
select throws_ok($$ select pg_temp.res(pg_temp.g('m1'), pg_temp.g('asha'), pg_temp.g('bina'), 2, 1, 0) $$, 'P0001', 'More votes than people', 'two people have two votes');
select throws_ok($$ select pg_temp.res(pg_temp.g('m1'), pg_temp.g('asha'), pg_temp.g('bina'), 0, 0, 2) $$, 'P0001', 'Enter the votes', 'someone must vote');
select throws_ok($$ select pg_temp.res(pg_temp.g('m2'), pg_temp.g('asha'), pg_temp.g('bina'), 2, 0, 0) $$, 'P0001', 'It has not happened yet', 'no decision before the meeting');
select throws_ok($$ select pg_temp.res(null, pg_temp.g('asha'), pg_temp.g('bina'), 8, 0, 0) $$, 'P0001', 'More votes than people', 'without a meeting the whole board may vote');
select lives_ok($$ select pg_temp.res(pg_temp.g('m1'), pg_temp.g('asha'), pg_temp.g('bina'), 2, 0, 0) $$, 'a decision of the meeting');
select set_config('t.r1', (select id::text from public.resolutions), true);
select is((select passed and number ~ '^R/\d{4}/01$' and decided_on = app.today() - 10 from public.resolutions where id = pg_temp.g('r1')), true, 'it passed, has a number and the date of the meeting');
select lives_ok($$ select pg_temp.res(null, pg_temp.g('chand'), pg_temp.g('dev'), 3, 3, 1) $$, 'a decision by letter');
select is((select passed from public.resolutions where meeting_id is null), false, 'with equal votes it fails');
select throws_ok($$ update public.resolutions set follow_up_due = app.today() + 5 where id = pg_temp.g('r1') $$, 'P0001', 'Choose who does it', 'a follow-up needs a person');
delete from public.resolutions where meeting_id is null;
select is((select count(*)::int from public.resolutions where meeting_id is null), 1, 'a decision without a meeting is not deleted');

-- ---------- signing ----------
select throws_ok($$ select public.sign_minutes(pg_temp.g('m1')) $$, '42501', null, 'the officer does not sign');
select pg_temp.who('a1');
select throws_ok($$ select public.sign_minutes(pg_temp.g('m1')) $$, 'P0001', 'Write the minutes first', 'no minutes, no signature');
update public.meetings set minutes = 'We met and decided.' where id = pg_temp.g('m1');
select throws_ok($$ select public.sign_minutes(pg_temp.g('m1')) $$, 'P0001', 'Too few people', 'nor without a quorum');
select public.set_attendance(pg_temp.g('m1'), array[pg_temp.g('asha'), pg_temp.g('bina'), pg_temp.g('chand')], null);
select lives_ok($$ select public.sign_minutes(pg_temp.g('m1')) $$, 'three people are enough');
select is((select format('%s, %s, %s present, %s', signed_facts ->> 'chair', signed_facts ->> 'signed_by', jsonb_array_length(signed_facts -> 'present'), signed_facts #>> '{resolutions,0,proposed}') from public.meetings where id = pg_temp.g('m1')), 'Asha, Admin, 3 present, Asha', 'the names are kept as they were');
select throws_ok($$ update public.meetings set minutes = 'Something else' where id = pg_temp.g('m1') $$, 'P0001', 'The minutes are signed', 'signed minutes do not change');
select throws_ok($$ update public.meetings set title = 'Other' where id = pg_temp.g('m1') $$, 'P0001', 'The minutes are signed', 'nor anything else of the meeting');
select throws_ok($$ select public.set_attendance(pg_temp.g('m1'), array[pg_temp.g('asha')], null) $$, 'P0001', 'The minutes are signed', 'nor who was there');
select throws_ok($$ delete from public.meeting_attendees where meeting_id = pg_temp.g('m1') $$, 'P0001', 'The minutes are signed', 'not directly either');
select throws_ok($$ update public.resolutions set votes_for = 1 where id = pg_temp.g('r1') $$, 'P0001', 'The minutes are signed', 'nor its decisions');
select throws_ok($$ delete from public.resolutions where id = pg_temp.g('r1') $$, 'P0001', 'The minutes are signed', 'they are not deleted');
select throws_ok($$ select pg_temp.res(pg_temp.g('m1'), pg_temp.g('asha'), pg_temp.g('bina'), 2, 0, 0) $$, 'P0001', 'The minutes are signed', 'and none is added');
select throws_ok($$ select public.sign_minutes(pg_temp.g('m1')) $$, 'P0001', 'The minutes are signed', 'and it is signed once');
select lives_ok($$ update public.resolutions set follow_up_by = pg_temp.member('a2'), follow_up_due = app.today() + 5, follow_up_done_on = app.today() where id = pg_temp.g('r1') $$, 'but the follow-up goes on');
reset role;
select throws_ok($$ update public.meetings set minutes = 'By the server' where id = pg_temp.g('m1') $$, 'P0001', 'The minutes are signed', 'the lock holds for the server as well');
select throws_ok($$ delete from public.meetings where id = pg_temp.g('m1') $$, 'P0001', 'The minutes are signed', 'also against deleting');
set local role authenticated;
select pg_temp.who('a2');
select lives_ok($$ select public.set_attendance(pg_temp.g('m3'), null, array[pg_temp.g('y1'), pg_temp.g('l2')]) $$, 'members are present in the general meeting');
select lives_ok($$ insert into public.resolutions (organization_id, resolution_text, decided_on, meeting_id, votes_for) values (pg_temp.org(), 'The report is accepted', app.today(), pg_temp.g('m3'), 2) $$, 'where a decision needs no board member');
select lives_ok($$ update public.meetings set meets_on = app.today() - 6 where id = pg_temp.g('m3') $$, 'a wrong date is corrected');
select is((select decided_on from public.resolutions where meeting_id = pg_temp.g('m3')), app.today() - 6, 'with its decisions');

-- ---------- policies ----------
insert into public.policies (organization_id, title, category_id, version, review_on, applies_to, collect_declarations) values
  (pg_temp.org(), 'Sexual Harassment Policy', pg_temp.val('policy_category', 'people'), '1.0', app.today() - 5, 'everyone', true), (pg_temp.org(), 'Board Rules', pg_temp.val('policy_category', 'governance'), '1.0', app.today() + 300, 'board', true);
select set_config('t.posh', (select id::text from public.policies where title like 'Sexual%'), true), set_config('t.rules', (select id::text from public.policies where title = 'Board Rules'), true);
select throws_ok($$ update public.policies set approved_on = app.today(), review_on = app.today() - 1 where id = pg_temp.g('posh') $$, 'P0001', 'Too early', 'the review comes after the approval');
select is((select string_agg(accepted || ' of ' || expected, ', ' order by expected) from public.policy_counts(pg_temp.org())), '0 of 7, 0 of 10', 'the board of today and three users');
select lives_ok($$ select public.set_declarations(pg_temp.g('posh'), array[pg_temp.g('asha'), pg_temp.g('bina')], app.today()) $$, 'two board members have signed');
select public.set_declarations(pg_temp.g('posh'), array[pg_temp.g('bina')], app.today());
select is((select string_agg(name, ' ') from public.policy_people(pg_temp.org(), pg_temp.g('posh')) where accepted_on is not null), 'Bina', 'a wrong tick is taken out');
select throws_ok($$ insert into public.policy_acceptances (organization_id, policy_id, version, member_id) values (pg_temp.org(), pg_temp.g('posh'), '1.0', pg_temp.member('a3')) $$, '42501', null, 'nobody signs for someone else');
select pg_temp.who('a3');
select is((select string_agg(title, ',') from public.my_policies(pg_temp.org())), 'Sexual Harassment Policy', 'a field worker sees what is for staff');
select is((select count(*)::int from public.policies), 1, 'and nothing else');
select throws_ok($$ select public.accept_policy(pg_temp.g('posh'), '0.9') $$, 'P0001', 'There is a new version', 'only the version on the screen');
select lives_ok($$ select public.accept_policy(pg_temp.g('posh'), '1.0') $$, 'and accepts it');
select throws_ok($$ select public.accept_policy(pg_temp.g('rules'), '1.0') $$, '42501', null, 'but not one for the board');
select is((select count(*)::int from public.meetings) + (select count(*)::int from public.board_members) + (select count(*)::int from public.compliance_filings) + (select count(*)::int from public.readiness(pg_temp.org())), 0, 'the rest is not for a field worker');
select throws_ok($$ select public.set_declarations(pg_temp.g('posh'), null, app.today()) $$, '42501', null, 'who records no declarations');
reset role;
insert into public.files (id, organization_id, storage_key, name, mime, size_bytes, status, uploaded_by) values ('40000000-0000-4000-8000-000000000001', pg_temp.org(), 'g/x.pdf', 'x.pdf', 'application/pdf', 10, 'ready', '00000000-0000-0000-0000-0000000000a2');
set local role authenticated;
select pg_temp.who('a2');
select throws_ok($$ update public.policies set summary = 'Another text' where id = pg_temp.g('posh') $$, 'P0001', 'A new text needs a new version', 'without a file, the summary is what people accepted');
select throws_ok($$ update public.policies set file_id = '40000000-0000-4000-8000-000000000001' where id = pg_temp.g('posh') $$, 'P0001', 'A new text needs a new version', 'an accepted text is not replaced quietly');
select lives_ok($$ update public.policies set file_id = '40000000-0000-4000-8000-000000000001', version = '2.0' where id = pg_temp.g('posh') $$, 'with a new version it is');
select is((select accepted from public.policy_counts(pg_temp.org()) where policy_id = pg_temp.g('posh')), 0::bigint, 'and everyone accepts again');
select pg_temp.who('a3');
select ok(public.can_open_file('40000000-0000-4000-8000-000000000001'), 'staff can open the policy');

-- ---------- registrations and filings ----------
select pg_temp.who('a2');
insert into public.registrations (organization_id, type_id, number, valid_from, valid_to) values (pg_temp.org(), pg_temp.val('registration_type', '12a'), 'A-1', app.today() - 1800, app.today() + 20), (pg_temp.org(), pg_temp.val('registration_type', '80g'), 'G-1', app.today() - 1800, app.today() - 20),
  (pg_temp.org(), pg_temp.val('registration_type', '80g'), 'G-2', app.today() - 19, app.today() + 1000), (pg_temp.org(), pg_temp.val('registration_type', 'pan'), 'P-1', app.today() - 1800, null);
insert into public.compliance_filings (organization_id, type_id, period, due_on, owner_id) values (pg_temp.org(), pg_temp.val('filing_type', 'itr7'), '2025-26', app.today() - 3, pg_temp.member('a2')), (pg_temp.org(), pg_temp.val('filing_type', 'tds'), 'Q3', app.today() + 6, pg_temp.member('a2')), (pg_temp.org(), pg_temp.val('filing_type', 'fc4'), '2025-26', app.today() + 90, pg_temp.member('a2'));
select throws_ok($$ insert into public.compliance_filings (organization_id, type_id, period, due_on, owner_id) values (pg_temp.org(), pg_temp.val('filing_type', 'itr7'), '2025-26', app.today(), pg_temp.member('a2')) $$, '23505', null, 'one filing for each period');
select throws_ok($$ update public.compliance_filings set status = 'filed' where period = 'Q3' $$, 'P0001', 'Enter the date', 'filed needs the date');
select is((select string_agg(key || ' ' || n, ', ' order by key) from public.governance_numbers(pg_temp.org())), 'board 7, fees 1, overdue 1, policies 1, resolutions 3', 'an overdue filing shows on the overview');
select throws_ok($$ select * from public.compliance_due() $$, '42501', null, 'the list of reminders is for the daily job');
reset role;
select is((select string_agg(name || ' ' || stage, ', ' order by due_on, name) from public.compliance_due(pg_temp.org())), 'Sexual Harassment Policy late, Income tax return (ITR-7) late0, TDS return d7, 12A d30', 'what to remind of today, without the renewed 80G');
insert into public.compliance_reminders (organization_id, kind, record_id, due_on, stage) select organization_id, kind, record_id, due_on, stage from public.compliance_due(pg_temp.org());
select is((select count(*)::int from public.compliance_due(pg_temp.org())), 0, 'nobody is reminded twice');
set local role authenticated;
select throws_ok($$ select count(*) from public.compliance_reminders $$, '42501', null, 'the memory of the job is not shown');
select lives_ok($$ update public.compliance_filings set status = 'filed', filed_on = app.today(), acknowledgement = 'ACK 1' where period = '2025-26' and due_on < app.today() $$, 'the return is filed');
delete from public.compliance_filings where status = 'filed';
select is((select count(*)::int from public.compliance_filings), 3, 'and stays on record');

-- ---------- readiness ----------
select is((select count(*)::int from public.readiness(pg_temp.org())), 29, 'the list of papers is there');
select is((select string_agg(label, ', ') from public.readiness(pg_temp.org()) where auto), '12A registration, 80G approval, PAN card, List of board members or trustees, Minutes of the last year, Sexual harassment policy', 'the app answers what it knows');
update public.readiness_items set answer = 'partly', note = 'One year is missing' where label like 'Audited accounts%';
update public.readiness_items set answer = 'no' where label = 'PAN card';
select is((select string_agg(result, ' ' order by label) from public.readiness(pg_temp.org()) where label like 'Audited accounts%' or label = 'PAN card'), 'partly no', 'a person decides over the app');
select lives_ok($$ insert into public.readiness_items (organization_id, section, label) values (pg_temp.org(), 'work', 'Case studies') $$, 'an own paper is added');
update public.governance_settings set board_quorum_percent = 90;
select is((select board_quorum_percent::int from public.governance_settings where organization_id = pg_temp.org()), 33, 'the officer does not change the quorum');

-- ---------- another NGO, and the end ----------
select pg_temp.who('b1');
select is((select count(*)::int from public.board_members) + (select count(*)::int from public.meetings) + (select count(*)::int from public.resolutions) + (select count(*)::int from public.policies) + (select count(*)::int from public.registrations) + (select count(*)::int from public.compliance_filings) + (select count(*)::int from public.board_member_ids), 0, 'another NGO sees nothing');
select is((select count(*)::int from public.readiness(pg_temp.org())) + (select count(*)::int from public.policy_people(pg_temp.org())) + (select count(*)::int from public.my_policies(pg_temp.org())) + (select count(*)::int from public.fee_accounts(pg_temp.org())) + (select count(*)::int from public.meeting_people(pg_temp.g('m1'))), 0, 'in no other way');
select throws_ok($$ select public.sign_minutes(pg_temp.g('m3')) $$, '42501', null, 'and signs nothing');
reset role;
select lives_ok($$ delete from public.organizations where id = pg_temp.org() $$, 'a whole NGO can still be removed, with its signed minutes');

select * from finish();
rollback;
