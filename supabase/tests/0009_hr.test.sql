-- Human Resources (migrations 0034 to 0039): employees, induction, leave, attendance, payroll and volunteers.
-- Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(98);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@h.example', now()), ('00000000-0000-0000-0000-0000000000a2', 'hr@h.example', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'meena@h.example', now()), ('00000000-0000-0000-0000-0000000000b1', 'admin@i.example', now());
update public.profiles set full_name = initcap(split_part((select email from auth.users u where u.id = profiles.id), '@', 1)) where id::text like '00000000-0000-0000-0000-0000000000%';
create function pg_temp.org() returns uuid language sql stable as $$ select current_setting('t.h')::uuid $$;
create function pg_temp.g(p text) returns uuid language sql stable as $$ select current_setting('t.' || p)::uuid $$;
create function pg_temp.who(p text) returns void language sql as $$ select set_config('request.jwt.claims', format('{"sub":"00000000-0000-0000-0000-0000000000%s"}', p), true) $$;
create function pg_temp.val(p_list text, p_key text) returns uuid language sql stable security definer as $$
  select v.id from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = current_setting('t.h')::uuid and l.key = p_list and v.key = p_key $$;
create function pg_temp.sec(p text) returns uuid language sql stable security definer as $$ select id from public.form_sections where organization_id = current_setting('t.h')::uuid and entity = 'employee' and key = p $$;
create function pg_temp.kind(p text) returns uuid language sql stable security definer as $$ select id from public.leave_types where organization_id = current_setting('t.h')::uuid and name = p $$;
create function pg_temp.salaries() returns text language sql stable security definer as $$ select format('%s %s', count(*), coalesce(sum(amount), 0)) from public.finance_entries where organization_id = current_setting('t.h')::uuid and origin = 'payroll' $$;
-- The past month the payroll is made for, always with the new ceiling, and a working day in it.
create function pg_temp.m() returns date language sql stable as $$ select (date_trunc('month', app.today()) - interval '1 month')::date $$;
create function pg_temp.workday(n int) returns date language sql stable security definer as $$
  select d::date from generate_series(pg_temp.m()::timestamp, pg_temp.m() + interval '27 days', interval '1 day') d where not app.is_day_off(current_setting('t.h')::uuid, null, d::date) order by d offset n - 1 limit 1 $$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.who('b1');
select set_config('t.i', public.create_organization('Org I', 'I', 'org-i-test')::text, true);
select pg_temp.who('a1');
select set_config('t.h', public.create_organization('Org H', 'H', 'org-h-test')::text, true);
select set_config('t.ho', (select id::text from public.branches where organization_id = pg_temp.org()), true);
select set_config('t.dept', (select id::text from public.departments where organization_id = pg_temp.org()), true);
select set_config('t.reg', (select id::text from public.record_types where organization_id = pg_temp.org() and entity = 'employee' and key = 'regular'), true);
insert into public.invitations (organization_id, email, role_id, modules, main_branch_id, token_hash)
  select pg_temp.org(), 'hr@h.example', id, array['hr'], pg_temp.g('ho'), encode(sha256(convert_to('h-2', 'UTF8')), 'hex') from public.roles where organization_id = pg_temp.org() and key = 'hr_manager';
select pg_temp.who('a2'); select public.accept_invitation('h-2');

