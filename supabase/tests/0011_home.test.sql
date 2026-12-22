-- Home, the dashboard of all modules and search (migration 0047).
-- Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(36);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@h.example', now()), ('00000000-0000-0000-0000-0000000000a2', 'field@h.example', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'accounts@h.example', now()), ('00000000-0000-0000-0000-0000000000b1', 'admin@k.example', now());
create function pg_temp.org() returns uuid language sql stable as $$ select current_setting('t.h')::uuid $$;
create function pg_temp.g(p text) returns uuid language sql stable as $$ select current_setting('t.' || p)::uuid $$;
create function pg_temp.who(p text) returns void language sql as $$ select set_config('request.jwt.claims', format('{"sub":"00000000-0000-0000-0000-0000000000%s"}', p), true) $$;
create function pg_temp.val(p_list text, p_key text default null) returns uuid language sql stable security definer as $$
  select v.id from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = current_setting('t.h')::uuid and l.key = p_list and (p_key is null or v.key = p_key) order by v.sort, v.label limit 1 $$;
create function pg_temp.impact() returns text language sql stable as $$ select string_agg(key || ' ' || n, ', ' order by key) from public.impact_totals(current_setting('t.h')::uuid) $$;
create function pg_temp.now() returns text language sql stable as $$ select string_agg(key || ' ' || n, ', ' order by key) from public.program_now(current_setting('t.h')::uuid) $$;
create function pg_temp.work(p_from date, p_to date) returns text language sql stable as $$ select string_agg(key || ' ' || n, ', ' order by key) from public.work_numbers(current_setting('t.h')::uuid, p_from, p_to) $$;
create function pg_temp.kinds() returns text[] language sql immutable as $$ select array['beneficiary','program','batch','camp','external','recruiter','opportunity','donor','receipt','entry','claim','employee','volunteer','post','story','meeting','resolution','board','member','policy'] $$;
create function pg_temp.find(p text, p_kinds text[] default null) returns text language sql stable as $$
  select string_agg(kind || ':' || title, ', ' order by kind, title) from public.search_everywhere(current_setting('t.h')::uuid, p, coalesce(p_kinds, pg_temp.kinds())) $$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.who('b1');
select set_config('t.k', public.create_organization('Org K', 'K', 'org-k-test')::text, true);
select pg_temp.who('a1');
select set_config('t.h', public.create_organization('Org H', 'H', 'org-h-test')::text, true);
insert into public.branches (organization_id, name, code) values (pg_temp.org(), 'Barhi', 'BRH');
select set_config('t.ho', (select id::text from public.branches where organization_id = pg_temp.org() and code = 'HO'), true), set_config('t.brh', (select id::text from public.branches where organization_id = pg_temp.org() and code = 'BRH'), true);
insert into public.invitations (organization_id, email, role_id, modules, main_branch_id, token_hash)
  select pg_temp.org(), x.email, (select id from public.roles where organization_id = pg_temp.org() and key = x.role), x.modules, pg_temp.g('ho'), encode(sha256(convert_to(x.token, 'UTF8')), 'hex')
    from (values ('field@h.example', 'field_worker', array['program'], 'h-2'), ('accounts@h.example', 'accountant', array['finance'], 'h-3')) x (email, role, modules, token);
select pg_temp.who('a2'); select public.accept_invitation('h-2');
select pg_temp.who('a3'); select public.accept_invitation('h-3');
select pg_temp.who('a1');

select is(pg_temp.impact(), 'beneficiaries 0, programs 0, services 0', 'a new NGO starts at zero');

-- ---------- records in every module, all with the word Sagar ----------
insert into public.beneficiaries (organization_id, type_id, name, branch_id, registered_on, phone, data)
  select pg_temp.org(), (select id from public.record_types where organization_id = pg_temp.org() and entity = 'beneficiary' and key = 'individual'), x.name, pg_temp.g(x.branch), x.day::date, x.phone,
    '{"address_first_line":"Main Road","country":"india","state":"jharkhand","district":"Hazaribagh","city_or_taluk":"Barhi","purpose_of_visit":"awareness","date_of_birth":"2015-03-04","gender":"female"}'
    from (values ('Sagar Ho', 'ho', '2026-05-02', '9000000001'), ('Old Sagar', 'ho', '2026-05-03', '9000000002'), ('Sagar Barhi', 'brh', '2026-06-10', '9000000003')) x (name, branch, day, phone);
insert into public.programs (organization_id, name, theme_id, branch_id, manager_id, status_id, starts_on)
  select pg_temp.org(), x.name, pg_temp.val('program_theme'), pg_temp.g('ho'), app.my_member_id(pg_temp.org()), (select v.id from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = pg_temp.org() and l.key = 'program_status' and v.behaviour = x.b order by v.sort limit 1), '2026-04-01'
    from (values ('Sagar schools', 'open'), ('Closed ponds', 'closed')) x (name, b);
