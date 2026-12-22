-- ImpactOS 0012: income and expenses, bills, review and approval.
-- Errors that the person must read carry a hint: the name of a text in the app.

create table public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  entry_date date not null,
  category_id uuid not null,
  source_id uuid not null,
  program_id uuid,
  -- Paid to, or received from.
  party text not null check (char_length(btrim(party)) between 2 and 160),
  amount numeric(14, 2) not null check (amount > 0),
  narration text not null check (char_length(btrim(narration)) between 3 and 600),
  file_id uuid,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'exported')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text check (char_length(review_note) <= 500),
  -- Where it came from. Everything except 'typed' is written by another part of the app and cannot be edited here.
  origin text not null default 'typed' check (origin in ('typed', 'claim', 'donation', 'payroll', 'fee')),
  origin_id uuid,
  voucher_no text,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check ((origin = 'typed') = (origin_id is null)),
  unique (organization_id, id),
  -- One donation, claim bill, payroll or fee can never be counted twice.
  unique (organization_id, origin, origin_id),
  unique (organization_id, voucher_no),
  foreign key (organization_id, category_id, kind) references public.finance_categories (organization_id, id, kind),
  foreign key (organization_id, source_id) references public.payment_sources (organization_id, id),
  foreign key (organization_id, program_id) references public.programs (organization_id, id),
  foreign key (organization_id, file_id) references public.files (organization_id, id)
);
create index finance_entries_date on public.finance_entries (organization_id, entry_date desc);
create index finance_entries_status on public.finance_entries (organization_id, status, entry_date);
create index finance_entries_program on public.finance_entries (program_id) where program_id is not null;
create index finance_entries_same on public.finance_entries (organization_id, kind, amount, lower(party));
create index finance_entries_file on public.finance_entries (file_id) where file_id is not null;
call app.standard_table('public.finance_entries');

-- A person can attach only a file that they uploaded themselves and that the server has checked.
create function app.is_my_file(p_org uuid, p_file uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.files f
                  where f.id = p_file and f.organization_id = p_org and f.status = 'ready' and f.uploaded_by = auth.uid()) $$;

-- Runs with the rights of the caller, so it can tell a person (authenticated) from the app's own functions.
create function app.guard_entry() returns trigger
language plpgsql set search_path = '' as $$
declare o public.finance_entries;
begin
  if current_user <> 'authenticated' then return new; end if;
  if tg_op = 'UPDATE' then
    o := old;
    if o.status = 'exported' then raise exception 'It has gone to Tally' using hint = 'entryExported'; end if;
    if o.origin <> 'typed' then raise exception 'It came from another part of the app' using hint = 'entryFromElsewhere'; end if;
    if (new.entry_date, new.category_id, new.source_id, new.program_id, new.party, new.amount, new.narration, new.file_id)
       is not distinct from (o.entry_date, o.category_id, o.source_id, o.program_id, o.party, o.amount, o.narration, o.file_id) then
      return new;
    end if;
    -- A changed entry must be looked at again.
    new.status := 'pending'; new.reviewed_by := null; new.reviewed_at := null; new.review_note := null;
  end if;
  if new.entry_date > app.today() then raise exception 'The date is in the future' using hint = 'dateFuture'; end if;
  if new.category_id is distinct from o.category_id
     and not exists (select 1 from public.finance_categories c where c.id = new.category_id and c.active) then
    raise exception 'Choose an active category' using errcode = '22023';
  end if;
  if new.source_id is distinct from o.source_id
     and not exists (select 1 from public.payment_sources s where s.id = new.source_id and s.active) then
    raise exception 'Choose an active payment source' using errcode = '22023';
  end if;
  if new.file_id is not null and new.file_id is distinct from o.file_id and not app.is_my_file(new.organization_id, new.file_id) then
    raise exception 'Upload the bill again' using hint = 'billMissing';
  end if;
  return new;
end $$;
create trigger c_guard before insert or update on public.finance_entries for each row execute function app.guard_entry();
create trigger b_lock before update on public.finance_entries for each row execute function app.lock_columns('kind', 'origin', 'origin_id');

