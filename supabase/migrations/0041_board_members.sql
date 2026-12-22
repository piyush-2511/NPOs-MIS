-- ImpactOS 0041: Governance begins. The board, the members of the association, their yearly fee and the settings.
-- A person who leaves the board gets a last day: old meetings and resolutions still need the name.

insert into public.permissions values
  ('governance.view', 'governance', 'See the board, meetings, policies and filings', 10),
  ('governance.board.edit', 'governance', 'Edit the board and members, and see their ID numbers', 11),
  ('governance.fee', 'governance', 'Record membership fees', 12),
  ('governance.meeting.edit', 'governance', 'Plan meetings, write minutes and resolutions', 20),
  ('governance.meeting.sign', 'governance', 'Sign and lock minutes', 21),
  ('governance.policy.edit', 'governance', 'Edit policies and record declarations', 30),
  ('governance.compliance.edit', 'governance', 'Edit registrations, filings and the readiness list', 40),
  ('governance.setup', 'governance', 'Change Governance settings', 50);

create table public.governance_settings (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  -- The share that must be present. The rules of each NGO differ, so the admin sets them.
  board_quorum_percent smallint not null default 33 check (board_quorum_percent between 1 and 100),
  general_quorum_percent smallint not null default 10 check (general_quorum_percent between 1 and 100),
  min_present smallint not null default 2 check (min_present between 1 and 50),
  fee_category_id uuid,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, fee_category_id) references public.finance_categories (organization_id, id)
);

create table public.board_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  role_id uuid not null,
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 60),
  starts_on date not null,
  ends_on date,
  -- May sign cheques and papers for the NGO.
  is_signatory boolean not null default false,
  photo_file_id uuid,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, role_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, photo_file_id) references public.files (organization_id, id),
  check (ends_on >= starts_on)
);
create index board_members_term on public.board_members (organization_id, starts_on);

-- ID numbers are kept apart, as for employees. The PAN is encrypted by the app before it gets here.
create table public.board_member_ids (
  board_member_id uuid primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  pan_encrypted text, pan_last4 text check (pan_last4 ~ '^[0-9A-Z]{4}$'),
  aadhaar_last4 text check (aadhaar_last4 ~ '^[0-9]{4}$'),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, board_member_id) references public.board_members (organization_id, id) on delete cascade,
  check ((pan_encrypted is null) = (pan_last4 is null))
);

create table public.association_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  number text not null,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  -- Behaves as yearly (a fee every year), once (such as life members) or free.
  type_id uuid not null,
  email text check (char_length(email) <= 254),
  phone text check (char_length(phone) <= 60),
  joined_on date not null,
  fee numeric(14, 2) not null default 0 check (fee >= 0),
  governing_body boolean not null default false,
  active boolean not null default true,
  remarks text check (char_length(remarks) <= 1000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, number),
  foreign key (organization_id, type_id) references public.lookup_values (organization_id, id)
);

create table public.membership_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  member_id uuid not null,
  -- First day of the financial year the fee is for.
  year_start date not null,
  amount numeric(14, 2) not null check (amount > 0),
  paid_on date not null,
  source_id uuid,
  reference text check (char_length(reference) <= 60),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (member_id, year_start),
  foreign key (organization_id, member_id) references public.association_members (organization_id, id) on delete cascade,
  foreign key (organization_id, source_id) references public.payment_sources (organization_id, id)
);
call app.standard_table('public.governance_settings');
call app.standard_table('public.board_members');
call app.standard_table('public.board_member_ids', 'names_only');
call app.standard_table('public.association_members');
call app.standard_table('public.membership_payments');

create function app.check_board_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not app.in_list(new.organization_id, new.role_id, 'board_role', tg_op = 'INSERT' or new.role_id is distinct from old.role_id) then raise exception 'Choose from the list' using hint = 'listChoice', detail = 'role_id'; end if;
  if new.photo_file_id is not null and (tg_op = 'INSERT' or new.photo_file_id is distinct from old.photo_file_id) and not app.is_my_file(new.organization_id, new.photo_file_id) then
    raise exception 'Upload it again' using hint = 'fileMissing', detail = 'photo_file_id'; end if;
  return new;