-- ---------- induction ----------
select set_config('t.meena', public.start_induction(pg_temp.org(), pg_temp.g('reg'), 'Meena Kumari', pg_temp.g('ho'), (pg_temp.m() - interval '2 months')::date)::text, true);
select is((select format('%s %s', code is null, status_id is null) from public.employees where id = pg_temp.g('meena')), 't t', 'a new person has no code and no status yet');
select throws_ok($$ update public.employees set status_id = pg_temp.val('employee_status', 'active') where id = pg_temp.g('meena') $$, 'P0001', 'Finish the induction', 'the induction cannot be skipped');
select throws_ok($$ select public.finish_induction(pg_temp.g('meena')) $$, 'P0001', 'Step 1 is not finished', 'nor finished at once');
select throws_ok($$ update public.employees set data = jsonb_build_object('date_of_birth', to_char(app.today() - interval '17 years', 'YYYY-MM-DD')) where id = pg_temp.g('meena') $$, 'P0001', 'Staff must be at least 18', 'staff are adults');
select lives_ok($$ update public.employees set data = '{"gender":"female","date_of_birth":"1998-05-12"}' where id = pg_temp.g('meena') $$, 'step 1 is saved although the contact is still missing');
select throws_ok($$ update public.employees set data = '{"gender":"nobody"}' where id = pg_temp.g('meena') $$, '22023', null, 'but not with a wrong choice');
update public.inductions set done = '{1,2,6,7}' where employee_id = pg_temp.g('meena');
select throws_ok($$ select public.finish_induction(pg_temp.g('meena')) $$, 'P0001', 'Step 3 is not finished', 'the job is needed');
update public.employees set designation_id = pg_temp.val('designation', 'field_coordinator'), department_id = pg_temp.g('dept') where id = pg_temp.g('meena');
select throws_ok($$ select public.finish_induction(pg_temp.g('meena')) $$, 'P0001', 'Step 4 is not finished', 'and the salary');
select throws_ok($$ insert into public.employee_pay (organization_id, employee_id, starts_on, basic) values (pg_temp.org(), pg_temp.g('meena'), '2026-01-15', 100) $$, '23514', null, 'a salary starts on the first of a month');
insert into public.employee_pay (organization_id, employee_id, starts_on, basic, hra, other_allowance, pf_member, esi_member, professional_tax, tds)
  values (pg_temp.org(), pg_temp.g('meena'), (pg_temp.m() - interval '2 months')::date, 9000, 9000, 2000, true, true, 100, 0);
select throws_ok($$ insert into public.employee_private (employee_id, organization_id, bank_name) values (pg_temp.g('meena'), pg_temp.org(), 'Bank') $$, '23514', null, 'bank details come complete');
insert into public.employee_private (employee_id, organization_id, bank_name, account_holder, account_encrypted, account_last4, ifsc) values (pg_temp.g('meena'), pg_temp.org(), 'Sample Bank', 'Meena Kumari', 'secret', '1234', 'SBIN0001234');
select throws_ok($$ select public.finish_induction(pg_temp.g('meena')) $$, 'P0001', 'Step 8 is not finished', 'the papers are needed');
select is((select cardinality(missing) from public.missing_papers(pg_temp.org())), 4, 'four of them');
reset role;
insert into public.files (id, organization_id, storage_key, name, mime, size_bytes, status) values ('30000000-0000-4000-8000-000000000001', pg_temp.org(), 'h/x.pdf', 'x.pdf', 'application/pdf', 10, 'ready');
set local role authenticated;
insert into public.employee_entries (organization_id, employee_id, section_id, data)
  select pg_temp.org(), pg_temp.g('meena'), pg_temp.sec('papers'), jsonb_build_object('papers__document', k, 'papers__file', '30000000-0000-4000-8000-000000000001') from unnest(array['pan_card', 'aadhaar_card', 'bank_passbook', 'offer_letter']) k;
select is((select count(*)::int from public.missing_papers(pg_temp.org())), 0, 'now none is missing');
select throws_ok($$ select public.finish_induction(pg_temp.g('meena')) $$, 'P0001', 'Step 9 is not finished', 'the policies are accepted');
update public.inductions set policies = (select array_agg(v.id) from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.key = 'staff_policy' and l.organization_id = pg_temp.org()), policies_on = app.today() where employee_id = pg_temp.g('meena');
select throws_ok($$ select public.finish_induction(pg_temp.g('meena')) $$, '22023', 'Mobile Number is needed', 'at the end the whole form is checked');
update public.employees set phone = '9500000007', data = data || '{"present_address":"Korrah, Hazaribagh"}' where id = pg_temp.g('meena');
select is(public.finish_induction(pg_temp.g('meena')), 'EMP-001', 'then the person gets a code');
select throws_ok($$ select public.finish_induction(pg_temp.g('meena')) $$, 'P0001', 'It is finished already', 'once');
delete from public.employees where id = pg_temp.g('meena');
select is((select count(*)::int from public.employees), 1, 'an employee is never deleted');

