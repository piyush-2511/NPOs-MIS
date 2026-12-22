-- ImpactOS 0013: staff pay for something and claim it back.
--   supervisor  waiting for the claim supervisor       approval  waiting for an admin
--   payment     approved, waiting to be paid           returned  sent back to the person      paid  finished
-- Only the functions below change a claim, so no step can be skipped.

create table public.expense_claims (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  number text not null,
  person_id uuid not null,
  purpose text not null check (char_length(btrim(purpose)) between 3 and 200),
  program_id uuid,
  remarks text check (char_length(remarks) <= 1000),
  status text not null check (status in ('supervisor', 'approval', 'payment', 'returned', 'paid')),
  submitted_on date not null default app.today(),
  supervisor_id uuid,
  approved_by uuid,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, number),
  foreign key (organization_id, person_id) references public.organization_members (organization_id, id),
  foreign key (organization_id, supervisor_id) references public.organization_members (organization_id, id),
  foreign key (organization_id, program_id) references public.programs (organization_id, id)
);
create index expense_claims_status on public.expense_claims (organization_id, status, submitted_on desc);
create index expense_claims_person on public.expense_claims (person_id, submitted_on desc);

create table public.expense_claim_bills (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  claim_id uuid not null,
  position smallint not null check (position between 1 and 15),
  category_id uuid not null,
  kind text not null default 'expense' check (kind = 'expense'),
  bill_date date not null,
  paid_to text not null check (char_length(btrim(paid_to)) between 2 and 160),
  amount numeric(14, 2) not null check (amount > 0),
  file_id uuid,
  travel_from text check (char_length(travel_from) <= 120),
  travel_to text check (char_length(travel_to) <= 120),
  travel_mode_id uuid,
  distance_km numeric(8, 1) check (distance_km >= 0),
  -- Why the claim was sent back.
  note text check (char_length(note) <= 500),
  paid_on date,
  source_id uuid,
  reference text check (char_length(reference) <= 60),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check ((paid_on is null) = (source_id is null)),
  unique (organization_id, id),
  unique (claim_id, position),
  foreign key (organization_id, claim_id) references public.expense_claims (organization_id, id) on delete cascade,
  foreign key (organization_id, category_id, kind) references public.finance_categories (organization_id, id, kind),
  foreign key (organization_id, source_id) references public.payment_sources (organization_id, id),
  foreign key (organization_id, travel_mode_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, file_id) references public.files (organization_id, id)
);
create index expense_claim_bills_file on public.expense_claim_bills (file_id) where file_id is not null;

-- The story of a claim: who did what, and when.
create table public.expense_claim_steps (
  id bigint generated always as identity primary key,
  organization_id uuid not null,
  claim_id uuid not null,
  step text not null check (step in ('sent', 'sent_again', 'supervisor_approved', 'admin_approved', 'returned', 'paid', 'payment_undone')),
  note text,
  amount numeric(14, 2),
  by_user uuid,
  at timestamptz not null default now(),
  foreign key (organization_id, claim_id) references public.expense_claims (organization_id, id) on delete cascade
);
create index expense_claim_steps_claim on public.expense_claim_steps (claim_id, id);

call app.standard_table('public.expense_claims');
call app.standard_table('public.expense_claim_bills');
call app.standard_table('public.expense_claim_steps', 'none');

create function app.my_member_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$ select member_id from app.my_memberships $$;

-- The NGOs where the signed-in person is the claim supervisor.
create function app.orgs_i_supervise() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.organization_id from public.finance_settings s join app.my_memberships m on m.member_id = s.claim_supervisor_id
   where app.org_has_module(s.organization_id, 'finance') $$;

-- A person sees their own claims. The supervisor sees what waits for them and what they approved. Finance sees all.
create policy read on public.expense_claims for select to authenticated using (
  person_id in (select app.my_member_ids())
  or organization_id in (select app.orgs_can('finance.view'))
  or supervisor_id in (select app.my_member_ids())
  or (status = 'supervisor' and organization_id in (select app.orgs_i_supervise())));
