-- ImpactOS 0028: donation receipts. A receipt is a copy of the facts on the day it was given: the NGO, the donor, the
-- amount and the wording. It never changes afterwards. To correct it, cancel it and give a new one. A cancelled receipt
-- keeps its number, and the number is never used again.

create table public.donation_receipts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  donor_id uuid not null,
  -- One of the two. The second is for gifts of goods, see 0029.
  donation_id uuid,
  in_kind_id uuid,
  series text not null check (series in ('receipt', 'receipt_fcra', 'receipt_in_kind')),
  number text not null,
  issued_on date not null,
  gift_on date not null,
  amount numeric(14, 2) not null check (amount > 0),
  tax_benefit boolean not null,
  -- Why there is no tax benefit: a key of a text in the app.
  tax_reason text,
  details jsonb not null,
  donor_pan_encrypted text,
  sent_at timestamptz,
  sent_to text,
  cancelled_at timestamptz,
  cancelled_by uuid,
  cancel_reason text check (char_length(cancel_reason) between 3 and 500),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (num_nonnulls(donation_id, in_kind_id) = 1),
  check (tax_benefit = (tax_reason is null)),
  check ((cancelled_at is null) = (cancel_reason is null)),
  unique (organization_id, id),
  unique (organization_id, number),
  foreign key (organization_id, donor_id) references public.donors (organization_id, id),
  foreign key (organization_id, donation_id) references public.donations (organization_id, id)
);
create unique index donation_receipts_current on public.donation_receipts (donation_id) where cancelled_at is null and donation_id is not null;
create unique index donation_receipts_current_in_kind on public.donation_receipts (in_kind_id) where cancelled_at is null and in_kind_id is not null;
create index donation_receipts_donor on public.donation_receipts (donor_id);
create index donation_receipts_date on public.donation_receipts (organization_id, issued_on desc);
call app.standard_table('public.donation_receipts', 'names_only');

create policy read on public.donation_receipts for select to authenticated using (organization_id in (select app.orgs_can('fundraising.donation.view')));
-- Everything except the encrypted PAN. Nobody writes here directly.
grant select (id, organization_id, donor_id, donation_id, in_kind_id, series, number, issued_on, gift_on, amount, tax_benefit, tax_reason, details,
  sent_at, sent_to, cancelled_at, cancelled_by, cancel_reason, created_at, created_by) on public.donation_receipts to authenticated;

-- Why a donation gets no tax benefit, or null when it does.
create function app.donation_tax_reason(d public.donations) returns text
language sql stable security definer set search_path = '' as $$
  select case
    when not d.tax_benefit then 'notAsked'
    when d.is_foreign then 'foreign'
    when nullif(btrim(o.reg_80g_number), '') is null then 'noRegistration'
    when o.reg_80g_valid_until < d.donated_on then 'expired'
    when app.behaviour(d.method_id) = 'cash' and d.amount_inr > s.cash_limit then 'cash'
    when not exists (select 1 from public.donor_private p where p.donor_id = d.donor_id and (p.pan_encrypted is not null or p.other_id_encrypted is not null)) then 'noId'
  end from public.organization_details o, public.fundraising_settings s where o.organization_id = d.organization_id and s.organization_id = d.organization_id $$;

create function public.donation_tax_check(p_donation uuid) returns text
language sql stable security definer set search_path = '' as $$
  select app.donation_tax_reason(d) from public.donations d where d.id = p_donation and d.organization_id in (select app.orgs_can('fundraising.donation.view')) $$;

