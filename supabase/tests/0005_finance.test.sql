-- Finance (migrations 0010 to 0016): programs, entries, claims, budgets, reports and Tally. Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(112);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@f.example', now()),
  ('00000000-0000-0000-0000-0000000000a2', 'field@f.example', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'super@f.example', now()),
  ('00000000-0000-0000-0000-0000000000a4', 'accounts@f.example', now()),
  ('00000000-0000-0000-0000-0000000000b1', 'admin@g.example', now());
update public.profiles set full_name = initcap(split_part((select email from auth.users u where u.id = profiles.id), '@', 1)) where id::text like '00000000-0000-0000-0000-0000000000%';

-- Short names for what every test needs.
create function pg_temp.org() returns uuid language sql stable as $$ select current_setting('t.f')::uuid $$;
create function pg_temp.cat(p text) returns uuid language sql stable as $$ select id from public.finance_categories where organization_id = current_setting('t.f')::uuid and label = p $$;
create function pg_temp.who(p text) returns void language sql as $$ select set_config('request.jwt.claims', format('{"sub":"00000000-0000-0000-0000-0000000000%s"}', p), true) $$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.who('b1');
select set_config('t.g', public.create_organization('Org G', 'G', 'org-g-test')::text, true);
select set_config('t.gcat', (select id::text from public.finance_categories where organization_id = current_setting('t.g')::uuid and label = 'Office Rent'), true);
select set_config('t.gsrc', (select id::text from public.payment_sources where organization_id = current_setting('t.g')::uuid and label = 'Cash'), true);
select pg_temp.who('a1');
select set_config('t.f', public.create_organization('Org F', 'O.F.', 'org-f-test')::text, true);
select set_config('t.ho', (select id::text from public.branches where organization_id = pg_temp.org()), true);
select set_config('t.admin', app.my_member_id(pg_temp.org())::text, true);

-- ---------- the starting set-up ----------
select is((select count(*)::int from public.finance_categories where organization_id = pg_temp.org()), 14, 'a new NGO starts with 14 categories');
select is((select count(*)::int from public.payment_sources where organization_id = pg_temp.org()), 3, 'and 3 payment sources');
select is((select voucher_prefix from public.finance_settings), 'OF', 'the voucher prefix comes from the short name');
select is((select count(*)::int from public.roles where organization_id = pg_temp.org() and key = 'accountant'), 1, 'and an Accountant role');
select is((select count(*)::int from public.role_permissions p join public.roles r on r.id = p.role_id where r.organization_id = pg_temp.org() and r.key = 'accountant'), 5, 'which cannot approve or pay');
select is((select pattern from public.number_series where organization_id = pg_temp.org() and key = 'claim'), 'CL-{N}', 'claims have their own numbering');
select set_config('t.bank', (select id::text from public.payment_sources where organization_id = pg_temp.org() and label = 'Bank Account'), true);
select set_config('t.cash', (select id::text from public.payment_sources where organization_id = pg_temp.org() and label = 'Cash'), true);
select set_config('t.adv', (select id::text from public.payment_sources where organization_id = pg_temp.org() and label = 'Staff Advance'), true);

-- three colleagues: a field worker with Program only, a supervisor without Finance, an accountant
insert into public.invitations (organization_id, email, role_id, modules, main_branch_id, token_hash)
  select pg_temp.org(), x.email, (select id from public.roles where organization_id = pg_temp.org() and key = x.role), x.modules, current_setting('t.ho')::uuid, encode(sha256(convert_to(x.token, 'UTF8')), 'hex')
    from (values ('field@f.example', 'field_worker', array['program'], 'f-field'), ('super@f.example', 'program_manager', array['program'], 'f-super'), ('accounts@f.example', 'accountant', array['finance'], 'f-acc')) x (email, role, modules, token);
select pg_temp.who('a2');
select public.accept_invitation('f-field');
select set_config('t.field', app.my_member_id(pg_temp.org())::text, true);
select pg_temp.who('a3');
select public.accept_invitation('f-super');
select set_config('t.super', app.my_member_id(pg_temp.org())::text, true);
select pg_temp.who('a4');
select public.accept_invitation('f-acc');