-- quick add, and the login
insert into public.employees (organization_id, type_id, name, phone, branch_id, designation_id, department_id, joined_on, status_id, data)
  values (pg_temp.org(), pg_temp.g('reg'), 'Ajay Oraon', '9500000001', pg_temp.g('ho'), pg_temp.val('designation', 'program_manager'), pg_temp.g('dept'), '2021-07-01', pg_temp.val('employee_status', 'active'), '{"gender":"male","date_of_birth":"1985-01-01","present_address":"Barhi"}');
select set_config('t.ajay', (select id::text from public.employees where name = 'Ajay Oraon'), true);
select is((select code from public.employees where id = pg_temp.g('ajay')), 'EMP-002', 'Quick Add gives a code at once');
select throws_ok($$ update public.employees set status_id = pg_temp.val('employee_status', 'left') where id = pg_temp.g('ajay') $$, 'P0001', 'Enter the last working day', 'who leaves has a last day');
update public.employees set reports_to = pg_temp.g('ajay') where id = pg_temp.g('meena');
select throws_ok($$ update public.employees set reports_to = pg_temp.g('meena') where id = pg_temp.g('ajay') $$, 'P0001', 'That person reports to this one', 'no circles');
select pg_temp.who('a1');
insert into public.invitations (organization_id, email, role_id, modules, main_branch_id, token_hash, employee_id)
  select pg_temp.org(), 'meena@h.example', id, array['program'], pg_temp.g('ho'), encode(sha256(convert_to('h-3', 'UTF8')), 'hex'), pg_temp.g('meena') from public.roles where organization_id = pg_temp.org() and key = 'field_worker';
select pg_temp.who('a3'); select public.accept_invitation('h-3');
select is((select name from public.employees), 'Meena Kumari', 'after joining, the login belongs to the employee, who sees only her own record');
select is((select count(*)::int from public.employee_private) + (select count(*)::int from public.employee_pay) + (select count(*)::int from public.employee_entries), 0, 'and no private details');

-- ---------- leave ----------
select throws_ok($$ insert into public.leave_requests (organization_id, employee_id, type_id, starts_on, ends_on) values (pg_temp.org(), pg_temp.g('ajay'), pg_temp.kind('Casual Leave'), app.today(), app.today()) $$, '42501', null, 'nobody asks for leave for a colleague');
insert into public.leave_requests (organization_id, employee_id, type_id, starts_on, ends_on, reason) values (pg_temp.org(), pg_temp.g('meena'), pg_temp.kind('Casual Leave'), pg_temp.workday(1), pg_temp.workday(1) + 7, 'Family');
select set_config('t.l1', (select id::text from public.leave_requests), true);
select is((select days::int from public.leave_requests), 7 - (select count(*)::int - 1 from generate_series(pg_temp.workday(1)::timestamp, pg_temp.workday(1) + interval '7 days', interval '1 day') d
  where extract(isodow from d) = 7 or d::date in (select day from public.holidays where kind <> 'optional')) , 'Sundays and holidays do not count');
