-- Fundraising (migrations 0026 to 0029): donors, donations and their Finance entry, receipts, gifts of goods, links and
-- the summary. Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(77);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@r.example', now()), ('00000000-0000-0000-0000-0000000000a2', 'raiser@r.example', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'accounts@r.example', now()), ('00000000-0000-0000-0000-0000000000a4', 'field@r.example', now()),
  ('00000000-0000-0000-0000-0000000000b1', 'admin@s.example', now());
update public.profiles set full_name = initcap(split_part((select email from auth.users u where u.id = profiles.id), '@', 1)) where id::text like '00000000-0000-0000-0000-0000000000%';
create function pg_temp.org() returns uuid language sql stable as $$ select current_setting('t.r')::uuid $$;
create function pg_temp.g(p text) returns uuid language sql stable as $$ select current_setting('t.' || p)::uuid $$;
create function pg_temp.who(p text) returns void language sql as $$ select set_config('request.jwt.claims', format('{"sub":"00000000-0000-0000-0000-0000000000%s"}', p), true) $$;
create function pg_temp.val(p_list text, p_key text) returns uuid language sql stable as $$
  select v.id from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = current_setting('t.r')::uuid and l.key = p_list and v.key = p_key $$;
create function pg_temp.entries(p_donation text) returns bigint language sql stable security definer as $$ select count(*) from public.finance_entries where origin = 'donation' and origin_id = current_setting('t.' || p_donation)::uuid $$;
grant execute on all functions in schema pg_temp to authenticated;

set local role authenticated;
select pg_temp.who('b1');
select set_config('t.s', public.create_organization('Org S', 'S', 'org-s-test')::text, true);
select pg_temp.who('a1');
select set_config('t.r', public.create_organization('Org R', 'R', 'org-r-test')::text, true);
select set_config('t.ho', (select id::text from public.branches where organization_id = pg_temp.org()), true);
select set_config('t.ind', (select id::text from public.record_types where organization_id = pg_temp.org() and entity = 'donor' and key = 'individual'), true);
select set_config('t.me', app.my_member_id(pg_temp.org())::text, true);
insert into public.invitations (organization_id, email, role_id, modules, main_branch_id, token_hash)
  select pg_temp.org(), x.email, (select id from public.roles where organization_id = pg_temp.org() and key = x.role), x.modules, pg_temp.g('ho'), encode(sha256(convert_to(x.token, 'UTF8')), 'hex')
    from (values ('raiser@r.example', 'fundraiser', array['fundraising'], 'r-2'), ('accounts@r.example', 'accountant', array['finance'], 'r-3'), ('field@r.example', 'field_worker', array['program'], 'r-4')) x (email, role, modules, token);
select pg_temp.who('a2'); select public.accept_invitation('r-2');
select pg_temp.who('a3'); select public.accept_invitation('r-3');
select pg_temp.who('a4'); select public.accept_invitation('r-4');

-- ---------- donors ----------
select pg_temp.who('a2');
select lives_ok($$ insert into public.donors (organization_id, type_id, name, registered_on, status_id, tax_status_id, email, data) values
  (pg_temp.org(), pg_temp.g('ind'), 'Meera Kulkarni', '2026-04-20', pg_temp.val('donor_status', 'active'), pg_temp.val('donor_tax_status', 'local'), 'meera@example.org', '{"title":"ms","country":"india","city_or_taluk":"Ranchi","address_first_line":"Main Road","date_of_birth":"1990-01-02"}'),
  (pg_temp.org(), pg_temp.g('ind'), 'John Smith', '2026-05-01', pg_temp.val('donor_status', 'active'), pg_temp.val('donor_tax_status', 'foreign'), null, '{"country":"united_kingdom"}') $$, 'a fundraiser adds donors');