-- ---------- programs ----------
select pg_temp.who('a1');
select set_config('t.theme', (select v.id::text from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = pg_temp.org() and l.key = 'program_theme' and v.key = 'education'), true);
select set_config('t.active', (select v.id::text from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = pg_temp.org() and l.key = 'program_status' and v.key = 'active'), true);
select set_config('t.closed', (select v.id::text from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = pg_temp.org() and l.key = 'program_status' and v.key = 'completed'), true);
select lives_ok($$ insert into public.programs (organization_id, name, theme_id, branch_id, manager_id, status_id, starts_on, sanctioned_amount) values
  (pg_temp.org(), 'Safe schools', current_setting('t.theme')::uuid, current_setting('t.ho')::uuid, current_setting('t.super')::uuid, current_setting('t.active')::uuid, '2026-04-01', 10000) $$, 'the admin adds a program');
select throws_ok($$ insert into public.programs (organization_id, name, theme_id, branch_id, manager_id, status_id, starts_on) values
  (pg_temp.org(), 'Swapped lists', current_setting('t.active')::uuid, current_setting('t.ho')::uuid, current_setting('t.super')::uuid, current_setting('t.theme')::uuid, '2026-04-01') $$, '22023', null, 'a status is not a theme');
select set_config('t.prog', (select id::text from public.programs), true);
select pg_temp.who('a2');
select is((select count(*)::int from public.programs), 1, 'a field worker sees the program');
update public.programs set name = 'Changed';
select is((select name from public.programs), 'Safe schools', 'but cannot change it');
select pg_temp.who('a4');
select is((select name from public.program_choices(pg_temp.org())), 'Safe schools', 'the accountant can pick it');
select lives_ok($$ update public.programs set sanctioned_amount = 20000 where id = current_setting('t.prog')::uuid $$, 'and manages its amount');
select pg_temp.who('b1');
select is((select count(*)::int from public.programs), 0, 'another NGO sees no program');
select is((select count(*)::int from public.program_choices(pg_temp.org())), 0, 'not even the names');

-- ---------- categories, sources, settings ----------
select pg_temp.who('a4');
select lives_ok($$ insert into public.finance_categories (organization_id, kind, label, tally_ledger, tally_group) values (pg_temp.org(), 'expense', 'Seeds', 'Seed Purchase', 'Indirect Expenses') $$, 'the accountant adds a category');
select throws_ok($$ insert into public.finance_categories (organization_id, kind, label, tally_ledger, tally_group) values (pg_temp.org(), 'expense', 'seeds', 'x', 'y') $$, '23505', null, 'the same name twice is refused');
select throws_ok($$ update public.finance_categories set kind = 'income' where label = 'Seeds' $$, '42501', null, 'an expense category cannot become income');
select lives_ok($$ update public.finance_settings set claim_supervisor_id = current_setting('t.super')::uuid, opening_balance = 1000 where organization_id = pg_temp.org() $$, 'and changes the settings');
select pg_temp.who('a2');
select is((select count(*)::int from public.finance_categories), 15, 'a field worker sees the categories for a claim');
select is((select count(*)::int from public.payment_sources), 0, 'but no payment sources');
select is((select count(*)::int from public.finance_settings), 0, 'and no settings');
select throws_ok($$ insert into public.finance_categories (organization_id, kind, label, tally_ledger, tally_group) values (pg_temp.org(), 'expense', 'Nope', 'x', 'y') $$, '42501', null, 'and cannot add a category');
select pg_temp.who('b1');
select is((select count(*)::int from public.finance_categories where organization_id = pg_temp.org()), 0, 'another NGO sees no category');

-- ---------- bills ----------
reset role;
insert into public.files (id, organization_id, storage_key, name, mime, size_bytes, status, uploaded_by) values
  ('00000000-0000-0000-0000-00000000f001', pg_temp.org(), 't/acc', 'acc.pdf', 'application/pdf', 10, 'ready', '00000000-0000-0000-0000-0000000000a4'),
  ('00000000-0000-0000-0000-00000000f002', pg_temp.org(), 't/field', 'field.jpg', 'image/jpeg', 10, 'ready', '00000000-0000-0000-0000-0000000000a2'),
  ('00000000-0000-0000-0000-00000000f003', pg_temp.org(), 't/pending', 'pending.jpg', 'image/jpeg', 10, 'pending', '00000000-0000-0000-0000-0000000000a4');