select throws_ok($$ insert into public.leave_requests (organization_id, employee_id, type_id, starts_on, ends_on) values (pg_temp.org(), pg_temp.g('meena'), pg_temp.kind('Sick Leave'), pg_temp.workday(1), pg_temp.workday(1)) $$, 'P0001', 'There is leave on these days', 'not twice for a day');
select throws_ok($$ select public.decide_leave(pg_temp.g('l1'), true) $$, '42501', null, 'she cannot approve it');
select throws_ok($$ update public.leave_requests set status = 'approved' $$, '42501', null, 'in no way');
select pg_temp.who('a2');
select throws_ok($$ select public.decide_leave(pg_temp.g('l1'), false) $$, 'P0001', 'Say why', 'a rejection needs a reason');
select lives_ok($$ select public.decide_leave(pg_temp.g('l1'), true) $$, 'HR approves');
select throws_ok($$ select public.decide_leave(pg_temp.g('l1'), true) $$, 'P0001', 'It was decided already', 'once');
select is((select format('%s %s', allowed, taken::numeric(5, 1)) from public.leave_balance(pg_temp.org(), pg_temp.workday(1)) where employee_id = pg_temp.g('meena') and type_id = pg_temp.kind('Casual Leave')), format('12.0 %s', (select days from public.leave_requests)), 'the days taken are counted');
insert into public.leave_requests (organization_id, employee_id, type_id, starts_on, ends_on) values (pg_temp.org(), pg_temp.g('ajay'), pg_temp.kind('Sick Leave'), pg_temp.m() - 25, pg_temp.m() - 12);
select throws_ok($$ select public.decide_leave((select id from public.leave_requests where status = 'pending'), true) $$, 'P0001', 'Not enough days are left', 'more than the year allows is refused');
select lives_ok($$ select public.cancel_leave((select id from public.leave_requests where status = 'pending')) $$, 'it is taken back');
insert into public.leave_requests (organization_id, employee_id, type_id, starts_on, ends_on) values (pg_temp.org(), pg_temp.g('ajay'), pg_temp.kind('Maternity Leave'), pg_temp.m() - 28, pg_temp.m() - 15);
select is((select days::int from public.leave_requests where type_id = pg_temp.kind('Maternity Leave')), 14, 'long leave counts every day');
select public.cancel_leave((select id from public.leave_requests where status = 'pending'));
-- half a day of unpaid leave
insert into public.leave_requests (organization_id, employee_id, type_id, starts_on, ends_on, half_day) values (pg_temp.org(), pg_temp.g('ajay'), pg_temp.kind('Unpaid Leave'), pg_temp.workday(3), pg_temp.workday(3), true);
select public.decide_leave((select id from public.leave_requests where status = 'pending'), true);
select is((select days from public.leave_requests where half_day), 0.5, 'half a day');

-- ---------- attendance ----------
select throws_ok($$ select public.save_attendance(pg_temp.org(), app.today() + 1, '{}') $$, 'P0001', 'The date is in the future', 'not for tomorrow');
select throws_ok($$ select public.save_attendance(pg_temp.org(), '2020-01-01', jsonb_build_object(pg_temp.g('meena')::text, 'present')) $$, 'P0001', 'A person was not employed on this day', 'nor before joining');
select is(public.save_attendance(pg_temp.org(), pg_temp.workday(1), jsonb_build_object(pg_temp.g('meena')::text, 'absent', pg_temp.g('ajay')::text, 'present')), 2, 'a day is marked');
select is(public.save_attendance(pg_temp.org(), pg_temp.workday(15), jsonb_build_object(pg_temp.g('meena')::text, 'absent', pg_temp.g('ajay')::text, 'half_day')), 2, 'and another');
select public.save_attendance(pg_temp.org(), pg_temp.workday(16), jsonb_build_object(pg_temp.g('ajay')::text, 'late'));
select public.save_attendance(pg_temp.org(), pg_temp.workday(16), jsonb_build_object(pg_temp.g('ajay')::text, ''));
select is((select count(*)::int from public.attendance), 4, 'an empty mark takes it away');
select throws_ok($$ insert into public.attendance (organization_id, employee_id, day, mark) values (pg_temp.org(), pg_temp.g('ajay'), app.today(), 'present') $$, '42501', null, 'there is no other way in');
select pg_temp.who('a3');
select is((select count(*)::int from public.attendance), 2, 'Meena sees only her own marks');
select throws_ok($$ select public.save_attendance(pg_temp.org(), app.today(), '{}') $$, '42501', null, 'and marks nothing');
select is((select count(*)::int from public.hr_people(pg_temp.org())), 0, 'she gets no list of colleagues');
select is((select count(*)::int from public.approved_leave(pg_temp.org(), pg_temp.m(), app.today())), 1, 'and only her own leave');
select pg_temp.who('a2');
select is((select string_agg(code, ' ') from public.hr_people(pg_temp.org())), 'EMP-002 EMP-001', 'HR gets the list by name');
select is((select count(*)::int from public.approved_leave(pg_temp.org(), pg_temp.m(), app.today())), 2, 'and all approved leave');