end $$;
create trigger c_check before insert or update on public.board_members for each row execute function app.check_board_member();

create function app.check_association_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not app.in_list(new.organization_id, new.type_id, 'membership_type', tg_op = 'INSERT' or new.type_id is distinct from old.type_id) then raise exception 'Choose from the list' using hint = 'listChoice', detail = 'type_id'; end if;
  if new.joined_on > app.today() then raise exception 'The date is in the future' using hint = 'dateFuture', detail = 'joined_on'; end if;
  if app.behaviour(new.type_id) = 'free' then new.fee := 0; end if;
  if tg_op = 'INSERT' then new.number := app.next_number(new.organization_id, 'association_member'); end if;
  return new;
end $$;
create trigger c_check before insert or update on public.association_members for each row execute function app.check_association_member();

-- Members with their fee: due when this year's fee, or the one-time fee, has not been recorded.
create function public.members_with_fees(p_org uuid) returns table (id uuid, number text, name text, type_id uuid, email text, phone text, joined_on date, fee numeric, governing_body boolean, active boolean, remarks text,
  year_start date, payment_id uuid, paid_on date, paid_amount numeric, fee_status text)
language sql stable security invoker set search_path = '' as $$
  select m.id, m.number, m.name, m.type_id, m.email, m.phone, m.joined_on, m.fee, m.governing_body, m.active, m.remarks, y.start, p.id, p.paid_on, p.amount,
         case when p.id is not null then 'paid' when m.active and m.fee > 0 and v.behaviour <> 'free' then 'due' else 'none' end
    from public.association_members m
    join public.lookup_values v on v.id = m.type_id
    cross join (select app.year_start(p_org, app.today()) as start) y
    left join lateral (select x.* from public.membership_payments x where x.member_id = m.id and (v.behaviour = 'once' or x.year_start = y.start) order by x.year_start desc limit 1) p on true
   where m.organization_id = p_org $$;

-- The fee is income in Finance, where someone looks at it like at any other entry.
create function public.record_membership_fee(p_member uuid, p_year_start date, p_amount numeric, p_paid_on date, p_source uuid, p_reference text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare m public.association_members; v_id uuid; v_cat uuid; v_ref text := nullif(left(btrim(p_reference), 60), '');
begin
  select * into m from public.association_members where id = p_member for update;
  if not found or not app.can(m.organization_id, 'governance.fee') then raise exception 'You cannot record fees' using errcode = '42501'; end if;
  if p_paid_on is null or p_paid_on > app.today() then raise exception 'The date is in the future' using hint = 'dateFuture', detail = 'paid_on'; end if;
  if p_year_start is null or p_year_start <> app.year_start(m.organization_id, p_year_start) or p_year_start > app.today() + 366 then raise exception 'Not a financial year' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter the amount' using hint = 'amountZero', detail = 'amount'; end if;
  if exists (select 1 from public.membership_payments where member_id = m.id and year_start = p_year_start) then raise exception 'It is already recorded' using hint = 'feeTwice'; end if;
  if app.org_has_module(m.organization_id, 'finance') then
    if not exists (select 1 from public.payment_sources s where s.id = p_source and s.organization_id = m.organization_id and s.active) then raise exception 'Choose an account' using hint = 'listChoice', detail = 'source_id'; end if;
    select c.id into v_cat from public.finance_categories c left join public.governance_settings s on s.organization_id = c.organization_id where c.organization_id = m.organization_id and c.kind = 'income' and c.active
     order by c.id is not distinct from s.fee_category_id desc, c.sort, c.label limit 1;
    if v_cat is null then raise exception 'Finance has no income category' using hint = 'financeSetup'; end if;
  else p_source := null; end if;
  insert into public.membership_payments (organization_id, member_id, year_start, amount, paid_on, source_id, reference) values (m.organization_id, m.id, p_year_start, p_amount, p_paid_on, p_source, v_ref) returning id into v_id;
  if v_cat is not null then
    insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, party, amount, narration, origin, origin_id)
      values (m.organization_id, 'income', p_paid_on, v_cat, p_source, m.name, p_amount,
        concat_ws(', ', format('Membership fee %s-%s', extract(year from p_year_start), to_char(p_year_start + interval '1 year', 'YY')), m.number, 'ref ' || v_ref), 'fee', v_id);
  end if;
  return v_id;