set local role authenticated;

-- ---------- entries ----------
select pg_temp.who('a4');
select lives_ok($$ insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, program_id, party, amount, narration, file_id) values
  (pg_temp.org(), 'expense', app.today() - 2, pg_temp.cat('Office Rent'), current_setting('t.bank')::uuid, current_setting('t.prog')::uuid, 'Landlord', 6000, 'Office rent', '00000000-0000-0000-0000-00000000f001') $$, 'the accountant records an expense');
select lives_ok($$ insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, party, amount, narration) values
  (pg_temp.org(), 'expense', app.today(), pg_temp.cat('Office Rent'), current_setting('t.bank')::uuid, 'landlord', 6000, 'Office rent again'),
  (pg_temp.org(), 'income', app.today(), pg_temp.cat('Donation'), current_setting('t.bank')::uuid, 'A donor', 90000.50, 'Donation'),
  (pg_temp.org(), 'expense', app.today(), pg_temp.cat('Training'), current_setting('t.adv')::uuid, 'Trainer', 300, 'Training from advance') $$, 'and more entries');
select is((select count(*)::int from public.finance_entries where status = 'pending'), 4, 'every entry waits for review');
select throws_ok($$ insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, party, amount, narration) values (pg_temp.org(), 'expense', app.today() + 1, pg_temp.cat('Training'), current_setting('t.cash')::uuid, 'Future', 10, 'Not yet') $$, 'P0001', null, 'a date in the future is refused');
select throws_ok($$ insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, party, amount, narration) values (pg_temp.org(), 'income', app.today(), pg_temp.cat('Training'), current_setting('t.cash')::uuid, 'Wrong kind', 10, 'Wrong') $$, '23503', null, 'income cannot use an expense category');
select throws_ok($$ insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, party, amount, narration) values (pg_temp.org(), 'expense', app.today(), current_setting('t.gcat')::uuid, current_setting('t.gsrc')::uuid, 'Other NGO', 10, 'Wrong') $$, null, null, 'or the categories of another NGO');
select throws_ok($$ insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, party, amount, narration, status) values (pg_temp.org(), 'expense', app.today(), pg_temp.cat('Training'), current_setting('t.cash')::uuid, 'Cheat', 10, 'Approved at once', 'approved') $$, '42501', null, 'nobody can add an approved entry');
select throws_ok($$ insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, party, amount, narration, file_id) values (pg_temp.org(), 'expense', app.today(), pg_temp.cat('Training'), current_setting('t.cash')::uuid, 'Spy', 10, 'Someone else''s bill', '00000000-0000-0000-0000-00000000f002') $$, 'P0001', null, 'a bill uploaded by someone else cannot be attached');
select throws_ok($$ insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, party, amount, narration, file_id) values (pg_temp.org(), 'expense', app.today(), pg_temp.cat('Training'), current_setting('t.cash')::uuid, 'Early', 10, 'Not checked', '00000000-0000-0000-0000-00000000f003') $$, 'P0001', null, 'or one that the server has not checked');
select is((select array_agg(x.duplicate order by e.entry_date, e.narration) from public.finance_entries e, public.entry_checks(pg_temp.org(), array[e.id]) x), array[true, false, true, false], 'the same amount to the same party within 3 days is marked');
select is((select string_agg(e.narration, ',') from public.finance_entries e, public.entry_checks(pg_temp.org(), array[e.id]) x where x.no_bill), 'Office rent again', 'an expense above the limit without a bill is marked');
select throws_ok($$ select public.review_entries(pg_temp.org(), (select array_agg(id) from public.finance_entries), true, 102300.50) $$, '42501', null, 'the accountant cannot approve');