select set_config('t.meera', (select id::text from public.donors where name = 'Meera Kulkarni'), true);
select set_config('t.john', (select id::text from public.donors where name = 'John Smith'), true);
select ok((select file_no ~ '^D[0-9]{4}0001$' from public.donors where id = pg_temp.g('meera')), 'each gets a number');
select throws_ok($$ insert into public.donors (organization_id, type_id, name, status_id, tax_status_id, data) values (pg_temp.org(), pg_temp.g('ind'), 'No country', pg_temp.val('donor_status', 'active'), pg_temp.val('donor_tax_status', 'local'), '{}') $$, '22023', 'Country is needed', 'the required fields are checked');
select throws_ok($$ insert into public.donors (organization_id, type_id, name, status_id, tax_status_id, data) values (pg_temp.org(), pg_temp.g('ind'), 'Bad', pg_temp.val('donor_tax_status', 'local'), pg_temp.val('donor_tax_status', 'local'), '{"country":"india"}') $$, '22023', null, 'a status comes from its own list');
select lives_ok($$ insert into public.donor_private (donor_id, organization_id, pan_encrypted, pan_last4, pan_hash) values (pg_temp.g('meera'), pg_temp.org(), 'secret', '234F', 'h1') $$, 'the PAN is kept apart');
select throws_ok($$ insert into public.donor_private (donor_id, organization_id, pan_encrypted, pan_last4, pan_hash) values (pg_temp.g('john'), pg_temp.org(), 'secret', '234F', 'h1') $$, '23505', null, 'the same PAN is found on a second donor');
select lives_ok($$ insert into public.donor_entries (organization_id, donor_id, section_id, data) values (pg_temp.org(), pg_temp.g('meera'), (select id from public.form_sections where entity = 'donor' and key = 'occasions'),
  jsonb_build_object('occasions__type', 'anniversary', 'occasions__date', to_char(app.today() - interval '10 years' + interval '5 days', 'YYYY-MM-DD'))) $$, 'a special day is added');
select is((select occasion from public.upcoming_occasions(pg_temp.org(), 10) where occasion = 'anniversary'), 'anniversary', 'and comes up in the list of coming days');
select is((select count(*)::int from public.upcoming_occasions(pg_temp.org(), 2) where occasion = 'anniversary'), 0, 'but not too early');

-- ---------- donations and Finance ----------
create function pg_temp.give(p_donor text, p_amount numeric, p_method text default 'upi', p_status text default 'received', p_currency text default 'INR', p_rate numeric default 1, p_category text default 'donation') returns uuid
language sql as $$ insert into public.donations (organization_id, donor_id, donated_on, currency, amount, exchange_rate, method_id, reference, plan_id, category_id, status_id)
  values (pg_temp.org(), pg_temp.g(p_donor), app.today() - 1, p_currency, p_amount, p_rate, pg_temp.val('payment_method', p_method), 'REF1', pg_temp.val('donation_plan', 'general'), pg_temp.val('donation_category', p_category), pg_temp.val('donation_status', p_status)) returning id $$;