insert into public.departments (organization_id, name) values (pg_temp.org(), 'Health');
insert into public.services (organization_id, code, name, department_id, type_id) values (pg_temp.org(), 'EYE', 'Eye check-up', (select id from public.departments where organization_id = pg_temp.org() and name = 'Health'), pg_temp.val('service_type'));
insert into public.service_providers (organization_id, code, name) values (pg_temp.org(), 'DR1', 'Dr. Test');
insert into public.service_deliveries (organization_id, service_id, provider_id, branch_id, beneficiary_id, starts_on, ends_on)
  select pg_temp.org(), (select id from public.services where code = 'EYE'), (select id from public.service_providers where code = 'DR1'), b.branch_id, b.id, '2026-06-11', '2026-06-11' from public.beneficiaries b where name in ('Sagar Ho', 'Sagar Barhi');
insert into public.service_schedules (organization_id, service_id, provider_id, branch_id, beneficiary_id, scheduled_on)
  select pg_temp.org(), (select id from public.services where code = 'EYE'), (select id from public.service_providers where code = 'DR1'), b.branch_id, b.id, app.today() + x.d
    from public.beneficiaries b, (values (-2), (0), (5)) x (d) where b.name in ('Sagar Ho', 'Sagar Barhi');
insert into public.donors (organization_id, type_id, name, registered_on, status_id, tax_status_id, email, data) values
  (pg_temp.org(), (select id from public.record_types where organization_id = pg_temp.org() and entity = 'donor' and key = 'individual'), 'Sagar Donor', '2026-05-20', pg_temp.val('donor_status', 'active'), pg_temp.val('donor_tax_status', 'local'), 'sd@example.org', '{"title":"ms","country":"india","city_or_taluk":"Ranchi","address_first_line":"Main Road","date_of_birth":"1990-01-02"}');
insert into public.donations (organization_id, donor_id, donated_on, currency, amount, exchange_rate, method_id, reference, plan_id, category_id, status_id)
  select pg_temp.org(), d.id, app.today() - 1, 'INR', 500, 1, pg_temp.val('payment_method', 'upi'), 'REF1', pg_temp.val('donation_plan', 'general'), pg_temp.val('donation_category', 'donation'), pg_temp.val('donation_status', s) from public.donors d, (values ('received'), ('pending')) x (s) where pg_temp.val('donation_status', s) is not null;
insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, party, amount, narration)
  select pg_temp.org(), 'expense', app.today(), (select id from public.finance_categories where organization_id = pg_temp.org() and kind = 'expense' order by label limit 1), (select id from public.payment_sources where organization_id = pg_temp.org() order by label limit 1), x.party, 10, x.what
    from (values ('Sagar Traders', 'Chalk'), ('100% Paper', 'Paper'), ('100 Pens', 'Pens')) x (party, what);
insert into public.meetings (organization_id, type_id, title, meets_on, starts_at, held_as, venue, agenda) values (pg_temp.org(), pg_temp.val('meeting_type'), 'Sagar board meeting', app.today() + 3, '11:00', 'in_person', 'Office', array['Accounts of the year']);
insert into public.board_members (organization_id, name, role_id, starts_on, ends_on) values (pg_temp.org(), 'Sagar Chair', pg_temp.val('board_role', 'chairperson'), app.today() - 700, null), (pg_temp.org(), 'Sagar Past', pg_temp.val('board_role', 'member'), app.today() - 900, app.today() - 100);
insert into public.association_members (organization_id, name, type_id, joined_on, fee) values (pg_temp.org(), 'Sagar Member', pg_temp.val('membership_type', 'life'), app.today() - 10, 100);
insert into public.policies (organization_id, title, category_id, version, review_on, applies_to, collect_declarations, summary) values (pg_temp.org(), 'Sagar safety policy', pg_temp.val('policy_category'), '1.0', app.today() + 100, 'everyone', false, 'Safe at work.');

-- ---------- the numbers ----------
select is(pg_temp.impact(), 'beneficiaries 3, programs 1, services 2', 'everything is counted, but not a closed program');
select is(pg_temp.now(), 'beneficiaries 3, late 2, upcoming 4', 'services of today are still coming, those before today are late');
select is((select n::int from public.program_now(pg_temp.org()) where key = 'late'), (select count(*)::int from public.service_schedules where organization_id = pg_temp.org() and status = 'scheduled' and scheduled_on <= app.today() - 1), 'late is what the list until yesterday shows');
select is(pg_temp.work('2026-05-01', '2026-05-31'), 'donations 0, donors 1, meetings 0, photos 0, resolutions 0, volunteers 0', 'only the period is counted');
select is((select n::int from public.work_numbers(pg_temp.org(), app.today() - 7, app.today() + 7) where key = 'donations'), (select count(*)::int from public.donations where organization_id = pg_temp.org()), 'all donations of the list, also the ones still waiting');
select is((select n::int from public.work_numbers(pg_temp.org(), app.today() + 3, app.today() + 3) where key = 'meetings'), 1, 'the first and the last day count too');
select is((select n::int from public.work_numbers(pg_temp.org(), app.today() + 4, app.today() + 9) where key = 'meetings'), 0, 'the day before does not');