select pg_temp.who('a1');
select is(public.can_open_file('00000000-0000-0000-0000-00000000f001'), true, 'a person who sees the entry may open its bill');
select throws_ok($$ select public.review_entries(pg_temp.org(), (select array_agg(id) from public.finance_entries), true, 1) $$, 'P0001', null, 'a total that does not match is refused');
select throws_ok($$ select public.review_entries(pg_temp.org(), (select array_agg(id) from public.finance_entries where narration = 'Office rent again'), false, 6000, 'no') $$, 'P0001', null, 'a rejection needs a reason');
select is(public.review_entries(pg_temp.org(), (select array_agg(id) from public.finance_entries where narration = 'Office rent again'), false, 6000, 'It is a duplicate'), 1, 'the admin rejects the duplicate');
select is(public.review_entries(pg_temp.org(), (select array_agg(id) from public.finance_entries where status = 'pending'), true, 96300.50), 3, 'and approves the others together');
select throws_ok($$ select public.review_entries(pg_temp.org(), (select array_agg(id) from public.finance_entries where status = 'approved'), true, 96300.50) $$, 'P0001', null, 'an approved entry is not approved twice');
select pg_temp.who('a4');
select throws_ok($$ update public.finance_entries set status = 'approved' where narration = 'Office rent again' $$, '42501', null, 'the status cannot be changed directly');
select lives_ok($$ update public.finance_entries set narration = 'Training' where amount = 300 and narration like 'Training%' $$, 'the accountant corrects an approved entry');
select is((select status from public.finance_entries where amount = 300), 'pending', 'and it waits for review again');
select pg_temp.who('a1');
select public.save_role_permissions((select id from public.roles where organization_id = pg_temp.org() and key = 'accountant'), array['finance.view','finance.entry.add','finance.budget','finance.tally','finance.setup','finance.review']);
select pg_temp.who('a4');
select throws_ok($$ select public.review_entries(pg_temp.org(), (select array_agg(id) from public.finance_entries where amount = 300), true, 300) $$, 'P0001', null, 'a reviewer who is not a full-access admin cannot approve their own entry');
select pg_temp.who('a1');
select public.save_role_permissions((select id from public.roles where organization_id = pg_temp.org() and key = 'accountant'), array['finance.view','finance.entry.add','finance.budget','finance.tally','finance.setup']);
select pg_temp.who('a4');
update public.finance_entries set narration = narration where amount = 90000.50;
select is((select status from public.finance_entries where amount = 90000.50), 'approved', 'saving without a change keeps the approval');
select pg_temp.who('a2');
select is((select count(*)::int from public.finance_entries), 0, 'a field worker sees no entry');
select is(public.can_open_file('00000000-0000-0000-0000-00000000f001'), false, 'and cannot open its bill');
select throws_ok($$ insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, party, amount, narration) values (pg_temp.org(), 'expense', app.today(), pg_temp.cat('Training'), current_setting('t.cash')::uuid, 'Field', 10, 'No right') $$, null, null, 'or add one');
select pg_temp.who('b1');
select is((select count(*)::int from public.finance_entries), 0, 'another NGO sees no entry');
select is((select count(*)::int from public.finance_report(pg_temp.org(), 'category', '2000-01-01', '2100-01-01', true)), 0, 'and an empty report');
select is((select count(*)::int from public.finance_summary(pg_temp.org())), 0, 'and no summary');
select pg_temp.who('a1');
select public.review_entries(pg_temp.org(), (select array_agg(id) from public.finance_entries where status = 'pending'), true, 300);

