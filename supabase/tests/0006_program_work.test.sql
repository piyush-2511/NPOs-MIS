-- Program work (migrations 0017 to 0025): services, camps, external programs, goal sheets, placement and the dashboard
-- counts. Who may see and change what, between NGOs, branches and modules. Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(37);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@p.example', now()),
  ('00000000-0000-0000-0000-0000000000a2', 'field@p.example', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'accounts@p.example', now()),
  ('00000000-0000-0000-0000-0000000000b1', 'admin@q.example', now());
update public.profiles set full_name = initcap(split_part((select email from auth.users u where u.id = profiles.id), '@', 1)) where id::text like '00000000-0000-0000-0000-0000000000%';

create function pg_temp.org() returns uuid language sql stable as $$ select current_setting('t.p')::uuid $$;
create function pg_temp.who(p text) returns void language sql as $$ select set_config('request.jwt.claims', format('{"sub":"00000000-0000-0000-0000-0000000000%s"}', p), true) $$;
create function pg_temp.val(p_list text, p_key text default null) returns uuid language sql stable as $$
  select v.id from public.lookup_values v join public.lookup_lists l on l.id = v.list_id
   where l.organization_id = current_setting('t.p')::uuid and l.key = p_list and (p_key is null or v.key = p_key) order by v.sort, v.label limit 1 $$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.who('b1');
select set_config('t.q', public.create_organization('Org Q', 'Q', 'org-q-test')::text, true);
select pg_temp.who('a1');
select set_config('t.p', public.create_organization('Org P', 'P', 'org-p-test')::text, true);
insert into public.branches (organization_id, name, code) values (pg_temp.org(), 'Barhi', 'BRH');
select set_config('t.ho', (select id::text from public.branches where organization_id = pg_temp.org() and code = 'HO'), true);
select set_config('t.brh', (select id::text from public.branches where organization_id = pg_temp.org() and code = 'BRH'), true);
select set_config('t.admin', app.my_member_id(pg_temp.org())::text, true);
select set_config('t.person', (select id::text from public.record_types where organization_id = pg_temp.org() and entity = 'beneficiary' and key = 'individual'), true);
select set_config('t.addr', '{"address_first_line":"Main Road","country":"india","state":"jharkhand","district":"Hazaribagh","city_or_taluk":"Barhi","purpose_of_visit":"awareness"}', true);

-- a field worker in Head Office only, and an accountant without the Program module
insert into public.invitations (organization_id, email, role_id, modules, main_branch_id, token_hash)
  select pg_temp.org(), x.email, (select id from public.roles where organization_id = pg_temp.org() and key = x.role), x.modules, current_setting('t.ho')::uuid, encode(sha256(convert_to(x.token, 'UTF8')), 'hex')
    from (values ('field@p.example', 'field_worker', array['program'], 'p-field'), ('accounts@p.example', 'accountant', array['finance'], 'p-acc')) x (email, role, modules, token);
select pg_temp.who('a2');
select public.accept_invitation('p-field');
select pg_temp.who('a3');
select public.accept_invitation('p-acc');

-- ---------- beneficiaries and services ----------
select pg_temp.who('a1');
insert into public.beneficiaries (organization_id, type_id, name, branch_id, registered_on, data) values
  (pg_temp.org(), current_setting('t.person')::uuid, 'Anjali', current_setting('t.ho')::uuid, '2026-05-02', current_setting('t.addr')::jsonb || '{"date_of_birth":"2015-03-04","gender":"female"}'),
  (pg_temp.org(), current_setting('t.person')::uuid, 'Ravi', current_setting('t.brh')::uuid, '2026-06-10', current_setting('t.addr')::jsonb || '{"date_of_birth":"1990-01-01","gender":"male"}');
select set_config('t.anjali', (select id::text from public.beneficiaries where name = 'Anjali'), true);
select set_config('t.ravi', (select id::text from public.beneficiaries where name = 'Ravi'), true);
insert into public.departments (organization_id, name) values (pg_temp.org(), 'Health');
select set_config('t.dept', (select id::text from public.departments where organization_id = pg_temp.org() and name = 'Health'), true);
select lives_ok($$ insert into public.services (organization_id, code, name, department_id, type_id) values (pg_temp.org(), 'EYE', 'Eye check-up', current_setting('t.dept')::uuid, pg_temp.val('service_type')) $$, 'the admin adds a service to the catalogue');
select throws_ok($$ insert into public.services (organization_id, code, name, department_id, type_id) values (pg_temp.org(), 'X1', 'Wrong list', current_setting('t.dept')::uuid, pg_temp.val('camp_type')) $$, 'P0001', null, 'a camp type is not a service type');
select set_config('t.svc', (select id::text from public.services where code = 'EYE'), true);
insert into public.service_providers (organization_id, code, name) values (pg_temp.org(), 'DR1', 'Dr. Mehta');
select set_config('t.prov', (select id::text from public.service_providers where code = 'DR1'), true);
select lives_ok($$ insert into public.service_deliveries (organization_id, service_id, provider_id, branch_id, beneficiary_id, starts_on, ends_on) values
  (pg_temp.org(), current_setting('t.svc')::uuid, current_setting('t.prov')::uuid, current_setting('t.ho')::uuid, current_setting('t.anjali')::uuid, '2026-05-03', '2026-05-03'),
  (pg_temp.org(), current_setting('t.svc')::uuid, current_setting('t.prov')::uuid, current_setting('t.brh')::uuid, current_setting('t.ravi')::uuid, '2026-06-11', '2026-06-11') $$, 'two services are given');
