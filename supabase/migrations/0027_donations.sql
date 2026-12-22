-- ImpactOS 0027: donations. A donation that has been received makes one income entry in Finance, by itself, and keeps it
-- up to date. The status list is the NGO's own; what the app needs is only how a status behaves:
--   received  the money is there: it counts, it goes to Finance and may get a receipt
--   waiting   such as a cheque that has not cleared
--   failed    did not clear, or cancelled

create table public.fundraising_settings (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  -- Where donations go in Finance. Empty means the first one that is switched on.
  general_category_id uuid, grant_category_id uuid, corpus_category_id uuid,
  bank_source_id uuid, cash_source_id uuid, foreign_source_id uuid,
  -- Cash gifts above this amount get no tax benefit.
  cash_limit numeric(14, 2) not null default 2000 check (cash_limit >= 0),
  -- Wording of the receipt. It is copied into each receipt, so an old receipt never changes.
  tax_note text not null check (char_length(tax_note) <= 1200),
  tax_note_hi text not null check (char_length(tax_note_hi) <= 1200),
  thanks_note text not null default '' check (char_length(thanks_note) <= 600),
  thanks_note_hi text not null default '' check (char_length(thanks_note_hi) <= 600),
  signatory_name text check (char_length(signatory_name) <= 120),
  signatory_title text check (char_length(signatory_title) <= 120),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, general_category_id) references public.finance_categories (organization_id, id),
  foreign key (organization_id, grant_category_id) references public.finance_categories (organization_id, id),
  foreign key (organization_id, corpus_category_id) references public.finance_categories (organization_id, id),
  foreign key (organization_id, bank_source_id) references public.payment_sources (organization_id, id),
  foreign key (organization_id, cash_source_id) references public.payment_sources (organization_id, id),
  foreign key (organization_id, foreign_source_id) references public.payment_sources (organization_id, id)
);
call app.standard_table('public.fundraising_settings');

create function app.check_fundraising_settings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.finance_categories c where c.id in (new.general_category_id, new.grant_category_id, new.corpus_category_id) and c.kind <> 'income') then
    raise exception 'Choose an income category' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.fundraising_settings for each row execute function app.check_fundraising_settings();
create policy read on public.fundraising_settings for select to authenticated
  using (organization_id in (select app.orgs_can('fundraising.donation.view')) or organization_id in (select app.orgs_can('fundraising.setup')));
create policy edit on public.fundraising_settings for update to authenticated
  using (organization_id in (select app.orgs_can('fundraising.setup'))) with check (organization_id in (select app.orgs_can('fundraising.setup')));
grant select, update (general_category_id, grant_category_id, corpus_category_id, bank_source_id, cash_source_id, foreign_source_id, cash_limit,
  tax_note, tax_note_hi, thanks_note, thanks_note_hi, signatory_name, signatory_title) on public.fundraising_settings to authenticated;