-- The facts that every receipt copies: the NGO, the donor and the wording.
create function app.receipt_facts(p_org uuid, p_donor uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'org', jsonb_build_object('name', o.name, 'address', concat_ws(', ', nullif(d.address_1, ''), nullif(d.address_2, ''), nullif(d.address_3, ''), nullif(d.city, ''), nullif(d.district, ''), nullif(d.state, ''), nullif(d.pin_code, '')),
      'contact', concat_ws(', ', nullif(d.phone, ''), nullif(d.email, ''), nullif(d.website, '')), 'pan', d.pan, 'reg_80g', d.reg_80g_number, 'reg_80g_until', d.reg_80g_valid_until, 'fcra', d.fcra_details),
    'donor', jsonb_build_object('file_no', x.file_no, 'name', concat_ws(' ', (select v.label from public.lookup_values v join public.lookup_lists l on l.id = v.list_id
        where l.organization_id = p_org and l.key = 'donor_title' and v.key = x.data ->> 'title'), x.name),
      'address', concat_ws(', ', x.data ->> 'address_first_line', x.data ->> 'address_second_line', x.data ->> 'city_or_taluk', x.data ->> 'district',
        (select v.label from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = p_org and l.key = 'state' and v.key = x.data ->> 'state'), x.data ->> 'pin_code',
        (select v.label from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = p_org and l.key = 'donor_country' and v.key = x.data ->> 'country')),
      'id_type', p.other_id_type, 'id_last4', p.other_id_last4, 'pan_last4', p.pan_last4),
    'words', jsonb_build_object('tax', s.tax_note, 'tax_hi', s.tax_note_hi, 'thanks', s.thanks_note, 'thanks_hi', s.thanks_note_hi, 'signatory', s.signatory_name, 'signatory_title', s.signatory_title))
  from public.organizations o join public.organization_details d on d.organization_id = o.id join public.fundraising_settings s on s.organization_id = o.id
  join public.donors x on x.organization_id = o.id and x.id = p_donor left join public.donor_private p on p.donor_id = x.id where o.id = p_org $$;

