-- ImpactOS 0011: categories, payment sources and settings. Each NGO changes them freely; nothing is fixed in the app.

create table public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  label text not null check (char_length(btrim(label)) between 2 and 80),
  tally_ledger text not null check (char_length(btrim(tally_ledger)) between 1 and 120 and tally_ledger !~ '[[:cntrl:]]'),
  tally_group text not null check (char_length(btrim(tally_group)) between 1 and 120 and tally_group !~ '[[:cntrl:]]'),
  -- A claim for this category must say from where to where the person travelled.
  travel boolean not null default false,
  active boolean not null default true,
  sort int not null default 100,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  -- Lets an entry be tied to a category of the same kind.
  unique (organization_id, id, kind)
);
create unique index finance_categories_label on public.finance_categories (organization_id, kind, lower(label));

create table public.payment_sources (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 2 and 80),
  tally_ledger text not null check (char_length(btrim(tally_ledger)) between 1 and 120 and tally_ledger !~ '[[:cntrl:]]'),
  tally_group text not null check (char_length(btrim(tally_group)) between 1 and 120 and tally_group !~ '[[:cntrl:]]'),
  -- Bank and cash make Payment and Receipt vouchers. Anything else, such as a staff advance, makes a Journal.
  voucher_type text not null default 'payment_receipt' check (voucher_type in ('payment_receipt', 'journal')),
  active boolean not null default true,
  sort int not null default 100,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id)
);
create unique index payment_sources_label on public.payment_sources (organization_id, lower(label));

create table public.finance_settings (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  -- Checks every claim first. Empty means claims go straight to an admin.
  claim_supervisor_id uuid,
  claim_admin_above numeric(14, 2) not null default 5000 check (claim_admin_above >= 0),
  bill_needed_above numeric(14, 2) not null default 500 check (bill_needed_above >= 0),
  unusual_above numeric(14, 2) not null default 50000 check (unusual_above >= 0),
  tally_company text not null default '' check (char_length(tally_company) <= 160 and tally_company !~ '[[:cntrl:]]'),
  voucher_prefix text not null default 'V' check (voucher_prefix ~ '^[A-Za-z0-9-]{1,10}$'),
  -- Bank and cash together on the day the NGO started to record here.
  opening_balance numeric(14, 2) not null default 0,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, claim_supervisor_id) references public.organization_members (organization_id, id)
);

call app.standard_table('public.finance_categories');
call app.standard_table('public.payment_sources');
call app.standard_table('public.finance_settings');
create trigger b_lock before update on public.finance_categories for each row execute function app.lock_columns('kind');