-- The tax wording is only a start. The NGO's accountant must approve it before real use.
create function app.add_fundraising_defaults(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.fundraising_settings (organization_id, tax_note, tax_note_hi, thanks_note, thanks_note_hi) values (p_org,
    'This donation may be claimed as a deduction under section 133 of the Income-tax Act, 2025 (earlier section 80G of the Income-tax Act, 1961), within the limits of the Act. The donor claims it with the certificate of donation (Form 114) that we give after filing the yearly statement of donations (Form 113).',
    'इस दान पर आयकर अधिनियम, 2025 की धारा 133 (पहले आयकर अधिनियम, 1961 की धारा 80G) के अंतर्गत, अधिनियम की सीमाओं में, कटौती का दावा किया जा सकता है। दाता यह दावा दान के प्रमाणपत्र (फ़ॉर्म 114) से करते हैं, जो हम दान का वार्षिक विवरण (फ़ॉर्म 113) जमा करने के बाद देते हैं।',
    'Thank you for your support.', 'आपके सहयोग के लिए धन्यवाद।')
  on conflict do nothing;
  update public.fundraising_settings s set
    general_category_id = coalesce(general_category_id, (select id from public.finance_categories where organization_id = p_org and kind = 'income' and label = 'Donation')),
    grant_category_id = coalesce(grant_category_id, (select id from public.finance_categories where organization_id = p_org and kind = 'income' and label = 'Grant Income')),
    bank_source_id = coalesce(bank_source_id, (select id from public.payment_sources where organization_id = p_org and tally_group = 'Bank Accounts' order by sort, label limit 1)),
    cash_source_id = coalesce(cash_source_id, (select id from public.payment_sources where organization_id = p_org and tally_group = 'Cash-in-Hand' order by sort, label limit 1))
   where organization_id = p_org;
end $$;

create table public.donations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  donor_id uuid not null,
  donated_on date not null,
  currency text not null default 'INR' check (currency ~ '^[A-Z]{3}$'),
  amount numeric(14, 2) not null check (amount > 0),
  exchange_rate numeric(12, 6) not null default 1 check (exchange_rate > 0),
  amount_inr numeric(14, 2) not null generated always as (round(amount * exchange_rate, 2)) stored,
  method_id uuid not null,
  instrument_date date,
  reference text check (char_length(reference) <= 80),
  bank_details text check (char_length(bank_details) <= 200),
  plan_id uuid not null,
  purpose_id uuid,
  category_id uuid not null,
  source_id uuid,
  program_id uuid,
  -- The bank account or cash box it went to. Empty means the one in the settings.
  account_id uuid,
  -- The donor asks for the tax benefit.
  tax_benefit boolean not null default true,
  -- From the donor's tax status on the day it was recorded.
  is_foreign boolean not null default false,
  status_id uuid not null,
  remarks text check (char_length(remarks) <= 2000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (currency <> 'INR' or exchange_rate = 1),
  check (round(amount * exchange_rate, 2) > 0),
  unique (organization_id, id),
  foreign key (organization_id, donor_id) references public.donors (organization_id, id),
  foreign key (organization_id, method_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, plan_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, purpose_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, category_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, source_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, status_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, program_id) references public.programs (organization_id, id),
  foreign key (organization_id, account_id) references public.payment_sources (organization_id, id)
);
create index donations_date on public.donations (organization_id, donated_on desc);
create index donations_donor on public.donations (donor_id, donated_on desc);
create index donations_status on public.donations (status_id);
create index donations_program on public.donations (program_id) where program_id is not null;
call app.standard_table('public.donations');

create table public.donation_status_changes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  donation_id uuid not null,
  from_status_id uuid not null,
  to_status_id uuid not null,
  changed_on date not null,
  reason text check (char_length(reason) <= 500),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, donation_id) references public.donations (organization_id, id) on delete cascade,
  foreign key (organization_id, from_status_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, to_status_id) references public.lookup_values (organization_id, id)
);
create index donation_status_changes_donation on public.donation_status_changes (donation_id, created_at desc);
call app.standard_table('public.donation_status_changes', 'none');

create function app.behaviour(p_value uuid) returns text
language sql stable security definer set search_path = '' as $$ select behaviour from public.lookup_values where id = p_value $$;

create function app.check_donation() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  j jsonb; o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end;
  c record; d public.donors;
begin
  if new.currency = 'INR' then new.exchange_rate := 1; end if;
  j := to_jsonb(new);
  if tg_op = 'INSERT' then
    select * into d from public.donors where id = new.donor_id and organization_id = new.organization_id;
    if not found or d.trashed_at is not null then raise exception 'This donor is in the trash' using hint = 'donorTrashed'; end if;
    new.is_foreign := app.behaviour(d.tax_status_id) = 'foreign';
  elsif new.donor_id <> old.donor_id then
    raise exception 'A donation cannot move to another donor' using errcode = '42501';
  end if;
  for c in select * from (values ('method_id', 'payment_method'), ('plan_id', 'donation_plan'), ('purpose_id', 'donation_purpose'),
      ('category_id', 'donation_category'), ('source_id', 'donor_source'), ('status_id', 'donation_status')) x (col, list)
  loop
    if j ->> c.col is not null and not app.in_list(new.organization_id, (j ->> c.col)::uuid, c.list, j -> c.col is distinct from o -> c.col) then
      raise exception 'Choose from the list' using hint = 'listChoice', detail = c.col;
    end if;
  end loop;
  if new.donated_on > app.today() and j -> 'donated_on' is distinct from o -> 'donated_on' then
    raise exception 'The date is in the future' using hint = 'dateFuture', detail = 'donated_on';
  end if;
  if new.account_id is not null and j -> 'account_id' is distinct from o -> 'account_id'
     and not exists (select 1 from public.payment_sources s where s.id = new.account_id and s.active) then
    raise exception 'Choose an active account' using hint = 'listChoice', detail = 'account_id';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.donations for each row execute function app.check_donation();