-- ---------- search ----------
select is(pg_temp.find('sagar'), 'beneficiary:Old Sagar, beneficiary:Sagar Barhi, beneficiary:Sagar Ho, board:Sagar Chair, donor:Sagar Donor, entry:Sagar Donor, entry:Sagar Traders, meeting:Sagar board meeting, member:Sagar Member, policy:Sagar safety policy, program:Sagar schools', 'every module is searched, capital letters do not matter, a past board member is left out');
select is((select string_agg(title, ',') from public.search_everywhere(pg_temp.org(), 'Sagar', array['beneficiary'], 2)), 'Sagar Barhi,Sagar Ho', 'names that start with the words come first, and the limit holds');
select is(pg_temp.find('sagar', array['donor']), 'donor:Sagar Donor', 'only the kinds that were asked for');
select is(pg_temp.find('sagar', array[]::text[]), null, 'no kinds, no results');
select is(pg_temp.find('s'), null, 'one letter is too little');
select is(pg_temp.find('  sagar traders '), 'entry:Sagar Traders', 'spaces around the words do not matter');
select is(pg_temp.find('100%'), 'entry:100% Paper', 'a percent sign is only a percent sign');
select is(pg_temp.find('__'), null, 'and so is an underscore');
select is(pg_temp.find('\\'), null, 'and a backslash');
select is(pg_temp.find('9000000003'), 'beneficiary:Sagar Barhi', 'a phone number finds the person');
select is((select title from public.search_everywhere(pg_temp.org(), (select file_no from public.donors where name = 'Sagar Donor'), array['donor'])), 'Sagar Donor', 'and so does a file number');
select is((select target from public.search_everywhere(pg_temp.org(), 'sagar member', array['member'])), (select number from public.association_members where name = 'Sagar Member'), 'a member is found in the list by number');
select is((select detail from public.search_everywhere(pg_temp.org(), 'sagar traders', array['entry'])), app.today()::text, 'an entry shows its day');
select lives_ok($$ update public.beneficiaries set trashed_at = now() where name = 'Old Sagar' $$, 'one goes to the trash');
select is(pg_temp.find('old sagar'), null, 'then it is not found');
select is(pg_temp.impact(), 'beneficiaries 2, programs 1, services 2', 'and not counted');

-- ---------- a field worker of one branch ----------
select pg_temp.who('a2');
select is(pg_temp.impact(), 'beneficiaries 2, programs 1, services 2', 'the totals of the NGO are for everyone in it');
select is(pg_temp.now(), 'beneficiaries 1, late 1, upcoming 2', 'the Program box has only their own branch');
select ok(pg_temp.find('sagar') like 'beneficiary:Sagar Ho%', 'search finds the own branch');
select ok(pg_temp.find('sagar') not like '%Barhi%', 'and nobody of another branch');
select is(pg_temp.find('sagar'), 'beneficiary:Sagar Ho, policy:Sagar safety policy, program:Sagar schools', 'and nothing of other modules, except the policies everyone may read');
select is(pg_temp.work('2026-01-01', '2027-12-31'), 'donations 0, donors 0, meetings 0, photos 0, resolutions 0, volunteers 0', 'nor are other modules counted');

-- ---------- an accountant ----------
select pg_temp.who('a3');
select is(pg_temp.find('sagar', array['entry', 'donor', 'beneficiary', 'meeting']), 'entry:Sagar Donor, entry:Sagar Traders', 'an accountant finds entries only, also the one a donation made');
select is(pg_temp.now(), 'beneficiaries 0, late 0, upcoming 0', 'and no beneficiaries are counted');

-- ---------- another NGO, and nobody ----------
select pg_temp.who('b1');
select is(pg_temp.impact(), null, 'another NGO gets no totals');
select is(pg_temp.find('sagar'), null, 'and finds nothing');
select is(pg_temp.now(), 'beneficiaries 0, late 0, upcoming 0', 'and counts nothing');
reset role;
set local role anon;
select throws_ok($$ select * from public.impact_totals(gen_random_uuid()) $$, '42501', null, 'nobody can ask without signing in');
reset role;
select * from finish();
rollback;
