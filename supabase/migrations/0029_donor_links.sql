-- ImpactOS 0029: gifts of goods, which donor supports which beneficiary, contact with donors, and the donation summary.

-- ---------- gifts of goods ----------
create table public.in_kind_donations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  donor_id uuid not null,
  donated_on date not null,
  item_id uuid not null,
  quantity numeric(12, 2) not null check (quantity > 0),
  unit_id uuid not null,
  description text check (char_length(description) <= 500),
  -- What it is worth, as told by the donor. It is not money, so it does not go to Finance.
  value_inr numeric(14, 2) not null check (value_inr > 0),
  remarks text check (char_length(remarks) <= 2000),
  cancelled_at timestamptz,
  cancel_reason text check (char_length(cancel_reason) between 3 and 500),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check ((cancelled_at is null) = (cancel_reason is null)),
  unique (organization_id, id),
  foreign key (organization_id, donor_id) references public.donors (organization_id, id),
  foreign key (organization_id, item_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, unit_id) references public.lookup_values (organization_id, id)
);
create index in_kind_donations_date on public.in_kind_donations (organization_id, donated_on desc);
create index in_kind_donations_donor on public.in_kind_donations (donor_id);
call app.standard_table('public.in_kind_donations');
alter table public.donation_receipts add foreign key (organization_id, in_kind_id) references public.in_kind_donations (organization_id, id);

-- ---------- donors and beneficiaries ----------
create table public.donor_beneficiaries (
  donor_id uuid not null,
  beneficiary_id uuid not null,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  since date not null default current_date,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  primary key (donor_id, beneficiary_id),
  foreign key (organization_id, donor_id) references public.donors (organization_id, id) on delete cascade,
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade
);
create index donor_beneficiaries_ben on public.donor_beneficiaries (beneficiary_id);
call app.standard_table('public.donor_beneficiaries');

-- ---------- contact with donors ----------
create table public.donor_engagements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  donor_id uuid not null,
  member_id uuid not null,
  engaged_on date not null,
  type_id uuid not null,
  medium_id uuid not null,
  plan_id uuid,
  subject text not null check (char_length(btrim(subject)) between 2 and 200),
  direction text not null check (direction in ('to_donor', 'from_donor')),
  led_to_donation boolean not null default false,
  description text check (char_length(description) <= 4000),
  remarks text check (char_length(remarks) <= 2000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, donor_id) references public.donors (organization_id, id),
  foreign key (organization_id, member_id) references public.organization_members (organization_id, id),
  foreign key (organization_id, type_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, medium_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, plan_id) references public.lookup_values (organization_id, id)
);
create index donor_engagements_date on public.donor_engagements (organization_id, engaged_on desc);
create index donor_engagements_donor on public.donor_engagements (donor_id);
call app.standard_table('public.donor_engagements');

create function app.check_donor_part() returns trigger
language plpgsql security definer set search_path = '' as $$
declare j jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end; c record; v_day date := coalesce(j ->> 'donated_on', j ->> 'engaged_on')::date;
begin
  if tg_op = 'UPDATE' and new.donor_id <> old.donor_id then raise exception 'It cannot move to another donor' using errcode = '42501'; end if;
  if tg_op = 'INSERT' and exists (select 1 from public.donors d where d.id = new.donor_id and d.trashed_at is not null) then
    raise exception 'This donor is in the trash' using hint = 'donorTrashed';
  end if;
  for c in select * from (values ('item_id', 'in_kind_item'), ('unit_id', 'in_kind_unit'), ('type_id', 'engagement_type'), ('medium_id', 'engagement_medium'), ('plan_id', 'donation_plan')) x (col, list) loop
    if j ->> c.col is not null and not app.in_list(new.organization_id, (j ->> c.col)::uuid, c.list, j -> c.col is distinct from o -> c.col) then
      raise exception 'Choose from the list' using hint = 'listChoice', detail = c.col;
    end if;
  end loop;
  if v_day > app.today() and v_day is distinct from coalesce(o ->> 'donated_on', o ->> 'engaged_on')::date then raise exception 'The date is in the future' using hint = 'dateFuture'; end if;
  if j ->> 'member_id' is not null and j -> 'member_id' is distinct from o -> 'member_id'
     and not exists (select 1 from public.organization_members m where m.id = (j ->> 'member_id')::uuid and m.status = 'active') then
    raise exception 'Choose an active user' using hint = 'memberInactive';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.in_kind_donations for each row execute function app.check_donor_part();
create trigger c_check before insert or update on public.donor_engagements for each row execute function app.check_donor_part();

-- What is printed cannot change while the receipt is valid. A cancelled gift stays as it is.
create function app.guard_in_kind() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.cancelled_at is not null then raise exception 'This gift is cancelled' using hint = 'giftCancelled'; end if;
  if (new.donated_on, new.item_id, new.quantity, new.unit_id, new.description, new.value_inr) is distinct from (old.donated_on, old.item_id, old.quantity, old.unit_id, old.description, old.value_inr)
     and exists (select 1 from public.donation_receipts r where r.in_kind_id = new.id and r.cancelled_at is null) then
    raise exception 'It has a receipt' using hint = 'receiptLocks';
  end if;
  return new;