-- Writes, corrects or takes back the one income entry of a donation. An entry that has gone to Tally cannot change.
create function app.post_donation(p_donation uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.donations; s public.fundraising_settings; e public.finance_entries; n public.finance_entries;
begin
  select * into d from public.donations where id = p_donation;
  select * into e from public.finance_entries where organization_id = d.organization_id and origin = 'donation' and origin_id = d.id for update;
  if app.behaviour(d.status_id) <> 'received' then
    if e.id is null then return; end if;
    if e.status = 'exported' then raise exception 'It has gone to Tally' using hint = 'entryExported'; end if;
    delete from public.finance_entries where id = e.id;
    return;
  end if;
  if not app.org_has_module(d.organization_id, 'finance') then return; end if;
  select * into s from public.fundraising_settings where organization_id = d.organization_id;
  n.category_id := (select c.id from public.finance_categories c where c.organization_id = d.organization_id and c.kind = 'income' and c.active
    order by c.id is not distinct from (case app.behaviour(d.category_id) when 'grant' then s.grant_category_id when 'corpus' then s.corpus_category_id else s.general_category_id end) desc,
             c.id is not distinct from s.general_category_id desc, c.sort, c.label limit 1);
  n.source_id := coalesce(d.account_id, (select p.id from public.payment_sources p where p.organization_id = d.organization_id and p.active and p.voucher_type = 'payment_receipt'
    order by p.id is not distinct from (case when d.is_foreign then s.foreign_source_id when app.behaviour(d.method_id) = 'cash' then s.cash_source_id else s.bank_source_id end) desc,
             p.id is not distinct from s.bank_source_id desc, p.sort, p.label limit 1));
  if n.category_id is null or n.source_id is null then raise exception 'Finance has no income category or account' using hint = 'financeSetup'; end if;
  n.party := (select x.name from public.donors x where x.id = d.donor_id);
  n.narration := left(concat_ws(', ',
    (select v.label from public.lookup_values v where v.id = d.category_id) || ' received by ' || (select v.label from public.lookup_values v where v.id = d.method_id),
    'ref ' || nullif(btrim(d.reference), ''), 'for ' || (select v.label from public.lookup_values v where v.id = coalesce(d.purpose_id, d.plan_id)),
    case when d.currency <> 'INR' then format('%s %s at %s', d.currency, d.amount, trim_scale(d.exchange_rate)) end), 600);
  if e.id is null then
    insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, program_id, party, amount, narration, origin, origin_id)
      values (d.organization_id, 'income', d.donated_on, n.category_id, n.source_id, d.program_id, n.party, d.amount_inr, n.narration, 'donation', d.id);
  elsif (e.entry_date, e.category_id, e.source_id, e.program_id, e.party, e.amount, e.narration)
        is distinct from (d.donated_on, n.category_id, n.source_id, d.program_id, n.party, d.amount_inr, n.narration) then
    if e.status = 'exported' then raise exception 'It has gone to Tally' using hint = 'entryExported'; end if;
    update public.finance_entries set entry_date = d.donated_on, category_id = n.category_id, source_id = n.source_id, program_id = d.program_id, party = n.party,
      amount = d.amount_inr, narration = n.narration, status = 'pending', reviewed_by = null, reviewed_at = null, review_note = null where id = e.id;
  end if;
end $$;

create function app.donation_saved() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Only a change of the money side touches Finance, so a remark can still be added after the Tally export.
  if tg_op = 'INSERT' or (new.donated_on, new.amount, new.currency, new.exchange_rate, new.method_id, new.reference, new.plan_id, new.purpose_id, new.category_id, new.program_id, new.account_id, new.status_id)
     is distinct from (old.donated_on, old.amount, old.currency, old.exchange_rate, old.method_id, old.reference, old.plan_id, old.purpose_id, old.category_id, old.program_id, old.account_id, old.status_id) then
    perform app.post_donation(new.id);
  end if;
  return null;
end $$;
create trigger d_finance after insert or update on public.donations for each row execute function app.donation_saved();

-- When Fundraising or Finance is switched on: starting settings, and entries for donations recorded before Finance.
create function app.fundraising_switched_on() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  perform app.add_fundraising_defaults(new.organization_id);
  if new.module = 'finance' then
    for r in select id from public.donations where organization_id = new.organization_id loop perform app.post_donation(r.id); end loop;
  end if;
  return null;
end $$;
create trigger e_fundraising after insert on public.organization_modules for each row when (new.module in ('fundraising', 'finance')) execute function app.fundraising_switched_on();
select app.add_fundraising_defaults(id) from public.organizations;

create policy read on public.donations for select to authenticated using (organization_id in (select app.orgs_can('fundraising.donation.view')));
create policy add on public.donations for insert to authenticated with check (organization_id in (select app.orgs_can('fundraising.donation.add')));
create policy edit on public.donations for update to authenticated
  using (organization_id in (select app.orgs_can('fundraising.donation.add'))) with check (organization_id in (select app.orgs_can('fundraising.donation.add')));