-- Ledger names match the chart of accounts used in Accounts-Recorder, so both make the same Tally file.
create function app.add_finance_defaults(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.finance_settings (organization_id, tally_company, voucher_prefix)
    select o.id, left(o.name, 160), coalesce(nullif(left(upper(regexp_replace(o.short_name, '[^A-Za-z0-9]', '', 'g')), 10), ''), 'V')
      from public.organizations o where o.id = p_org
  on conflict do nothing;
  if not exists (select 1 from public.finance_categories where organization_id = p_org) then
    insert into public.finance_categories (organization_id, kind, label, tally_ledger, tally_group, travel, sort) values
      (p_org, 'expense', 'Fuel and Travel', 'Travel Conveyance', 'Indirect Expenses', true, 10),
      (p_org, 'expense', 'Office Rent', 'Office Rent', 'Indirect Expenses', false, 20),
      (p_org, 'expense', 'Electricity and Phone', 'Electricity Expenses', 'Indirect Expenses', false, 30),
      (p_org, 'expense', 'Programme Material', 'Programme Material / Kit Procurement', 'Indirect Expenses', false, 40),
      (p_org, 'expense', 'Training', 'Training & Capacity Building', 'Indirect Expenses', false, 50),
      (p_org, 'expense', 'Food and Stay', 'Fooding & Boarding Expenses', 'Indirect Expenses', false, 60),
      (p_org, 'expense', 'Salary and Staff Cost', 'Salary & Staff Cost', 'Indirect Expenses', false, 70),
      (p_org, 'expense', 'Stationery and Printing', 'Stationary & Printing', 'Indirect Expenses', false, 80),
      (p_org, 'expense', 'Repair and Maintenance', 'Repair & Maintenance', 'Indirect Expenses', false, 90),
      (p_org, 'expense', 'Professional Fees', 'Professional Fees', 'Indirect Expenses', false, 100),
      (p_org, 'expense', 'Bank Charges', 'Bank Charges', 'Indirect Expenses', false, 110),
      (p_org, 'income', 'Donation', 'Donation - General', 'Indirect Incomes', false, 10),
      (p_org, 'income', 'Grant Income', 'Grant Income', 'Indirect Incomes', false, 20),
      (p_org, 'income', 'Bank Interest', 'Interest Income - Bank', 'Indirect Incomes', false, 30);
  end if;
  if not exists (select 1 from public.payment_sources where organization_id = p_org) then
    insert into public.payment_sources (organization_id, label, tally_ledger, tally_group, voucher_type, sort) values
      (p_org, 'Bank Account', 'Bank A/c', 'Bank Accounts', 'payment_receipt', 10),
      (p_org, 'Cash', 'Cash', 'Cash-in-Hand', 'payment_receipt', 20),
      (p_org, 'Staff Advance', 'Advance To Staff', 'Loans & Advances (Asset)', 'journal', 30);
  end if;
end $$;

-- A new NGO, or one that gets Finance later, starts with the standard set-up.
create function app.finance_switched_on() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.add_finance_defaults(new.organization_id);
  return null;
end $$;
create trigger d_finance after insert on public.organization_modules for each row when (new.module = 'finance') execute function app.finance_switched_on();
select app.add_finance_defaults(organization_id) from public.organization_modules where module = 'finance';

create function app.org_has_module(p_org uuid, p_module text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.organization_modules where organization_id = p_org and module = p_module) $$;

-- Everyone picks a category in an expense claim, so every colleague may read the categories.
create policy read on public.finance_categories for select to authenticated using (organization_id in (select app.my_orgs()));
create policy read on public.payment_sources for select to authenticated using (organization_id in (select app.orgs_can('finance.view')));
create policy read on public.finance_settings for select to authenticated using (organization_id in (select app.orgs_can('finance.view')));
do $$
declare t text;
begin
  foreach t in array array['finance_categories', 'payment_sources'] loop
    execute format('create policy add on public.%I for insert to authenticated with check (organization_id in (select app.orgs_can(''finance.setup'')))', t);
  end loop;
  foreach t in array array['finance_categories', 'payment_sources', 'finance_settings'] loop
    execute format('create policy edit on public.%I for update to authenticated using (organization_id in (select app.orgs_can(''finance.setup''))) with check (organization_id in (select app.orgs_can(''finance.setup'')))', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
grant insert (organization_id, kind, label, tally_ledger, tally_group, travel, sort), update (label, tally_ledger, tally_group, travel, sort, active)
  on public.finance_categories to authenticated;
grant insert (organization_id, label, tally_ledger, tally_group, voucher_type, sort), update (label, tally_ledger, tally_group, voucher_type, sort, active)
  on public.payment_sources to authenticated;
grant update (claim_supervisor_id, claim_admin_above, bill_needed_above, unusual_above, tally_company, voucher_prefix, opening_balance)
  on public.finance_settings to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'finance', 40, $json${
  "lists": [
    {"key":"claim_travel","name":"How You Travelled","name_hi":"यात्रा का साधन","values":[
      {"key":"bus","label":"Bus","label_hi":"बस"},{"key":"train","label":"Train","label_hi":"ट्रेन"},{"key":"auto","label":"Auto","label_hi":"ऑटो"},
      {"key":"own_vehicle","label":"Own vehicle","label_hi":"अपना वाहन"},{"key":"taxi","label":"Taxi","label_hi":"टैक्सी"}]}
  ],
  "numbers": [{"key":"claim","name":"Expense claim number","pattern":"CL-{N}","digits":4,"restart_yearly":false}],
  "roles": [
    {"key":"accountant","name":"Accountant","description":"Records income and expenses, budgets and the Tally export. Approval and payment stay with the admin.",
     "permissions":["finance.view","finance.entry.add","finance.budget","finance.tally","finance.setup"]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'finance';

revoke all on function app.add_finance_defaults(uuid), app.finance_switched_on(), app.org_has_module(uuid, text) from public;
grant execute on function app.org_has_module(uuid, text) to authenticated, service_role;