create policy read on public.expense_claim_bills for select to authenticated using (exists (select 1 from public.expense_claims c where c.id = claim_id));
create policy read on public.expense_claim_steps for select to authenticated using (exists (select 1 from public.expense_claims c where c.id = claim_id));
grant select on public.expense_claims, public.expense_claim_bills, public.expense_claim_steps to authenticated;

-- Where a claim starts: with the supervisor, or with an admin if there is none or the claim is their own.
create function app.claim_start(p_org uuid, p_person uuid) returns text
language sql stable security definer set search_path = '' as $$
  select case when exists (
    select 1 from public.finance_settings s
      join public.organization_members m on m.id = s.claim_supervisor_id and m.status = 'active'
     where s.organization_id = p_org and s.claim_supervisor_id <> p_person) then 'supervisor' else 'approval' end $$;

-- Sends a new claim, or one that was sent back and has been corrected (p_claim).
create function public.submit_claim(p_org uuid, p_claim uuid, p_purpose text, p_program uuid, p_remarks text, p_bills jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := app.my_member_id(p_org);
  v_claim uuid := p_claim; v_limit numeric; v_total numeric := 0; v_travel boolean; b record;
begin
  if v_me is null or not app.org_has_module(p_org, 'finance') then
    raise exception 'You cannot claim expenses here' using errcode = '42501';
  end if;
  if coalesce(jsonb_array_length(p_bills), 0) not between 1 and 15 then
    raise exception 'A claim has 1 to 15 bills' using hint = 'claimBills';
  end if;
  if v_claim is null then
    insert into public.expense_claims (organization_id, number, person_id, purpose, program_id, remarks, status)
      values (p_org, app.next_number(p_org, 'claim', (select main_branch_id from public.organization_members where id = v_me)), v_me,
              btrim(p_purpose), p_program, nullif(btrim(p_remarks), ''), app.claim_start(p_org, v_me))
      returning id into v_claim;
  else
    update public.expense_claims
       set purpose = btrim(p_purpose), program_id = p_program, remarks = nullif(btrim(p_remarks), ''), status = app.claim_start(p_org, v_me),
           submitted_on = app.today(), supervisor_id = null, approved_by = null
     where id = v_claim and organization_id = p_org and person_id = v_me and status = 'returned';
    if not found then raise exception 'This claim was not sent back to you' using hint = 'claimChanged'; end if;
    delete from public.expense_claim_bills where claim_id = v_claim;
  end if;

  select bill_needed_above into v_limit from public.finance_settings where organization_id = p_org;
  for b in select * from rows from (jsonb_to_recordset(p_bills) as (category_id uuid, bill_date date, paid_to text, amount numeric, file_id uuid,
               travel_from text, travel_to text, travel_mode_id uuid, distance_km numeric)) with ordinality
             as x (category_id, bill_date, paid_to, amount, file_id, travel_from, travel_to, travel_mode_id, distance_km, n) loop
    select c.travel into v_travel from public.finance_categories c
     where c.id = b.category_id and c.organization_id = p_org and c.kind = 'expense' and c.active;
    if not found then raise exception 'Choose an active category' using hint = 'claimCategory'; end if;
    if b.bill_date is null or b.bill_date > app.today() then raise exception 'The bill date is in the future' using hint = 'dateFuture'; end if;
    if v_travel and (btrim(coalesce(b.travel_from, '')) = '' or btrim(coalesce(b.travel_to, '')) = '') then
      raise exception 'Travel bills need From and To' using hint = 'claimTravel';
    end if;
    if b.file_id is null and b.amount > v_limit then raise exception 'A bill is needed above the limit' using hint = 'claimBillFile'; end if;
    if b.file_id is not null and not app.is_my_file(p_org, b.file_id) then raise exception 'Upload the bill again' using hint = 'billMissing'; end if;
    if v_travel and b.travel_mode_id is not null and not app.in_list(p_org, b.travel_mode_id, 'claim_travel') then
      raise exception 'Choose how you travelled from the list' using errcode = '22023';
    end if;
    insert into public.expense_claim_bills (organization_id, claim_id, position, category_id, bill_date, paid_to, amount, file_id,
                                            travel_from, travel_to, travel_mode_id, distance_km)
      values (p_org, v_claim, b.n, b.category_id, b.bill_date, btrim(b.paid_to), b.amount, b.file_id,
              case when v_travel then btrim(b.travel_from) end, case when v_travel then btrim(b.travel_to) end,
              case when v_travel then b.travel_mode_id end, case when v_travel then b.distance_km end);
    v_total := v_total + round(b.amount, 2);
  end loop;
  insert into public.expense_claim_steps (organization_id, claim_id, step, amount, by_user)
    values (p_org, v_claim, case when p_claim is null then 'sent' else 'sent_again' end, v_total, auth.uid());
  return v_claim;
end $$;

-- Approves the step the claim is at. p_total is the amount the approver saw.
create function public.approve_claim(p_claim uuid, p_total numeric) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.expense_claims; v_me uuid; v_admin boolean; v_total numeric; v_to text := 'payment';
begin
  select * into c from public.expense_claims where id = p_claim for update;
  v_me := app.my_member_id(c.organization_id);
  v_admin := app.can(c.organization_id, 'finance.claim.approve');
  if c.id is null or v_me is null
     or not (v_admin or (c.status = 'supervisor' and c.organization_id in (select app.orgs_i_supervise()))) then
    raise exception 'You cannot approve this claim' using errcode = '42501';
  end if;
  -- A small NGO may have only one admin, so a full-access admin may approve their own claim. Nobody else may.
  if c.person_id = v_me and c.organization_id not in (select app.orgs_full_access()) then
    raise exception 'You cannot approve your own claim' using hint = 'claimOwn';
  end if;
  select sum(amount) into v_total from public.expense_claim_bills where claim_id = c.id;
  if c.status not in ('supervisor', 'approval') or v_total is distinct from p_total then
    raise exception 'This claim has changed' using hint = 'claimChanged';
  end if;
  if not v_admin and v_total > (select claim_admin_above from public.finance_settings where organization_id = c.organization_id) then
    v_to := 'approval';
  end if;
  update public.expense_claims
     set status = v_to, supervisor_id = case when v_admin then supervisor_id else v_me end, approved_by = case when v_admin then auth.uid() end
   where id = c.id;
  insert into public.expense_claim_steps (organization_id, claim_id, step, amount, by_user)
    values (c.organization_id, c.id, case when v_admin then 'admin_approved' else 'supervisor_approved' end, v_total, auth.uid());
  return v_to;
end $$;

-- Sends a claim back, naming the bill that needs a correction.
create function public.return_claim(p_bill uuid, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.expense_claims; v_note text := left(btrim(coalesce(p_note, '')), 500);
begin
  select x.* into c from public.expense_claims x join public.expense_claim_bills b on b.claim_id = x.id where b.id = p_bill for update of x;
  if c.id is null
     or not (app.can(c.organization_id, 'finance.claim.approve')
             or (c.status = 'payment' and app.can(c.organization_id, 'finance.claim.pay'))
             or (c.status = 'supervisor' and c.organization_id in (select app.orgs_i_supervise()))) then
    raise exception 'You cannot send this claim back' using errcode = '42501';
  end if;
  if char_length(v_note) < 5 then raise exception 'Say what to correct' using hint = 'noteNeeded'; end if;
  if c.status not in ('supervisor', 'approval', 'payment') then raise exception 'This claim has changed' using hint = 'claimChanged'; end if;
  if exists (select 1 from public.expense_claim_bills where claim_id = c.id and paid_on is not null) then
    raise exception 'A bill of this claim is already paid' using hint = 'claimPartPaid';
  end if;
  update public.expense_claim_bills set note = case when id = p_bill then v_note end where claim_id = c.id;
  update public.expense_claims set status = 'returned', supervisor_id = null, approved_by = null where id = c.id;
  insert into public.expense_claim_steps (organization_id, claim_id, step, note, by_user) values (c.organization_id, c.id, 'returned', v_note, auth.uid());
end $$;

-- Records a payment that was made outside the app. Each bill becomes one approved expense.
create function public.pay_claim_bills(p_org uuid, p_bills uuid[], p_total numeric, p_source uuid, p_paid_on date, p_reference text) returns int
language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v_count int; v_sum numeric; v_people int; v_ref text := nullif(btrim(p_reference), ''); r record;
begin
  if p_org not in (select app.orgs_can('finance.claim.pay')) then
    raise exception 'You cannot record payments' using errcode = '42501';
  end if;
  if p_paid_on is null or p_paid_on > app.today() then raise exception 'The payment date is in the future' using hint = 'dateFuture'; end if;
  if v_ref is null then raise exception 'Enter the reference' using errcode = '22023'; end if;
  if not exists (select 1 from public.payment_sources s where s.id = p_source and s.organization_id = p_org and s.active) then
    raise exception 'Choose an active payment source' using errcode = '22023';
  end if;
  select array_agg(distinct x) into v_ids from unnest(p_bills) x;
  perform 1 from public.expense_claims c where c.id in (select b.claim_id from public.expense_claim_bills b where b.id = any (v_ids)) order by c.id for update;
  select count(*), sum(b.amount), count(distinct c.person_id) into v_count, v_sum, v_people
    from public.expense_claim_bills b join public.expense_claims c on c.id = b.claim_id
   where b.id = any (v_ids) and b.organization_id = p_org and b.paid_on is null and c.status = 'payment';
  if v_count = 0 or v_count <> cardinality(v_ids) or v_sum is distinct from p_total or v_people <> 1 then
    raise exception 'These bills have changed' using hint = 'claimChanged';
  end if;

  update public.expense_claim_bills set paid_on = p_paid_on, source_id = p_source, reference = left(v_ref, 60) where id = any (v_ids);
  insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, program_id, party, amount, narration, file_id,
                                      status, reviewed_by, reviewed_at, origin, origin_id)
    select p_org, 'expense', p_paid_on, b.category_id, p_source, c.program_id, b.paid_to, b.amount,
           format('%s. Claim %s by %s, bill of %s, ref %s', c.purpose, c.number, p.full_name, to_char(b.bill_date, 'DD/MM/YYYY'), left(v_ref, 60)),
           b.file_id, 'approved', auth.uid(), now(), 'claim', b.id
      from public.expense_claim_bills b join public.expense_claims c on c.id = b.claim_id
      join public.organization_members m on m.id = c.person_id join public.profiles p on p.id = m.user_id
     where b.id = any (v_ids);
  for r in select b.claim_id, sum(b.amount) as amount from public.expense_claim_bills b where b.id = any (v_ids) group by b.claim_id loop
    insert into public.expense_claim_steps (organization_id, claim_id, step, amount, note, by_user) values (p_org, r.claim_id, 'paid', r.amount, left(v_ref, 60), auth.uid());
    update public.expense_claims c set status = 'paid'
     where c.id = r.claim_id and not exists (select 1 from public.expense_claim_bills b where b.claim_id = c.id and b.paid_on is null);
  end loop;
  return v_count;
end $$;

-- For a payment recorded by mistake. Takes the expense out of the accounts again, unless it has gone to Tally.
create function public.undo_claim_payment(p_bill uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.expense_claim_bills; v_reason text := left(btrim(coalesce(p_reason, '')), 300);
begin
  select * into b from public.expense_claim_bills where id = p_bill;
  if b.id is null or not app.can(b.organization_id, 'finance.claim.pay') then
    raise exception 'You cannot undo this payment' using errcode = '42501';
  end if;
  if char_length(v_reason) < 5 then raise exception 'Say why' using hint = 'noteNeeded'; end if;
  perform 1 from public.expense_claims where id = b.claim_id for update;
  if exists (select 1 from public.finance_entries where origin = 'claim' and origin_id = p_bill and status = 'exported') then
    raise exception 'It has gone to Tally' using hint = 'entryExported';
  end if;
  delete from public.finance_entries where organization_id = b.organization_id and origin = 'claim' and origin_id = p_bill;
  if not found then raise exception 'This bill is not paid' using hint = 'claimChanged'; end if;
  update public.expense_claim_bills set paid_on = null, source_id = null, reference = null where id = p_bill;
  update public.expense_claims set status = 'payment' where id = b.claim_id;
  insert into public.expense_claim_steps (organization_id, claim_id, step, amount, note, by_user)
    values (b.organization_id, b.claim_id, 'payment_undone', b.amount, v_reason, auth.uid());
end $$;

-- What anyone needs to know to fill in a claim.
create function public.claim_rules(p_org uuid) returns table (supervisor text, i_supervise boolean, admin_above numeric, bill_above numeric)
language sql stable security definer set search_path = '' as $$
  select (select p.full_name from public.organization_members m join public.profiles p on p.id = m.user_id
           where m.id = s.claim_supervisor_id and m.status = 'active'),
         p_org in (select app.orgs_i_supervise()), s.claim_admin_above, s.bill_needed_above
    from public.finance_settings s where s.organization_id = p_org and p_org in (select app.my_orgs()) $$;

create function public.claim_counts(p_org uuid) returns table (status text, claims bigint)
language sql stable security invoker set search_path = '' as $$
  select c.status, count(*) from public.expense_claims c where c.organization_id = p_org group by c.status $$;

create function public.people_to_pay(p_org uuid) returns table (person_id uuid, name text, claims bigint, oldest_bill date, amount numeric)
language sql stable security invoker set search_path = '' as $$
  select c.person_id, p.full_name, count(distinct c.id), min(b.bill_date), sum(b.amount)
    from public.expense_claims c join public.expense_claim_bills b on b.claim_id = c.id and b.paid_on is null
    join public.organization_members m on m.id = c.person_id join public.profiles p on p.id = m.user_id
   where c.organization_id = p_org and c.status = 'payment' and p_org in (select app.orgs_can('finance.view'))
   group by c.person_id, p.full_name order by min(b.bill_date) $$;

create or replace function public.can_open_file(p_file uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.files f where f.id = p_file)
      or exists (select 1 from public.finance_entries e where e.file_id = p_file)
      or exists (select 1 from public.expense_claim_bills b where b.file_id = p_file) $$;

revoke all on function app.my_member_ids(), app.orgs_i_supervise(), app.claim_start(uuid, uuid) from public;
grant execute on function app.my_member_ids(), app.orgs_i_supervise() to authenticated, service_role;
revoke all on function public.submit_claim(uuid, uuid, text, uuid, text, jsonb), public.approve_claim(uuid, numeric), public.return_claim(uuid, text),
  public.pay_claim_bills(uuid, uuid[], numeric, uuid, date, text), public.undo_claim_payment(uuid, text), public.claim_rules(uuid),
  public.claim_counts(uuid), public.people_to_pay(uuid) from public, anon;
grant execute on function public.submit_claim(uuid, uuid, text, uuid, text, jsonb), public.approve_claim(uuid, numeric), public.return_claim(uuid, text),
  public.pay_claim_bills(uuid, uuid[], numeric, uuid, date, text), public.undo_claim_payment(uuid, text), public.claim_rules(uuid),
  public.claim_counts(uuid), public.people_to_pay(uuid) to authenticated;