-- ---------- payroll ----------
-- The numbers are worked out for a month of n days. Meena: 9,000 + 9,000 + 2,000 = 20,000, absent for 1 day (the other
-- absence is covered by leave). House rent is below half, so her wages are 11,000. Ajay: 40,000 + 5,000, half a day unpaid.
select pg_temp.who('a2');
insert into public.employee_pay (organization_id, employee_id, starts_on, basic, hra, other_allowance, pf_member, esi_member, tds) values (pg_temp.org(), pg_temp.g('ajay'), '2026-01-01', 40000, 5000, 0, true, true, 1000);
create function pg_temp.n() returns numeric language sql stable as $$ select extract(day from pg_temp.m() + interval '1 month' - interval '1 day') $$;
create function pg_temp.line(p text) returns public.payroll_lines language sql stable as $$ select l from public.payroll_lines l where employee_id = pg_temp.g(p) $$;
grant execute on all functions in schema pg_temp to authenticated;
select throws_ok($$ select public.prepare_payroll(pg_temp.org(), (app.today() + interval '1 month')::date) $$, 'P0001', 'That month has not started', 'no payroll for next month');
select set_config('t.run', public.prepare_payroll(pg_temp.org(), pg_temp.m() + 3)::text, true);
select is((select count(*)::int from public.payroll_lines), 2, 'the draft has two people');
select is((pg_temp.line('meena')).unpaid_days, 1.0, 'an absence with approved leave costs nothing, the other costs a day');
select is((pg_temp.line('meena')).gross, round(20000 * (pg_temp.n() - 1) / pg_temp.n()), 'the pay is cut for that day');
select is((pg_temp.line('meena')).pf_wages, round(11000 * (pg_temp.n() - 1) / pg_temp.n()), 'house rent is not part of the wages');
select is((pg_temp.line('meena')).pf, round((pg_temp.line('meena')).pf_wages * 0.12), 'PF is 12 percent of them');
select is((pg_temp.line('meena')).esi, ceil((pg_temp.line('meena')).pf_wages * 0.0075), 'ESI is 0.75 percent, rounded up');
select is((pg_temp.line('meena')).esi_employer, ceil((pg_temp.line('meena')).pf_wages * 0.0325), 'the NGO pays 3.25 percent');
select is((pg_temp.line('meena')).net, (pg_temp.line('meena')).gross - (pg_temp.line('meena')).pf - (pg_temp.line('meena')).esi - 100, 'the net pay is what is left');
select is((pg_temp.line('ajay')).unpaid_days, 0.5, 'half a day of unpaid leave');
select is((pg_temp.line('ajay')).pf_wages, 25000.00, 'PF stops at the ceiling of 25,000');
select is((pg_temp.line('ajay')).pf, 3000.00, 'so it is 3,000');
select is((pg_temp.line('ajay')).esi, 0.00, 'above 21,000 there is no ESI');
select is((pg_temp.line('meena')).facts ->> 'designation', 'Field Coordinator', 'the line keeps the job of today');
select is((select count(*)::int from public.payroll_gaps(pg_temp.org(), pg_temp.m())), 1, 'Ajay has no bank account yet');