end $$;

create function public.undo_membership_fee(p_payment uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.membership_payments;
begin
  select * into p from public.membership_payments where id = p_payment for update;
  if not found or not app.can(p.organization_id, 'governance.fee') then raise exception 'You cannot change fees' using errcode = '42501'; end if;
  if exists (select 1 from public.finance_entries where organization_id = p.organization_id and origin = 'fee' and origin_id = p.id and status = 'exported') then raise exception 'It has gone to Tally' using hint = 'entryExported'; end if;
  delete from public.finance_entries where organization_id = p.organization_id and origin = 'fee' and origin_id = p.id;
  delete from public.membership_payments where id = p.id;
end $$;

-- Names only, for people who record fees or set up Governance without the right to open Finance.
create function public.fee_accounts(p_org uuid) returns table (id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.label from public.payment_sources s where s.organization_id = p_org and s.active and app.org_has_module(p_org, 'finance') and app.can(p_org, 'governance.fee') order by s.sort, s.label $$;
create function public.fee_categories(p_org uuid) returns table (id uuid, name text, active boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.label, c.active from public.finance_categories c where c.organization_id = p_org and c.kind = 'income' and app.org_has_module(p_org, 'finance') and app.can(p_org, 'governance.setup') order by c.sort, c.label $$;

create policy read on public.governance_settings for select to authenticated using (organization_id in (select app.orgs_can('governance.view')));
create policy edit on public.governance_settings for update to authenticated using (organization_id in (select app.orgs_can('governance.setup'))) with check (organization_id in (select app.orgs_can('governance.setup')));
grant select, update (board_quorum_percent, general_quorum_percent, min_present, fee_category_id) on public.governance_settings to authenticated;

create policy read on public.board_members for select to authenticated using (organization_id in (select app.orgs_can('governance.view')));
create policy add on public.board_members for insert to authenticated with check (organization_id in (select app.orgs_can('governance.board.edit')));
create policy edit on public.board_members for update to authenticated using (organization_id in (select app.orgs_can('governance.board.edit'))) with check (organization_id in (select app.orgs_can('governance.board.edit')));
-- Possible only while nothing points to the person: a mistake, not a former member.
create policy remove on public.board_members for delete to authenticated using (organization_id in (select app.orgs_can('governance.board.edit')));
grant select, delete, insert (organization_id, name, role_id, email, phone, starts_on, ends_on, is_signatory, photo_file_id), update (name, role_id, email, phone, starts_on, ends_on, is_signatory, photo_file_id) on public.board_members to authenticated;
create policy read on public.board_member_ids for select to authenticated using (organization_id in (select app.orgs_can('governance.board.edit')));
create policy add on public.board_member_ids for insert to authenticated with check (organization_id in (select app.orgs_can('governance.board.edit')));
create policy edit on public.board_member_ids for update to authenticated using (organization_id in (select app.orgs_can('governance.board.edit'))) with check (organization_id in (select app.orgs_can('governance.board.edit')));
grant select, insert (board_member_id, organization_id, pan_encrypted, pan_last4, aadhaar_last4), update (pan_encrypted, pan_last4, aadhaar_last4) on public.board_member_ids to authenticated;

create policy read on public.association_members for select to authenticated using (organization_id in (select app.orgs_can('governance.view')));
create policy add on public.association_members for insert to authenticated with check (organization_id in (select app.orgs_can('governance.board.edit')));
create policy edit on public.association_members for update to authenticated using (organization_id in (select app.orgs_can('governance.board.edit'))) with check (organization_id in (select app.orgs_can('governance.board.edit')));
grant select, insert (organization_id, name, type_id, email, phone, joined_on, fee, governing_body, active, remarks), update (name, type_id, email, phone, joined_on, fee, governing_body, active, remarks) on public.association_members to authenticated;
create policy read on public.membership_payments for select to authenticated using (organization_id in (select app.orgs_can('governance.view')));
grant select on public.membership_payments to authenticated;

create function app.add_governance_defaults(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.governance_settings (organization_id) values (p_org) on conflict do nothing;
  if app.org_has_module(p_org, 'finance') and exists (select 1 from public.finance_categories where organization_id = p_org) then
    insert into public.finance_categories (organization_id, kind, label, tally_ledger, tally_group, sort) values (p_org, 'income', 'Membership Fee', 'Membership Fee', 'Indirect Incomes', 40) on conflict do nothing;
    update public.governance_settings set fee_category_id = (select id from public.finance_categories where organization_id = p_org and kind = 'income' and lower(label) = 'membership fee') where organization_id = p_org and fee_category_id is null;
  end if;
end $$;
create function app.governance_switched_on() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.organization_modules where organization_id = new.organization_id and module = 'governance') then perform app.add_governance_defaults(new.organization_id); end if;
  return null;
end $$;
create trigger h_governance after insert on public.organization_modules for each row when (new.module in ('governance', 'finance')) execute function app.governance_switched_on();
select app.add_governance_defaults(organization_id) from public.organization_modules where module = 'governance';

revoke all on function app.check_board_member(), app.check_association_member(), app.add_governance_defaults(uuid), app.governance_switched_on() from public;
grant execute on function app.year_start(uuid, date) to authenticated;
revoke all on function public.members_with_fees(uuid), public.record_membership_fee(uuid, date, numeric, date, uuid, text), public.undo_membership_fee(uuid), public.fee_accounts(uuid), public.fee_categories(uuid) from public, anon;
grant execute on function public.members_with_fees(uuid), public.record_membership_fee(uuid, date, numeric, date, uuid, text), public.undo_membership_fee(uuid), public.fee_accounts(uuid), public.fee_categories(uuid) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'board', 200, $json${
  "lists": [
    {"key":"board_role","name":"Board Role","name_hi":"बोर्ड में पद","values":[{"key":"chairperson","label":"Chairperson","label_hi":"अध्यक्ष"},{"key":"vice_chairperson","label":"Vice Chairperson","label_hi":"उपाध्यक्ष"},{"key":"managing_trustee","label":"Managing Trustee","label_hi":"प्रबंध न्यासी"},
      {"key":"founder_trustee","label":"Founder Trustee","label_hi":"संस्थापक न्यासी"},{"key":"trustee","label":"Trustee","label_hi":"न्यासी"},{"key":"independent_trustee","label":"Independent Trustee","label_hi":"स्वतंत्र न्यासी"},{"key":"secretary","label":"Secretary","label_hi":"सचिव"},
      {"key":"joint_secretary","label":"Joint Secretary","label_hi":"संयुक्त सचिव"},{"key":"treasurer","label":"Treasurer","label_hi":"कोषाध्यक्ष"},{"key":"member","label":"Member","label_hi":"सदस्य"}]},
    {"key":"membership_type","name":"Membership Type","name_hi":"सदस्यता का प्रकार","behaviours":["yearly","once","free"],"values":[{"key":"annual","label":"Annual","label_hi":"वार्षिक","behaviour":"yearly"},{"key":"life","label":"Life","label_hi":"आजीवन","behaviour":"once"},{"key":"honorary","label":"Honorary","label_hi":"मानद","behaviour":"free"}]}
  ],
  "numbers": [{"key":"association_member","name":"Association member number","pattern":"M-{N}","digits":3,"restart_yearly":false}],
  "roles": [
    {"key":"governance_officer","name":"Governance Officer","description":"Board, meetings, policies and filings. Signing the minutes stays with the admin.",
     "permissions":["governance.view","governance.board.edit","governance.fee","governance.meeting.edit","governance.policy.edit","governance.compliance.edit"]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'board';