end $$;
create trigger c_receipt before update on public.in_kind_donations for each row execute function app.guard_in_kind();

create function public.cancel_in_kind(p_gift uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.in_kind_donations; v_reason text := btrim(coalesce(p_reason, ''));
begin
  select * into g from public.in_kind_donations where id = p_gift for update;
  if not found or not app.can(g.organization_id, 'fundraising.donation.status') then raise exception 'You cannot cancel this gift' using errcode = '42501'; end if;
  if char_length(v_reason) < 3 then raise exception 'Say why' using hint = 'reasonNeeded'; end if;
  if exists (select 1 from public.donation_receipts where in_kind_id = g.id and cancelled_at is null) then
    if not app.can(g.organization_id, 'fundraising.receipt') then raise exception 'It has a receipt' using hint = 'receiptLocks'; end if;
    update public.donation_receipts set cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = left(v_reason, 500) where in_kind_id = g.id and cancelled_at is null;
  end if;
  update public.in_kind_donations set cancelled_at = now(), cancel_reason = left(v_reason, 500) where id = g.id;
end $$;

create function public.issue_in_kind_receipt(p_gift uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g public.in_kind_donations; v_id uuid;
begin
  select * into g from public.in_kind_donations where id = p_gift for update;
  if not found or not app.can(g.organization_id, 'fundraising.receipt') then raise exception 'You cannot give this receipt' using errcode = '42501'; end if;
  if g.cancelled_at is not null then raise exception 'This gift is cancelled' using hint = 'giftCancelled'; end if;
  if exists (select 1 from public.donation_receipts r where r.in_kind_id = g.id and r.cancelled_at is null) then raise exception 'It has a receipt' using hint = 'receiptExists'; end if;
  insert into public.donation_receipts (organization_id, donor_id, in_kind_id, series, number, issued_on, gift_on, amount, tax_benefit, tax_reason, details, donor_pan_encrypted)
    values (g.organization_id, g.donor_id, g.id, 'receipt_in_kind', app.next_number(g.organization_id, 'receipt_in_kind'), app.today(), g.donated_on, g.value_inr, false, 'inKind',
      app.receipt_facts(g.organization_id, g.donor_id) || jsonb_build_object('gift', jsonb_build_object('quantity', g.quantity, 'description', g.description,
        'item', (select label from public.lookup_values where id = g.item_id), 'item_hi', (select label_hi from public.lookup_values where id = g.item_id),
        'unit', (select label from public.lookup_values where id = g.unit_id), 'unit_hi', (select label_hi from public.lookup_values where id = g.unit_id))),
      (select p.pan_encrypted from public.donor_private p where p.donor_id = g.donor_id))
    returning id into v_id;
  return v_id;
end $$;

-- ---------- rules ----------
create policy read on public.in_kind_donations for select to authenticated using (organization_id in (select app.orgs_can('fundraising.donation.view')));
create policy add on public.in_kind_donations for insert to authenticated with check (organization_id in (select app.orgs_can('fundraising.donation.add')));
create policy edit on public.in_kind_donations for update to authenticated
  using (organization_id in (select app.orgs_can('fundraising.donation.add'))) with check (organization_id in (select app.orgs_can('fundraising.donation.add')));
grant select, insert (organization_id, donor_id, donated_on, item_id, quantity, unit_id, description, value_inr, remarks),
  update (donated_on, item_id, quantity, unit_id, description, value_inr, remarks) on public.in_kind_donations to authenticated;

create policy read on public.donor_beneficiaries for select to authenticated using (exists (select 1 from public.donors d where d.id = donor_id));
create policy add on public.donor_beneficiaries for insert to authenticated with check (organization_id in (select app.orgs_can('fundraising.donor.edit'))
  and exists (select 1 from public.donors d where d.id = donor_id) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id and b.trashed_at is null));
create policy remove on public.donor_beneficiaries for delete to authenticated using (organization_id in (select app.orgs_can('fundraising.donor.edit')));
grant select, insert (organization_id, donor_id, beneficiary_id, since, note), delete on public.donor_beneficiaries to authenticated;

create policy read on public.donor_engagements for select to authenticated using (exists (select 1 from public.donors d where d.id = donor_id));
create policy add on public.donor_engagements for insert to authenticated with check (organization_id in (select app.orgs_can('fundraising.engagement')) and exists (select 1 from public.donors d where d.id = donor_id));
create policy edit on public.donor_engagements for update to authenticated
  using (organization_id in (select app.orgs_can('fundraising.engagement'))) with check (organization_id in (select app.orgs_can('fundraising.engagement')));
grant select, insert (organization_id, donor_id, member_id, engaged_on, type_id, medium_id, plan_id, subject, direction, led_to_donation, description, remarks),
  update (member_id, engaged_on, type_id, medium_id, plan_id, subject, direction, led_to_donation, description, remarks) on public.donor_engagements to authenticated;

-- ---------- the donation summary ----------
-- Only money that was received. "part" says what "key" is: an id of a list value or type, text, or a month.
create function public.donation_summary(p_org uuid, p_from date, p_to date) returns table (part text, key text, amount numeric, month_amount numeric, n bigint)
language sql stable security invoker set search_path = '' as $$
  with x as (
    select d.*, o.type_id, coalesce(nullif(btrim(o.data ->> 'city_or_taluk'), ''), '') as city, v.behaviour,
           case when d.donated_on >= date_trunc('month', app.today())::date then d.amount_inr else 0 end as m
      from public.donations d join public.donors o on o.id = d.donor_id join public.lookup_values v on v.id = d.status_id
     where d.organization_id = p_org and d.donated_on between p_from and p_to),
  r as (select * from x where behaviour = 'received')
  select 'purpose', purpose_id::text, sum(amount_inr), sum(m), count(*) from r group by purpose_id
  union all select 'plan', plan_id::text, sum(amount_inr), sum(m), count(*) from r group by plan_id
  union all select 'category', category_id::text, sum(amount_inr), sum(m), count(*) from r group by category_id
  union all select 'method', method_id::text, sum(amount_inr), sum(m), count(*) from r group by method_id
  union all select 'type', type_id::text, sum(amount_inr), sum(m), count(*) from r group by type_id
  union all select 'city', city, sum(amount_inr), sum(m), count(*) from r group by city
  union all select 'month', to_char(donated_on, 'YYYY-MM'), sum(amount_inr), sum(m), count(*) from r group by to_char(donated_on, 'YYYY-MM')
  union all select 'foreign', is_foreign::text, sum(amount_inr), sum(m), count(*) from r group by is_foreign
  union all select 'donors', null, 0, 0, count(distinct donor_id) from r
  union all select 'waiting', null, coalesce(sum(amount_inr), 0), 0, count(*) from x where behaviour = 'waiting' $$;

-- What each donor gave in a period, largest first.
create function public.donor_totals(p_org uuid, p_from date, p_to date, p_above numeric default 0) returns table (donor_id uuid, total numeric, n bigint, last_on date)
language sql stable security invoker set search_path = '' as $$
  select d.donor_id, sum(d.amount_inr), count(*), max(d.donated_on) from public.donations d join public.lookup_values v on v.id = d.status_id
   where d.organization_id = p_org and d.donated_on between p_from and p_to and v.behaviour = 'received'
   group by d.donor_id having sum(d.amount_inr) > p_above order by 2 desc $$;

revoke all on function app.check_donor_part(), app.guard_in_kind() from public;
revoke all on function public.cancel_in_kind(uuid, text), public.issue_in_kind_receipt(uuid), public.donation_summary(uuid, date, date), public.donor_totals(uuid, date, date, numeric) from public, anon;
grant execute on function public.cancel_in_kind(uuid, text), public.issue_in_kind_receipt(uuid), public.donation_summary(uuid, date, date), public.donor_totals(uuid, date, date, numeric) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'donor_links', 140, $json${
  "lists": [
    {"key":"in_kind_item","name":"Non Financial Items","name_hi":"वस्तुएँ","values":[{"key":"groceries","label":"Groceries","label_hi":"राशन"},{"key":"clothes","label":"Clothes","label_hi":"कपड़े"},{"key":"blankets","label":"Blankets","label_hi":"कंबल"},
      {"key":"books","label":"Books","label_hi":"किताबें"},{"key":"medicines","label":"Medicines","label_hi":"दवाइयाँ"},{"key":"laptops","label":"Laptops","label_hi":"लैपटॉप"}]},
    {"key":"in_kind_unit","name":"Units","name_hi":"इकाई","values":[{"key":"numbers","label":"Numbers","label_hi":"नग"},{"key":"packets","label":"Packets","label_hi":"पैकेट"},{"key":"kg","label":"Kg","label_hi":"किलो"},{"key":"boxes","label":"Boxes","label_hi":"डिब्बे"}]},
    {"key":"engagement_type","name":"Type Of Engagement","name_hi":"संपर्क का प्रकार","values":[{"key":"thanks_letter","label":"Thanks Letter","label_hi":"धन्यवाद पत्र"},{"key":"invitation","label":"Invitation","label_hi":"निमंत्रण"},
      {"key":"pitch","label":"Pitch"},{"key":"proposal","label":"Proposal","label_hi":"प्रस्ताव"},{"key":"other","label":"Other Key Communication","label_hi":"अन्य ज़रूरी संपर्क"}]},
    {"key":"engagement_medium","name":"Medium","name_hi":"माध्यम","values":[{"key":"call","label":"Call","label_hi":"कॉल"},{"key":"email","label":"EMail","label_hi":"ईमेल"},{"key":"in_person","label":"In-person","label_hi":"मिलकर"},
      {"key":"online","label":"Online","label_hi":"ऑनलाइन"},{"key":"post","label":"Post","label_hi":"डाक"},{"key":"courier","label":"Courier","label_hi":"कूरियर"},{"key":"sms","label":"SMS"}]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'donor_links';