-- ---------- claims ----------
select pg_temp.who('a2');
select is((select supervisor from public.claim_rules(pg_temp.org())), 'Super', 'a field worker sees who checks claims');
select throws_ok($$ select public.submit_claim(pg_temp.org(), null, 'Nothing', null, null, '[]') $$, 'P0001', null, 'a claim needs a bill');
select throws_ok($$ select public.submit_claim(pg_temp.org(), null, 'Trip', null, null, jsonb_build_array(jsonb_build_object('category_id', pg_temp.cat('Fuel and Travel'), 'bill_date', app.today(), 'paid_to', 'Bus', 'amount', 50))) $$, 'P0001', null, 'a travel bill needs From and To');
select throws_ok($$ select public.submit_claim(pg_temp.org(), null, 'Food', null, null, jsonb_build_array(jsonb_build_object('category_id', pg_temp.cat('Food and Stay'), 'bill_date', app.today(), 'paid_to', 'Hotel', 'amount', 501))) $$, 'P0001', null, 'an amount above the limit needs a bill');
select throws_ok($$ select public.submit_claim(pg_temp.org(), null, 'Food', null, null, jsonb_build_array(jsonb_build_object('category_id', pg_temp.cat('Food and Stay'), 'bill_date', app.today() + 1, 'paid_to', 'Hotel', 'amount', 50))) $$, 'P0001', null, 'a bill cannot be from tomorrow');
select throws_ok($$ select public.submit_claim(pg_temp.org(), null, 'Salary', null, null, jsonb_build_array(jsonb_build_object('category_id', pg_temp.cat('Donation'), 'bill_date', app.today(), 'paid_to', 'Hotel', 'amount', 50))) $$, 'P0001', null, 'income cannot be claimed');
select set_config('t.c1', public.submit_claim(pg_temp.org(), null, 'Village visit', current_setting('t.prog')::uuid, null, jsonb_build_array(
  jsonb_build_object('category_id', pg_temp.cat('Fuel and Travel'), 'bill_date', app.today() - 1, 'paid_to', 'Bus', 'amount', 120.50, 'travel_from', 'Hazaribagh', 'travel_to', 'Barhi', 'distance_km', 40),
  jsonb_build_object('category_id', pg_temp.cat('Food and Stay'), 'bill_date', app.today() - 1, 'paid_to', 'Hotel', 'amount', 700, 'file_id', '00000000-0000-0000-0000-00000000f002')))::text, true);
select is((select number || ' ' || status from public.expense_claims), 'CL-0001 supervisor', 'the claim gets a number and waits for the supervisor');
select throws_ok($$ select public.approve_claim(current_setting('t.c1')::uuid, 820.50) $$, '42501', null, 'a field worker cannot approve');
select throws_ok($$ update public.expense_claims set status = 'paid' $$, '42501', null, 'or change the claim directly');
select throws_ok($$ insert into public.expense_claims (organization_id, number, person_id, purpose, status) values (pg_temp.org(), 'X', current_setting('t.field')::uuid, 'Direct', 'payment') $$, '42501', null, 'or add one directly');