grant execute on all functions in schema pg_temp to authenticated;
select set_config('t.d1', pg_temp.give('meera', 10000)::text, true);
select is(pg_temp.entries('d1')::int, 1, 'a received donation makes one Finance entry');
select is((select count(*)::int from public.finance_entries), 0, 'which the fundraiser cannot open');
select pg_temp.who('a3');
select is((select format('%s %s %s %s %s', kind, amount, party, status, (select label from public.finance_categories c where c.id = category_id)) from public.finance_entries where origin_id = pg_temp.g('d1')), 'income 10000.00 Meera Kulkarni pending Donation', 'with the donor, amount and category');
select is((select s.label from public.finance_entries e join public.payment_sources s on s.id = e.source_id where e.origin_id = pg_temp.g('d1')), 'Bank Account', 'in the bank');
select throws_ok($$ update public.finance_entries set amount = 5 where origin_id = pg_temp.g('d1') $$, 'P0001', null, 'the accountant cannot change it there');
select is((select count(*)::int from public.donors) + (select count(*)::int from public.donations), 0, 'and does not see donors');
select pg_temp.who('a2');
select lives_ok($$ update public.donations set amount = 12000 where id = pg_temp.g('d1') $$, 'the fundraiser corrects the amount');
select pg_temp.who('a3');
select is((select format('%s %s', count(*), sum(amount)) from public.finance_entries where origin_id = pg_temp.g('d1')), '1 12000.00', 'Finance follows, still with one entry');
select pg_temp.who('a2');
select set_config('t.cash', pg_temp.give('meera', 5000, 'cash')::text, true);
select set_config('t.cheque', pg_temp.give('meera', 25000, 'cheque_dd', 'deposited')::text, true);
select set_config('t.grant', pg_temp.give('meera', 300000, 'rtgs', 'received', 'INR', 1, 'grant')::text, true);
select set_config('t.gbp', pg_temp.give('john', 100, 'international_wire', 'received', 'GBP', 110.255)::text, true);
select is(pg_temp.entries('cheque')::int, 0, 'a cheque that has not cleared is not in Finance');
select is((select amount_inr from public.donations where id = pg_temp.g('gbp')), 11025.50, 'foreign money is worked out in rupees');
select is((select is_foreign from public.donations where id = pg_temp.g('gbp')), true, 'and marked as foreign');
select pg_temp.who('a3');
select is((select s.label from public.finance_entries e join public.payment_sources s on s.id = e.source_id where e.origin_id = pg_temp.g('cash')), 'Cash', 'cash goes to Cash');
select is((select c.label from public.finance_entries e join public.finance_categories c on c.id = e.category_id where e.origin_id = pg_temp.g('grant')), 'Grant Income', 'a grant goes to Grant Income');
select pg_temp.who('a2');
select throws_ok($$ select pg_temp.give('meera', 10, 'general') $$, null, null, 'a payment method is needed');
select throws_ok($$ insert into public.donations (organization_id, donor_id, donated_on, amount, method_id, plan_id, category_id, status_id) values (pg_temp.org(), pg_temp.g('meera'), app.today() + 1, 5, pg_temp.val('payment_method', 'upi'), pg_temp.val('donation_plan', 'general'), pg_temp.val('donation_category', 'donation'), pg_temp.val('donation_status', 'received')) $$, 'P0001', null, 'a donation cannot be in the future');
select throws_ok($$ update public.donations set status_id = pg_temp.val('donation_status', 'cancelled') where id = pg_temp.g('d1') $$, '42501', null, 'the status changes only with its own function');
select throws_ok($$ delete from public.donations $$, '42501', null, 'nothing is deleted');
select is(public.set_donation_status(pg_temp.org(), array[pg_temp.g('cheque')], pg_temp.val('donation_status', 'completed')), 1, 'the cheque clears');
select is(pg_temp.entries('cheque')::int, 1, 'and now goes to Finance');
select is((select count(*)::int from public.donation_status_changes where donation_id = pg_temp.g('cheque')), 1, 'the change is kept');
select throws_ok($$ select public.set_donation_status(pg_temp.org(), array[pg_temp.g('cheque')], pg_temp.val('donation_status', 'did_not_clear')) $$, 'P0001', 'Say why', 'a failed payment needs a reason');
select is(public.set_donation_status(pg_temp.org(), array[pg_temp.g('cheque')], pg_temp.val('donation_status', 'did_not_clear'), null, 'Bounced'), 1, 'it bounces');
select is(pg_temp.entries('cheque')::int, 0, 'and leaves Finance');