-- The status changes only through set_donation_status. Nothing is deleted: a mistake gets the status Cancelled.
grant select, insert (organization_id, donor_id, donated_on, currency, amount, exchange_rate, method_id, instrument_date, reference, bank_details, plan_id, purpose_id,
                      category_id, source_id, program_id, account_id, tax_benefit, status_id, remarks),
  update (donated_on, currency, amount, exchange_rate, method_id, instrument_date, reference, bank_details, plan_id, purpose_id,
          category_id, source_id, program_id, account_id, tax_benefit, remarks) on public.donations to authenticated;
create policy read on public.donation_status_changes for select to authenticated using (exists (select 1 from public.donations d where d.id = donation_id));
grant select on public.donation_status_changes to authenticated;

-- The accounts a donation can go to: names only, for people who record donations but may not open Finance.
create function public.donation_accounts(p_org uuid) returns table (id uuid, name text, active boolean)
language sql stable security definer set search_path = '' as $$
  select s.id, s.label, s.active from public.payment_sources s
   where s.organization_id = p_org and s.voucher_type = 'payment_receipt' and app.org_has_module(p_org, 'finance')
     and (p_org in (select app.orgs_can('fundraising.donation.view')) or p_org in (select app.orgs_can('fundraising.setup'))) order by s.sort, s.label $$;
create function public.donation_finance_categories(p_org uuid) returns table (id uuid, name text, active boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.label, c.active from public.finance_categories c
   where c.organization_id = p_org and c.kind = 'income' and app.org_has_module(p_org, 'finance') and p_org in (select app.orgs_can('fundraising.setup')) order by c.sort, c.label $$;

revoke all on function app.check_fundraising_settings(), app.add_fundraising_defaults(uuid), app.behaviour(uuid), app.check_donation(), app.post_donation(uuid),
  app.donation_saved(), app.fundraising_switched_on() from public;
revoke all on function public.donation_accounts(uuid), public.donation_finance_categories(uuid) from public, anon;
grant execute on function public.donation_accounts(uuid), public.donation_finance_categories(uuid) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'donations', 120, $json${
  "lists": [
    {"key":"payment_method","name":"Payment Method","name_hi":"भुगतान का तरीका","behaviours":["bank","cash"],"values":[
      {"key":"upi","label":"UPI","behaviour":"bank"},{"key":"neft","label":"NEFT","behaviour":"bank"},{"key":"rtgs","label":"RTGS","behaviour":"bank"},{"key":"imps","label":"IMPS","behaviour":"bank"},
      {"key":"cheque_dd","label":"Cheque/DD","label_hi":"चेक/डीडी","behaviour":"bank"},{"key":"cash","label":"Cash","label_hi":"नकद","behaviour":"cash"},{"key":"card","label":"Credit / Debit Card","behaviour":"bank"},
      {"key":"online","label":"Online","behaviour":"bank"},{"key":"international_wire","label":"International Wire","behaviour":"bank"},{"key":"others","label":"Others","behaviour":"bank"}]},
    {"key":"donation_status","name":"Transaction Status","name_hi":"लेन-देन की स्थिति","behaviours":["received","waiting","failed"],"values":[
      {"key":"received","label":"Received","label_hi":"प्राप्त","behaviour":"received"},{"key":"deposited","label":"Deposited, not cleared","label_hi":"जमा, क्लियर नहीं","behaviour":"waiting"},
      {"key":"completed","label":"Completed","label_hi":"पूरा","behaviour":"received"},{"key":"did_not_clear","label":"Did Not Clear","label_hi":"क्लियर नहीं हुआ","behaviour":"failed"},
      {"key":"cancelled","label":"Cancelled","label_hi":"रद्द","behaviour":"failed"}]},
    {"key":"donation_plan","name":"Donation Plan","name_hi":"दान योजना","values":[{"key":"general","label":"General","label_hi":"सामान्य"},{"key":"village_adoption","label":"Village adoption","label_hi":"ग्राम गोद लेना"},{"key":"school_support","label":"School support","label_hi":"विद्यालय सहयोग"}]},
    {"key":"donation_purpose","name":"Donation Purpose","name_hi":"दान का उद्देश्य","values":[{"key":"general","label":"General","label_hi":"सामान्य"},{"key":"education","label":"Education","label_hi":"शिक्षा"},
      {"key":"water_sanitation","label":"Water and sanitation","label_hi":"जल और स्वच्छता"},{"key":"relief","label":"Relief","label_hi":"राहत"}]},
    {"key":"donation_category","name":"Donation Category","name_hi":"दान की श्रेणी","behaviours":["general","corpus","grant"],"values":[
      {"key":"donation","label":"Donation","label_hi":"दान","behaviour":"general"},{"key":"grant","label":"Grant","label_hi":"अनुदान","behaviour":"grant"},{"key":"endowment","label":"Corpus or endowment","label_hi":"कॉर्पस निधि","behaviour":"corpus"}]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'donations';