select throws_ok($$ insert into public.service_deliveries (organization_id, service_id, provider_id, branch_id, starts_on, ends_on) values
  (pg_temp.org(), current_setting('t.svc')::uuid, current_setting('t.prov')::uuid, current_setting('t.ho')::uuid, '2026-05-03', '2026-05-03') $$, null, null, 'a service is given to someone');

-- ---------- the dashboard counts ----------
select is((select n::int from public.program_overview(pg_temp.org(), '2026-04-01', '2027-03-31') where key = 'beneficiaries'), 2, 'the dashboard counts both registrations');
select is((select n::int from public.program_overview(pg_temp.org(), '2026-04-01', '2027-03-31') where key = 'availed'), 2, 'and both services');
select is((select n::int from public.program_overview(pg_temp.org(), '2026-06-01', '2026-06-30') where key = 'availed'), 1, 'only the period asked for');
select is((select sum(n)::int from public.beneficiary_counts(pg_temp.org(), null, '2026-04-01', '2027-03-31') where chart = 'gender'), 2, 'people are counted by gender');
select is((select a from public.beneficiary_counts(pg_temp.org(), null, '2026-04-01', '2027-03-31') where chart = 'age_gender' and b = 'female'), '5_15', 'and by age group');
select is((select sum(n)::int from public.beneficiary_counts(pg_temp.org(), current_setting('t.brh')::uuid, null, null) where chart = 'month'), 1, 'a branch can be picked');
select is((select n::int from public.service_counts(pg_temp.org(), null, null, '2026-04-01', '2027-03-31') where chart = 'service_gender' and b = 'male'), 1, 'services are counted by gender');
select is((select n::int from public.service_counts(pg_temp.org(), null, null, null, null) where chart = 'department'), 2, 'and by department');

-- ---------- camps and external programs ----------
select lives_ok($$ insert into public.camps (organization_id, name, type_id, branch_id, department_id, starts_on, ends_on) values
  (pg_temp.org(), 'Eye camp', pg_temp.val('camp_type'), current_setting('t.ho')::uuid, current_setting('t.dept')::uuid, '2026-07-01', '2026-07-02'),
  (pg_temp.org(), 'Barhi camp', pg_temp.val('camp_type'), current_setting('t.brh')::uuid, null, '2026-07-05', '2026-07-05') $$, 'the admin adds camps in two branches');
select throws_ok($$ insert into public.camps (organization_id, name, type_id, branch_id, starts_on, ends_on) values (pg_temp.org(), 'Bad', pg_temp.val('service_type'), current_setting('t.ho')::uuid, '2026-07-01', '2026-07-01') $$,
  'P0001', null, 'a camp type must come from its own list');
select throws_ok($$ insert into public.camps (organization_id, name, branch_id, starts_on, ends_on) values (pg_temp.org(), 'Backwards', current_setting('t.ho')::uuid, '2026-07-05', '2026-07-01') $$,
  '23514', null, 'a camp cannot end before it starts');
select set_config('t.camp', (select id::text from public.camps where name = 'Eye camp'), true);
select lives_ok($$ insert into public.camp_members (organization_id, camp_id, beneficiary_id) values (pg_temp.org(), current_setting('t.camp')::uuid, current_setting('t.anjali')::uuid) $$, 'a beneficiary joins the camp');
select throws_ok($$ insert into public.camp_members (organization_id, camp_id, beneficiary_id) values (pg_temp.org(), current_setting('t.camp')::uuid, current_setting('t.anjali')::uuid) $$, '23505', null, 'but only once');
select lives_ok($$ insert into public.external_programs (organization_id, name, branch_id, category_id, starts_on, ends_on, contribution_cash) values
  (pg_temp.org(), 'District health fair', current_setting('t.ho')::uuid, pg_temp.val('program_category'), '2026-08-01', '2026-08-01', 500) $$, 'and an external program');
select is((select n::int from public.program_overview(pg_temp.org(), '2026-04-01', '2027-03-31') where key = 'camps'), 2, 'the dashboard counts the camps');

select pg_temp.who('a2');
select is((select array_agg(name) from public.camps), array['Eye camp'], 'the field worker sees only the camp of their branch');
select lives_ok($$ update public.camps set funder = 'Rotary' where id = current_setting('t.camp')::uuid $$, 'and may change it');
select throws_ok($$ insert into public.camps (organization_id, name, branch_id, starts_on, ends_on) values (pg_temp.org(), 'Not mine', current_setting('t.brh')::uuid, '2026-07-01', '2026-07-01') $$,
  '42501', null, 'but cannot add one in another branch');