create function public.issue_receipt(p_donation uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare d public.donations; v_reason text; v_series text; v_id uuid; v_facts jsonb;
begin
  select * into d from public.donations where id = p_donation for update;
  if not found or not app.can(d.organization_id, 'fundraising.receipt') then raise exception 'You cannot give this receipt' using errcode = '42501'; end if;
  if app.behaviour(d.status_id) <> 'received' then raise exception 'The money has not been received' using hint = 'receiptNotReceived'; end if;
  if exists (select 1 from public.donation_receipts r where r.donation_id = d.id and r.cancelled_at is null) then
    raise exception 'It has a receipt' using hint = 'receiptExists';
  end if;
  v_facts := app.receipt_facts(d.organization_id, d.donor_id);
  if d.is_foreign and nullif(btrim(v_facts #>> '{org,fcra}'), '') is null then
    raise exception 'The FCRA registration is missing' using hint = 'fcraMissing';
  end if;
  v_reason := app.donation_tax_reason(d);
  v_series := case when d.is_foreign then 'receipt_fcra' else 'receipt' end;
  insert into public.donation_receipts (organization_id, donor_id, donation_id, series, number, issued_on, gift_on, amount, tax_benefit, tax_reason, details, donor_pan_encrypted)
    values (d.organization_id, d.donor_id, d.id, v_series, app.next_number(d.organization_id, v_series), app.today(), d.donated_on, d.amount_inr, v_reason is null, v_reason,
      v_facts || jsonb_build_object('gift', jsonb_build_object('currency', d.currency, 'amount', d.amount, 'rate', d.exchange_rate, 'reference', d.reference, 'instrument_date', d.instrument_date, 'bank', d.bank_details,
        'cash', app.behaviour(d.method_id) = 'cash', 'kind', app.behaviour(d.category_id),
        'method', (select label from public.lookup_values where id = d.method_id), 'method_hi', (select label_hi from public.lookup_values where id = d.method_id),
        'category', (select label from public.lookup_values where id = d.category_id), 'category_hi', (select label_hi from public.lookup_values where id = d.category_id),
        'purpose', (select label from public.lookup_values where id = coalesce(d.purpose_id, d.plan_id)), 'purpose_hi', (select label_hi from public.lookup_values where id = coalesce(d.purpose_id, d.plan_id)))),
      (select p.pan_encrypted from public.donor_private p where p.donor_id = d.donor_id))
    returning id into v_id;
  return v_id;
end $$;

create function public.cancel_receipt(p_receipt uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.donation_receipts;
begin
  select * into r from public.donation_receipts where id = p_receipt for update;
  if not found or not app.can(r.organization_id, 'fundraising.receipt') then raise exception 'You cannot cancel this receipt' using errcode = '42501'; end if;
  if r.cancelled_at is not null then raise exception 'It is already cancelled' using hint = 'receiptCancelled'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'Say why' using hint = 'reasonNeeded'; end if;
  update public.donation_receipts set cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = left(btrim(p_reason), 500) where id = r.id;
end $$;

create function public.receipt_sent(p_receipt uuid, p_to text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.donation_receipts r set sent_at = now(), sent_to = left(p_to, 254)
   where r.id = p_receipt and r.cancelled_at is null and app.can(r.organization_id, 'fundraising.receipt');
  if not found then raise exception 'You cannot send this receipt' using errcode = '42501'; end if;
end $$;

-- What is printed on a receipt cannot change while the receipt is valid.
create function app.guard_receipted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.donated_on, new.currency, new.amount, new.exchange_rate, new.method_id, new.instrument_date, new.reference, new.bank_details, new.plan_id, new.purpose_id, new.category_id, new.tax_benefit)
     is distinct from (old.donated_on, old.currency, old.amount, old.exchange_rate, old.method_id, old.instrument_date, old.reference, old.bank_details, old.plan_id, old.purpose_id, old.category_id, old.tax_benefit)
     and exists (select 1 from public.donation_receipts r where r.donation_id = new.id and r.cancelled_at is null) then
    raise exception 'It has a receipt' using hint = 'receiptLocks';
  end if;
  return new;
end $$;
create trigger c_receipt before update on public.donations for each row execute function app.guard_receipted();

-- "Manage Donations": one or many at once, all or none. Money that turns out not to be there also cancels its receipt.
create function public.set_donation_status(p_org uuid, p_ids uuid[], p_status uuid, p_on date default null, p_reason text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare d public.donations; v_new text; v_count int := 0; v_reason text := nullif(btrim(p_reason), ''); v_on date := coalesce(p_on, app.today());
begin
  if p_org not in (select app.orgs_can('fundraising.donation.status')) then raise exception 'You cannot change the status' using errcode = '42501'; end if;
  if not app.in_list(p_org, p_status, 'donation_status') then raise exception 'Choose a status from the list' using hint = 'statusChoice'; end if;
  v_new := app.behaviour(p_status);
  for d in select * from public.donations where id = any (p_ids) and organization_id = p_org order by id for update loop
    if d.status_id = p_status then continue; end if;
    if v_on > app.today() or v_on < d.donated_on then raise exception 'The date is not valid' using hint = 'statusDate'; end if;
    if v_new = 'failed' and v_reason is null then raise exception 'Say why' using hint = 'reasonNeeded'; end if;
    if v_new <> 'received' and exists (select 1 from public.donation_receipts r where r.donation_id = d.id and r.cancelled_at is null) then
      if p_org not in (select app.orgs_can('fundraising.receipt')) then raise exception 'It has a receipt' using hint = 'receiptLocks'; end if;
      if coalesce(char_length(v_reason), 0) < 3 then raise exception 'Say why' using hint = 'reasonNeeded'; end if;
      update public.donation_receipts set cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = left(v_reason, 500) where donation_id = d.id and cancelled_at is null;
    end if;
    insert into public.donation_status_changes (organization_id, donation_id, from_status_id, to_status_id, changed_on, reason) values (p_org, d.id, d.status_id, p_status, v_on, left(v_reason, 500));
    update public.donations set status_id = p_status where id = d.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke all on function app.donation_tax_reason(public.donations), app.receipt_facts(uuid, uuid), app.guard_receipted() from public;
revoke all on function public.donation_tax_check(uuid), public.issue_receipt(uuid), public.cancel_receipt(uuid, text), public.receipt_sent(uuid, text),
  public.set_donation_status(uuid, uuid[], uuid, date, text) from public, anon;
grant execute on function public.donation_tax_check(uuid), public.issue_receipt(uuid), public.cancel_receipt(uuid, text), public.receipt_sent(uuid, text),
  public.set_donation_status(uuid, uuid[], uuid, date, text) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'receipts', 130, $json${
  "numbers": [
    {"key":"receipt","name":"Donation receipt","pattern":"R/{FY}/{N}","digits":4,"restart_yearly":true},
    {"key":"receipt_fcra","name":"Donation receipt, foreign (FCRA)","pattern":"FC/{FY}/{N}","digits":4,"restart_yearly":true},
    {"key":"receipt_in_kind","name":"Receipt for goods","pattern":"NF/{FY}/{N}","digits":4,"restart_yearly":true}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'receipts';