select pg_temp.who('a3');
select is((select count(*)::int from public.expense_claim_bills), 2, 'the supervisor sees the bills without having Finance');
select is(public.can_open_file('00000000-0000-0000-0000-00000000f002'), true, 'and may open them');
select lives_ok($$ select public.return_claim((select id from public.expense_claim_bills where position = 2), 'The photo is not clear') $$, 'and sends the claim back');
select is((select count(*)::int from public.expense_claims), 0, 'then it is out of their list');
select pg_temp.who('a2');
select is((select status || ': ' || (select note from public.expense_claim_bills where position = 2) from public.expense_claims), 'returned: The photo is not clear', 'the person reads what to correct');
select is(public.submit_claim(pg_temp.org(), current_setting('t.c1')::uuid, 'Village visit', current_setting('t.prog')::uuid, null, (select jsonb_agg(to_jsonb(b) order by position) from public.expense_claim_bills b)), current_setting('t.c1')::uuid, 'and sends it again');
select is((select string_agg(step, ',' order by id) from public.expense_claim_steps), 'sent,returned,sent_again', 'every step is kept');
select pg_temp.who('a3');
select throws_ok($$ select public.approve_claim(current_setting('t.c1')::uuid, 1) $$, 'P0001', null, 'the supervisor must have seen the right total');
select is(public.approve_claim(current_setting('t.c1')::uuid, 820.50), 'payment', 'below the limit it goes straight to payment');
select is((select count(*)::int from public.expense_claims), 1, 'the supervisor still sees what they approved');
select set_config('t.c2', public.submit_claim(pg_temp.org(), null, 'Own claim', null, null, jsonb_build_array(jsonb_build_object('category_id', pg_temp.cat('Food and Stay'), 'bill_date', app.today(), 'paid_to', 'Hotel', 'amount', 100)))::text, true);
select is((select status from public.expense_claims where id = current_setting('t.c2')::uuid), 'approval', 'the claim of the supervisor goes to an admin');
select throws_ok($$ select public.approve_claim(current_setting('t.c2')::uuid, 100) $$, '42501', null, 'they cannot approve it themselves');
select pg_temp.who('a2');
reset role;
update public.finance_settings set bill_needed_above = 100000 where organization_id = pg_temp.org();
set local role authenticated;
select set_config('t.c3', public.submit_claim(pg_temp.org(), null, 'Big buy', null, null, jsonb_build_array(jsonb_build_object('category_id', pg_temp.cat('Programme Material'), 'bill_date', app.today(), 'paid_to', 'Shop', 'amount', 5000.01)))::text, true);
select pg_temp.who('a3');
select is(public.approve_claim(current_setting('t.c3')::uuid, 5000.01), 'approval', 'above the limit an admin must look too');
select pg_temp.who('a4');
select throws_ok($$ select public.approve_claim(current_setting('t.c3')::uuid, 5000.01) $$, '42501', null, 'the accountant sees it but cannot approve');
select throws_ok($$ select public.pay_claim_bills(pg_temp.org(), (select array_agg(id) from public.expense_claim_bills where claim_id = current_setting('t.c1')::uuid), 820.50, current_setting('t.bank')::uuid, app.today(), 'UTR1') $$, '42501', null, 'or pay');
select is((select amount from public.people_to_pay(pg_temp.org())), 820.50, 'but sees who waits to be paid');
select pg_temp.who('a1');
select is(public.approve_claim(current_setting('t.c3')::uuid, 5000.01), 'payment', 'the admin approves');
select throws_ok($$ select public.pay_claim_bills(pg_temp.org(), (select array_agg(id) from public.expense_claim_bills where claim_id = current_setting('t.c2')::uuid), 100, current_setting('t.bank')::uuid, app.today(), 'UTR1') $$, 'P0001', null, 'a claim that is not approved cannot be paid');
select is(public.pay_claim_bills(pg_temp.org(), (select array_agg(id) from public.expense_claim_bills where claim_id = current_setting('t.c1')::uuid and position = 1), 120.50, current_setting('t.bank')::uuid, app.today(), 'UTR1'), 1, 'one bill is paid');
select is((select status from public.expense_claims where id = current_setting('t.c1')::uuid), 'payment', 'the claim stays open');
select throws_ok($$ select public.return_claim((select id from public.expense_claim_bills where claim_id = current_setting('t.c1')::uuid and position = 2), 'Too late for this') $$, 'P0001', null, 'and can no longer be sent back');
select is(public.pay_claim_bills(pg_temp.org(), (select array_agg(id) from public.expense_claim_bills where claim_id = current_setting('t.c1')::uuid and position = 2), 700, current_setting('t.bank')::uuid, app.today(), 'UTR2'), 1, 'the second bill is paid');
select is((select status from public.expense_claims where id = current_setting('t.c1')::uuid), 'paid', 'and the claim is finished');
select is((select count(*) || ' ' || sum(amount) from public.finance_entries where origin = 'claim' and status = 'approved'), '2 820.50', 'each bill is an approved expense');
select throws_ok($$ select public.pay_claim_bills(pg_temp.org(), (select array_agg(id) from public.expense_claim_bills where claim_id = current_setting('t.c1')::uuid), 820.50, current_setting('t.bank')::uuid, app.today(), 'UTR3') $$, 'P0001', null, 'a bill is never paid twice');
select throws_ok($$ update public.finance_entries set amount = 1 where origin = 'claim' $$, 'P0001', null, 'an entry from a claim cannot be edited');
select lives_ok($$ select public.undo_claim_payment((select id from public.expense_claim_bills where reference = 'UTR2'), 'Paid to the wrong person') $$, 'a payment recorded by mistake is undone');
select is((select count(*)::int from public.finance_entries where origin = 'claim'), 1, 'and leaves the accounts');
select public.pay_claim_bills(pg_temp.org(), (select array_agg(id) from public.expense_claim_bills where claim_id = current_setting('t.c1')::uuid and paid_on is null), 700, current_setting('t.bank')::uuid, app.today(), 'UTR4');
select pg_temp.who('b1');
select is((select count(*)::int from public.expense_claims) + (select count(*)::int from public.expense_claim_bills) + (select count(*)::int from public.expense_claim_steps), 0, 'another NGO sees no claim');
select is((select count(*)::int from public.claim_rules(pg_temp.org())), 0, 'and no claim rules');
select throws_ok($$ select public.submit_claim(pg_temp.org(), null, 'From G', null, null, '[{}]') $$, '42501', null, 'and cannot send one');