select is((select n::int from public.program_overview(pg_temp.org(), '2026-04-01', '2027-03-31') where key = 'beneficiaries'), 1, 'their dashboard counts only what they may see');

-- ---------- goal sheets ----------
select lives_ok($$ insert into public.goal_sheets (organization_id, name, beneficiary_id, starts_on, ends_on, owner_id, status_id) values
  (pg_temp.org(), 'School year', current_setting('t.anjali')::uuid, '2026-06-01', '2027-03-31', app.my_member_id(pg_temp.org()), pg_temp.val('goal_status', 'open')) $$, 'the field worker makes a goal sheet');
select set_config('t.sheet', (select id::text from public.goal_sheets where name = 'School year'), true);
select lives_ok($$ insert into public.goals (organization_id, sheet_id, sort, goal, baseline, target) values (pg_temp.org(), current_setting('t.sheet')::uuid, 1, 'Reads a story book', 0, 10) $$, 'with a goal');
select throws_ok($$ insert into public.goal_sheets (organization_id, name, beneficiary_id, starts_on, ends_on, owner_id, status_id) values
  (pg_temp.org(), 'Wrong status', current_setting('t.anjali')::uuid, '2026-06-01', '2027-03-31', app.my_member_id(pg_temp.org()), pg_temp.val('camp_type')) $$, 'P0001', null, 'its status comes from the goal status list');
select throws_ok($$ update public.goal_sheets set beneficiary_id = current_setting('t.ravi')::uuid where id = current_setting('t.sheet')::uuid $$, '42501', null, 'and it cannot move to another beneficiary');
select is((select count(*)::int from public.goal_sheets where beneficiary_id = current_setting('t.ravi')::uuid), 0, 'nor be seen for someone outside their branch');

-- ---------- placement ----------
select is((select count(*)::int from public.recruiters), 0, 'the field worker has no placement access');
select pg_temp.who('a1');
select lives_ok($$ insert into public.recruiters (organization_id, name, code, contact_name, email, sector_id, stage_id) values
  (pg_temp.org(), 'Big Bazaar', 'BB', 'Asha', 'hr@example.org', pg_temp.val('job_sector'), pg_temp.val('partnership_stage')) $$, 'the admin adds a recruiter');
select set_config('t.rec', (select id::text from public.recruiters where code = 'BB'), true);
select lives_ok($$ insert into public.job_opportunities (organization_id, name, code, recruiter_id, status_id, coordinator_id, spoc_name, spoc_email, spoc_phone, sector_id, role, positions, location, valid_till, starts_on) values
  (pg_temp.org(), 'Store helper', 'J1', current_setting('t.rec')::uuid, pg_temp.val('opportunity_status', 'open'), current_setting('t.admin')::uuid, 'Asha', 'hr@example.org', '+91 90000 00000',
   pg_temp.val('job_sector'), 'Helper', 3, 'Ranchi', '2027-01-31', '2027-02-01') $$, 'and a job');
select set_config('t.job', (select id::text from public.job_opportunities where code = 'J1'), true);
select lives_ok($$ insert into public.placements (organization_id, opportunity_id, beneficiary_id, selection_id, placed_on, salary) values
  (pg_temp.org(), current_setting('t.job')::uuid, current_setting('t.ravi')::uuid, pg_temp.val('selection_status'), '2026-09-01', 12000) $$, 'puts a beneficiary forward');
select throws_ok($$ insert into public.placements (organization_id, opportunity_id, beneficiary_id, selection_id) values (pg_temp.org(), current_setting('t.job')::uuid, current_setting('t.ravi')::uuid, pg_temp.val('selection_status')) $$,
  '23505', null, 'once per job');
select throws_ok($$ insert into public.job_opportunity_skills (organization_id, opportunity_id, skill_type_id, skill_id, level_id) values
  (pg_temp.org(), current_setting('t.job')::uuid, pg_temp.val('skill_type'), pg_temp.val('skill_level'), pg_temp.val('skill_level')) $$, 'P0001', null, 'a skill must come from the skill list');

-- ---------- other people ----------
select pg_temp.who('a3');
select is((select count(*)::int from public.camps) + (select count(*)::int from public.goal_sheets) + (select count(*)::int from public.service_deliveries), 0, 'a colleague without the Program module sees no program work');
select pg_temp.who('b1');
select is((select count(*)::int from public.camps) + (select count(*)::int from public.recruiters) + (select count(*)::int from public.external_programs), 0, 'another NGO sees nothing');
select is((select coalesce(sum(n), 0)::int from public.program_overview(pg_temp.org(), '2026-04-01', '2027-03-31')), 0, 'not even the counts');

select * from finish();
rollback;