-- the 50 percent rule and the older ceiling
reset role;
select is(app.wages(r, 5000, 12000, 3000), 10000.00, 'when house rent is more than half of the pay, the rest is added back') from public.payroll_rates r where organization_id = pg_temp.org() and starts_on = '2026-10-01';
select is(app.wages(r, 5000, 4000, 1000), 6000.00, 'otherwise not') from public.payroll_rates r where organization_id = pg_temp.org() and starts_on = '2026-10-01';
select is((select array_agg(pf_ceiling order by starts_on) from public.payroll_rates where organization_id = pg_temp.org()), array[15000.00, 25000.00], 'the ceiling changed in October 2026');
set local role authenticated;

select throws_ok($$ select public.adjust_payroll((pg_temp.line('ajay')).id, 500, 0, '') $$, 'P0001', 'Say why', 'an extra needs a reason');
select lives_ok($$ select public.adjust_payroll((pg_temp.line('ajay')).id, 500, 0, 'Travel in October') $$, 'an extra is added');
create function pg_temp.total() returns numeric language sql stable as $$ select sum(net) from public.payroll_lines $$;
grant execute on all functions in schema pg_temp to authenticated;
select throws_ok($$ select public.approve_payroll(pg_temp.g('run'), pg_temp.total()) $$, '42501', null, 'HR cannot approve its own payroll');
select throws_ok($$ update public.payroll_lines set gross = 1 $$, '42501', null, 'or change a line');
select set_config('t.seen', pg_temp.total()::text, true);
select public.save_attendance(pg_temp.org(), pg_temp.workday(17), jsonb_build_object(pg_temp.g('ajay')::text, 'absent'));
select pg_temp.who('a1');
select throws_ok($$ select public.approve_payroll(pg_temp.g('run'), current_setting('t.seen')::numeric) $$, 'P0001', 'Something changed', 'an absence since then stops the approval');
select public.prepare_payroll(pg_temp.org(), pg_temp.m());
select is((pg_temp.line('ajay')).addition, 500.00, 'working it out again keeps the extra');
select lives_ok($$ select public.approve_payroll(pg_temp.g('run'), pg_temp.total()) $$, 'now it is approved');
select pg_temp.who('a2');
select throws_ok($$ select public.save_attendance(pg_temp.org(), pg_temp.workday(17), '{}') $$, 'P0001', 'The payroll of this month is closed', 'then attendance is closed');
select throws_ok($$ select public.prepare_payroll(pg_temp.org(), pg_temp.m()) $$, 'P0001', 'It is approved already', 'and the payroll');
select throws_ok($$ update public.employee_pay set basic = 1 where employee_id = pg_temp.g('ajay') $$, 'P0001', 'The payroll of that month is closed', 'and the salary');
select lives_ok($$ insert into public.employee_pay (organization_id, employee_id, starts_on, basic) values (pg_temp.org(), pg_temp.g('ajay'), (pg_temp.m() + interval '1 month')::date, 45000) $$, 'a raise from the next month is fine');
select throws_ok($$ select public.cancel_leave(pg_temp.g('l1')) $$, 'P0001', 'The payroll of this month is closed', 'approved leave of that month stays');
select throws_ok($$ select public.pay_payroll(pg_temp.g('run'), pg_temp.total(), app.today(), null, 'NEFT1') $$, '42501', null, 'HR records no payments');
select pg_temp.who('a3');
select is((select count(*)::int from public.payroll_lines), 0, 'Meena sees no payslip before it is paid');
select pg_temp.who('a1');
select throws_ok($$ select public.reopen_payroll(pg_temp.g('run'), '') $$, 'P0001', 'Say why', 'opening it again needs a reason');
select throws_ok($$ select public.pay_payroll(pg_temp.g('run'), pg_temp.total(), app.today(), null, 'NEFT1') $$, 'P0001', 'Choose an account', 'with Finance, an account is chosen');
select lives_ok($$ select public.pay_payroll(pg_temp.g('run'), pg_temp.total(), app.today(), (select id from public.payroll_accounts(pg_temp.org()) where name = 'Bank Account'), 'NEFT1') $$, 'the payment is recorded');
select is(pg_temp.salaries(), format('1 %s', pg_temp.total()), 'Finance has one entry with the net total');
select is((select c.label from public.finance_entries e join public.finance_categories c on c.id = e.category_id where e.origin = 'payroll'), 'Salary and Staff Cost', 'under salaries');
select pg_temp.who('a3');
select is((select facts ->> 'name' from public.payroll_lines), 'Meena Kumari', 'now she sees her payslip, and only hers');
select is((select count(*)::int from public.payroll_runs), 0, 'but not the payroll');
select pg_temp.who('a1');
select lives_ok($$ select public.undo_payroll_payment(pg_temp.g('run'), 'Wrong account') $$, 'a payment is taken back');
select is(pg_temp.salaries(), '0 0', 'and leaves Finance');