create policy read on public.finance_entries for select to authenticated using (organization_id in (select app.orgs_can('finance.view')));
create policy add on public.finance_entries for insert to authenticated with check (organization_id in (select app.orgs_can('finance.entry.add')));
create policy edit on public.finance_entries for update to authenticated
  using (organization_id in (select app.orgs_can('finance.entry.add'))) with check (organization_id in (select app.orgs_can('finance.entry.add')));
grant select,
  insert (organization_id, kind, entry_date, category_id, source_id, program_id, party, amount, narration, file_id),
  update (entry_date, category_id, source_id, program_id, party, amount, narration, file_id) on public.finance_entries to authenticated;

-- Approves or rejects. p_total is the amount the reviewer saw: if an entry was changed meanwhile, nothing happens.
create function public.review_entries(p_org uuid, p_ids uuid[], p_approve boolean, p_total numeric, p_note text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int; v_sum numeric; v_ids uuid[];
begin
  if p_org not in (select app.orgs_can('finance.review')) then
    raise exception 'You cannot review entries' using errcode = '42501';
  end if;
  if not p_approve and char_length(btrim(coalesce(p_note, ''))) < 5 then
    raise exception 'Say why' using hint = 'noteNeeded';
  end if;
  select array_agg(distinct x) into v_ids from unnest(p_ids) x;
  perform 1 from public.finance_entries where id = any (v_ids) order by id for update;
  select count(*), sum(amount) into v_count, v_sum from public.finance_entries
   where id = any (v_ids) and organization_id = p_org and status = 'pending';
  if v_count = 0 or v_count <> cardinality(v_ids) or v_sum is distinct from p_total then
    raise exception 'An entry has changed' using hint = 'entryChanged';
  end if;
  -- As with claims: a small NGO may have only one admin, but nobody else approves what they recorded themselves.
  if p_approve and p_org not in (select app.orgs_full_access())
     and exists (select 1 from public.finance_entries where id = any (v_ids) and created_by = auth.uid()) then
    raise exception 'You cannot approve your own entry' using hint = 'entryOwn';
  end if;
  update public.finance_entries
     set status = case when p_approve then 'approved' else 'rejected' end, reviewed_by = auth.uid(), reviewed_at = now(),
         review_note = case when p_approve then null else left(btrim(p_note), 500) end
   where id = any (v_ids);
  return v_count;
end $$;

-- Things worth a second look before approval.
create function public.entry_checks(p_org uuid, p_ids uuid[]) returns table (id uuid, duplicate boolean, no_bill boolean, unusual boolean)
language sql stable security invoker set search_path = '' as $$
  select e.id,
         exists (select 1 from public.finance_entries x
                  where x.organization_id = e.organization_id and x.id <> e.id and x.kind = e.kind and x.amount = e.amount
                    and lower(x.party) = lower(e.party) and x.status <> 'rejected'
                    and x.entry_date between e.entry_date - 3 and e.entry_date + 3),
         e.kind = 'expense' and e.file_id is null and e.origin = 'typed' and e.amount > s.bill_needed_above,
         e.kind = 'expense' and e.origin = 'typed' and e.amount > s.unusual_above
    from public.finance_entries e join public.finance_settings s on s.organization_id = e.organization_id
   where e.organization_id = p_org and e.id = any (p_ids) $$;

-- May the signed-in person open this file? Yes if they can see the record it belongs to. Later files add their own records.
create function public.can_open_file(p_file uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.files f where f.id = p_file)
      or exists (select 1 from public.finance_entries e where e.file_id = p_file) $$;

revoke all on function app.is_my_file(uuid, uuid), app.guard_entry() from public;
grant execute on function app.is_my_file(uuid, uuid) to authenticated, service_role;
revoke all on function public.review_entries(uuid, uuid[], boolean, numeric, text), public.entry_checks(uuid, uuid[]), public.can_open_file(uuid) from public, anon;
grant execute on function public.review_entries(uuid, uuid[], boolean, numeric, text), public.entry_checks(uuid, uuid[]), public.can_open_file(uuid) to authenticated;