-- ---------- budgets and reports ----------
select pg_temp.who('a4');
select lives_ok($$ insert into public.program_budget_heads (organization_id, program_id, category_id, amount) values (pg_temp.org(), current_setting('t.prog')::uuid, pg_temp.cat('Office Rent'), 5000) $$, 'the accountant adds a budget head');
select throws_ok($$ insert into public.program_budget_heads (organization_id, program_id, category_id, amount) values (pg_temp.org(), current_setting('t.prog')::uuid, pg_temp.cat('Donation'), 5) $$, '23503', null, 'income is not a budget head');
select is((select spent from public.program_money(pg_temp.org())), 6820.50, 'the program shows what is spent');
select is((select string_agg(category || ' ' || budget || ' ' || spent, ', ') from public.program_heads(current_setting('t.prog')::uuid)), 'Fuel and Travel 0 120.50, Office Rent 5000.00 6000.00, Food and Stay 0 700.00', 'head by head, also without a budget');
select is((select income || ' ' || expense from public.finance_report(pg_temp.org(), 'program', '2000-01-01', '2100-01-01', false) where label is null), '90000.50 300.00', 'the report groups by program');
select is((select sum(income) || ' ' || sum(expense) from public.finance_months(pg_temp.org(), app.today() - 40, app.today(), false)), '90000.50 7120.50', 'the months add up to the same');
select is((select balance from public.finance_summary(pg_temp.org())), 84180.00, 'the balance leaves out the staff advance');
select is((select amount from public.payouts(pg_temp.org(), app.today(), app.today())), 820.50, 'the payout statement shows what a person got back');
select is(app.year_start(pg_temp.org(), '2027-03-31')::text || app.year_start(pg_temp.org(), '2027-04-01')::text, '2026-04-012027-04-01', 'the financial year starts in April');

-- ---------- Tally ----------
select throws_ok($$ select public.create_tally_export(pg_temp.org(), app.today() - 10, app.today(), 1, 1) $$, 'P0001', null, 'an export must match what was previewed');
select set_config('t.x', public.create_tally_export(pg_temp.org(), app.today() - 10, app.today(), 5, 97121)::text, true);
select is((select count(*) || ' ' || count(distinct voucher_no) || ' ' || min(right(voucher_no, 4)) from public.finance_entries where status = 'exported'), '5 5 0001', 'five entries are locked, each with its own number');
select matches((select min(voucher_no) from public.finance_entries), '^OF/\d\d-\d\d/0001$', 'the number has the prefix and the year');
select is((select voucher ->> 'type' from public.finance_entries where amount = 300), 'Journal', 'a staff advance makes a Journal');
select throws_ok($$ update public.finance_entries set narration = 'Changed' where amount = 300 $$, 'P0001', null, 'an exported entry is locked');
select is(public.unlock_tally_export(current_setting('t.x')::uuid, 'Wrong ledger name'), 5, 'the export is unlocked');
update public.finance_entries set narration = 'Corrected' where amount = 300;
select pg_temp.who('a1');
select throws_ok($$ select public.undo_claim_payment((select id from public.expense_claim_bills where reference = 'UTR9'), 'No such bill') $$, '42501', null, 'a payment that does not exist cannot be undone');
select public.review_entries(pg_temp.org(), (select array_agg(id) from public.finance_entries where status = 'pending'), true, 300);
select public.create_tally_export(pg_temp.org(), app.today() - 10, app.today(), 5, 97121);
select is((select count(distinct voucher_no) || ' ' || max(right(voucher_no, 4)) from public.finance_entries where status = 'exported'), '5 0005', 'the numbers stay the same after a new export');
select pg_temp.who('b1');
select is((select count(*)::int from public.tally_exports), 0, 'another NGO sees no export');
select throws_ok($$ select public.unlock_tally_export(current_setting('t.x')::uuid, 'From another NGO') $$, '42501', null, 'and cannot unlock one');

select * from finish();
rollback;