-- ---------- volunteers ----------
select pg_temp.who('a2');
insert into public.volunteers (organization_id, type_id, name, status_id, branch_id, phone, data) values (pg_temp.org(), (select id from public.record_types where organization_id = pg_temp.org() and entity = 'volunteer' and key = 'student'), 'Pooja Verma',
  pg_temp.val('volunteer_status', 'active'), pg_temp.g('ho'), '9600000001', '{"gender":"female","skills":["teaching"]}');
select set_config('t.pooja', (select id::text from public.volunteers), true);
select ok((select file_no ~ '^V[0-9]{4}001$' from public.volunteers), 'a volunteer gets a number');
insert into public.volunteer_activities (organization_id, name_id, needed, starts_on, ends_on, branch_id, contact_id, stage_id) values (pg_temp.org(), pg_temp.val('volunteer_activity', 'teaching'), 3, app.today(), app.today() + 30, pg_temp.g('ho'), app.my_member_id(pg_temp.org()), pg_temp.val('activity_stage', 'planned'));
select lives_ok($$ insert into public.volunteer_assignments (organization_id, activity_id, volunteer_id, hours) select pg_temp.org(), id, pg_temp.g('pooja'), 4 from public.volunteer_activities $$, 'and an activity');
select pg_temp.who('a1');
insert into public.assessment_templates (organization_id, name, applies_to) values (pg_temp.org(), 'Volunteer check', 'volunteer');
select set_config('t.tpl', (select id::text from public.assessment_templates where name = 'Volunteer check'), true);
insert into public.assessment_questions (organization_id, template_id, label, kind, required) values (pg_temp.org(), pg_temp.g('tpl'), 'On time?', 'rating', true);
select pg_temp.who('a2');
select lives_ok($$ select public.save_assessment(null, pg_temp.g('tpl'), null, null, pg_temp.g('pooja'), app.today(), null, (select jsonb_build_object(id::text, 4) from public.assessment_questions where template_id = pg_temp.g('tpl'))) $$, 'HR assesses a volunteer');
select throws_ok($$ select public.save_assessment(null, pg_temp.g('tpl'), null, null, null, app.today(), null, '{}') $$, 'P0001', null, 'it needs a volunteer');
select is((select count(*)::int from public.assessments), 1, 'and sees it');
select pg_temp.who('a3');
select is((select count(*)::int from public.assessments) + (select count(*)::int from public.volunteers), 0, 'a field worker does not');

-- ---------- another NGO ----------
select pg_temp.who('b1');
select is((select count(*)::int from public.employees) + (select count(*)::int from public.leave_requests) + (select count(*)::int from public.payroll_runs) + (select count(*)::int from public.payroll_lines) + (select count(*)::int from public.volunteers), 0, 'another NGO sees nothing');
select is((select count(*)::int from public.leave_balance(pg_temp.org())) + (select count(*)::int from public.missing_papers(pg_temp.org())) + (select count(*)::int from public.payroll_gaps(pg_temp.org(), pg_temp.m())), 0, 'in no other way');
select throws_ok($$ select public.prepare_payroll(pg_temp.org(), pg_temp.m()) $$, '42501', null, 'and prepares no payroll');

select * from finish();
rollback;