-- ---------- receipts ----------
select is(public.donation_tax_check(pg_temp.g('d1')), 'noRegistration', 'without a registration there is no tax benefit');
select pg_temp.who('a1');
update public.organization_details set reg_80g_number = 'SAMPLE-80G', reg_80g_valid_until = '2099-03-31', pan = 'AAATA0000A' where organization_id = pg_temp.org();
select pg_temp.who('a2');
select is(public.donation_tax_check(pg_temp.g('d1')), null, 'with it there is');
select is(public.donation_tax_check(pg_temp.g('cash')), 'cash', 'but not for much cash');
select is(public.donation_tax_check(pg_temp.g('gbp')), 'foreign', 'or a foreign gift');
select set_config('t.r1', public.issue_receipt(pg_temp.g('d1'))::text, true);
select ok((select number ~ '^R/[0-9]{4}/0001$' and tax_benefit and amount = 12000 from public.donation_receipts where id = pg_temp.g('r1')), 'the receipt has a number, the amount and the benefit');
select is((select details #>> '{donor,name}' from public.donation_receipts where id = pg_temp.g('r1')), 'Ms Meera Kulkarni', 'and the donor''s name');
select is((select details #>> '{donor,address}' from public.donation_receipts where id = pg_temp.g('r1')), 'Main Road, Ranchi, India', 'and address');
select throws_ok($$ select donor_pan_encrypted from public.donation_receipts $$, '42501', null, 'the encrypted PAN stays closed');
select throws_ok($$ select public.issue_receipt(pg_temp.g('d1')) $$, 'P0001', 'It has a receipt', 'there is one receipt at a time');
select throws_ok($$ select public.issue_receipt(pg_temp.g('cheque')) $$, 'P0001', 'The money has not been received', 'and none for money that did not come');
select throws_ok($$ select public.issue_receipt(pg_temp.g('gbp')) $$, 'P0001', 'The FCRA registration is missing', 'a foreign gift needs the FCRA details');
select throws_ok($$ update public.donations set amount = 1 where id = pg_temp.g('d1') $$, 'P0001', 'It has a receipt', 'the amount is locked by the receipt');
select lives_ok($$ update public.donations set remarks = 'Thanked by phone' where id = pg_temp.g('d1') $$, 'a remark is not');
select throws_ok($$ update public.donation_receipts set amount = 1 $$, '42501', null, 'a receipt cannot be changed');
update public.donors set name = 'Meera K' where id = pg_temp.g('meera');
select is((select details #>> '{donor,name}' from public.donation_receipts where id = pg_temp.g('r1')), 'Ms Meera Kulkarni', 'a later change of name does not touch it');
select lives_ok($$ select public.receipt_sent(pg_temp.g('r1'), 'meera@example.org') $$, 'it is marked as sent');
select throws_ok($$ select public.cancel_receipt(pg_temp.g('r1'), '') $$, 'P0001', 'Say why', 'cancelling needs a reason');
select lives_ok($$ select public.cancel_receipt(pg_temp.g('r1'), 'Wrong amount') $$, 'it is cancelled');
select set_config('t.r2', public.issue_receipt(pg_temp.g('d1'))::text, true);
select ok((select number ~ '0002$' from public.donation_receipts where id = pg_temp.g('r2')), 'the next receipt has the next number');
select is((select count(*)::int from public.donation_receipts where donation_id = pg_temp.g('d1')), 2, 'and the cancelled one is kept');
select throws_ok($$ select public.set_donation_status(pg_temp.org(), array[pg_temp.g('d1')], pg_temp.val('donation_status', 'deposited')) $$, 'P0001', 'Say why', 'taking the money back also needs a reason');
select lives_ok($$ select public.set_donation_status(pg_temp.org(), array[pg_temp.g('d1')], pg_temp.val('donation_status', 'cancelled'), null, 'Paid back') $$, 'a donation is cancelled');
select is((select cancel_reason from public.donation_receipts where id = pg_temp.g('r2')), 'Paid back', 'its receipt too');
select is(pg_temp.entries('d1')::int, 0, 'and its Finance entry is gone');

-- an entry that went to Tally cannot be taken back
select pg_temp.who('a1');
select public.review_entries(pg_temp.org(), array[(select id from public.finance_entries where origin_id = pg_temp.g('grant'))], true, 300000);
select public.create_tally_export(pg_temp.org(), app.today() - 1, app.today(), 1, 300000);
select pg_temp.who('a2');
select throws_ok($$ select public.set_donation_status(pg_temp.org(), array[pg_temp.g('grant')], pg_temp.val('donation_status', 'cancelled'), null, 'Oops') $$, 'P0001', 'It has gone to Tally', 'after the Tally export the money stays');
select lives_ok($$ update public.donations set remarks = 'Letter sent' where id = pg_temp.g('grant') $$, 'but a remark can be added');
select throws_ok($$ update public.donations set amount = 1 where id = pg_temp.g('grant') $$, 'P0001', 'It has gone to Tally', 'and the amount cannot change');

-- ---------- goods, links, contact ----------
insert into public.in_kind_donations (organization_id, donor_id, donated_on, item_id, quantity, unit_id, description, value_inr)
  values (pg_temp.org(), pg_temp.g('meera'), app.today(), pg_temp.val('in_kind_item', 'blankets'), 60, pg_temp.val('in_kind_unit', 'numbers'), 'For the winter', 18000);
select set_config('t.gift', (select id::text from public.in_kind_donations), true);
select set_config('t.r3', public.issue_in_kind_receipt(pg_temp.g('gift'))::text, true);
select ok((select number ~ '^NF/' and not tax_benefit from public.donation_receipts where id = pg_temp.g('r3')), 'goods get their own receipt, without tax benefit');
select throws_ok($$ update public.in_kind_donations set value_inr = 1 $$, 'P0001', 'It has a receipt', 'which locks the value');
select lives_ok($$ select public.cancel_in_kind(pg_temp.g('gift'), 'Entered twice') $$, 'a gift is cancelled');
select ok((select cancelled_at is not null from public.donation_receipts where id = pg_temp.g('r3')), 'with its receipt');
select lives_ok($$ insert into public.donor_engagements (organization_id, donor_id, member_id, engaged_on, type_id, medium_id, subject, direction) values
  (pg_temp.org(), pg_temp.g('meera'), app.my_member_id(pg_temp.org()), app.today(), pg_temp.val('engagement_type', 'thanks_letter'), pg_temp.val('engagement_medium', 'email'), 'Thank you', 'to_donor') $$, 'a letter is recorded');
select pg_temp.who('a1');
insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (pg_temp.org(), (select id from public.record_types where entity = 'beneficiary' and key = 'individual' and organization_id = pg_temp.org()), 'Anjali', pg_temp.g('ho'),
  '{"country":"india","state":"jharkhand","district":"Hazaribagh","city_or_taluk":"Barhi","purpose_of_visit":"awareness","date_of_birth":"2015-03-04","gender":"female"}');
select set_config('t.anjali', (select id::text from public.beneficiaries where name = 'Anjali'), true);
select lives_ok($$ insert into public.donor_beneficiaries (organization_id, donor_id, beneficiary_id) values (pg_temp.org(), pg_temp.g('meera'), pg_temp.g('anjali')) $$, 'a donor is linked to a beneficiary');
select pg_temp.who('a2');
select is((select count(*)::int from public.donor_beneficiaries), 1, 'the fundraiser sees the link');
select is((select count(*)::int from public.beneficiaries), 0, 'but not the beneficiary');

-- ---------- the funder of a program ----------
select pg_temp.who('a1');
select lives_ok($$ insert into public.programs (organization_id, name, theme_id, branch_id, manager_id, status_id, starts_on, donor_id) values (pg_temp.org(), 'Safe schools', pg_temp.val('program_theme', 'education'), pg_temp.g('ho'), pg_temp.g('me'),
  pg_temp.val('program_status', 'active'), '2026-04-01', pg_temp.g('meera')) $$, 'a program gets a donor as funder');
select is((select funder from public.programs), 'Meera K', 'the name is filled in');
update public.donors set name = 'Meera Kulkarni' where id = pg_temp.g('meera');
select is((select funder from public.programs), 'Meera Kulkarni', 'and follows a correction');

-- ---------- the summary, and other people ----------
select is((select sum(amount) from public.donation_summary(pg_temp.org(), app.today() - 30, app.today()) where part = 'method'), 316025.50, 'the summary adds only received money');
select is((select amount from public.donation_summary(pg_temp.org(), app.today() - 30, app.today()) where part = 'foreign' and key = 'true'), 11025.50, 'foreign money apart');
select is((select count(*)::int from public.donor_totals(pg_temp.org(), app.today() - 30, app.today(), 20000)), 1, 'one donor gave more than 20,000');
select pg_temp.who('a4');
select is((select count(*)::int from public.donors) + (select count(*)::int from public.donations) + (select count(*)::int from public.donor_engagements) + (select count(*)::int from public.donation_receipts), 0, 'a field worker sees nothing of Fundraising');
select is((select count(*)::int from public.donation_accounts(pg_temp.org())), 0, 'not even the accounts');
select pg_temp.who('b1');
select is((select count(*)::int from public.donors) + (select count(*)::int from public.donations) + (select count(*)::int from public.donation_receipts), 0, 'another NGO sees nothing');
select throws_ok($$ select public.issue_receipt(pg_temp.g('cash')) $$, '42501', null, 'and can give no receipt');

select * from finish();
rollback;
