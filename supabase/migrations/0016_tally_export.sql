-- ImpactOS 0016: the Tally export. An exported entry is locked, so Tally and the app always agree.

create table public.tally_exports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  from_date date not null,
  to_date date not null check (to_date >= from_date),
  company text not null,
  entry_count int not null,
  income numeric(14, 2) not null,
  expense numeric(14, 2) not null,
  unlocked_at timestamptz,
  unlocked_by uuid,
  unlock_reason text check (char_length(unlock_reason) <= 300),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id)
);
create index tally_exports_org on public.tally_exports (organization_id, created_at desc);

-- Voucher numbers start again in each financial year, by the date of the entry and not of the export.
create table public.voucher_counters (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  year_start date not null,
  next_value int not null default 1,
  primary key (organization_id, year_start)
);

alter table public.finance_entries
  add column export_id uuid,
  -- The ledgers at the moment of export. A later change of a category must not change a file that was already imported.
  add column voucher jsonb,
  add foreign key (organization_id, export_id) references public.tally_exports (organization_id, id),
  add check ((status = 'exported') = (export_id is not null)),
  add check ((status = 'exported') = (voucher is not null));
create index finance_entries_export on public.finance_entries (export_id) where export_id is not null;

call app.standard_table('public.tally_exports');
call app.standard_table('public.voucher_counters', 'none');
create policy read on public.tally_exports for select to authenticated using (organization_id in (select app.orgs_can('finance.view')));
grant select on public.tally_exports to authenticated;

-- Locks every approved entry between two dates and gives voucher numbers. p_count and p_total are what the person saw.
create function public.create_tally_export(p_org uuid, p_from date, p_to date, p_count int, p_total numeric) returns uuid
language plpgsql security definer set search_path = '' as $$
declare f public.finance_settings; v_id uuid; v_count int; v_in numeric; v_out numeric; v_year date; v_no int; r record;
begin
  if p_org not in (select app.orgs_can('finance.tally')) then
    raise exception 'You cannot export to Tally' using errcode = '42501';
  end if;
  -- One export at a time for an NGO, so numbers never repeat.
  select * into f from public.finance_settings where organization_id = p_org for update;
  perform 1 from public.finance_entries where organization_id = p_org and status = 'approved' and entry_date between p_from and p_to order by id for update;
  select count(*), coalesce(sum(amount) filter (where kind = 'income'), 0), coalesce(sum(amount) filter (where kind = 'expense'), 0)
    into v_count, v_in, v_out
    from public.finance_entries where organization_id = p_org and status = 'approved' and entry_date between p_from and p_to;
  if v_count = 0 or v_count <> p_count or v_in + v_out <> p_total then
    raise exception 'The entries have changed' using hint = 'entryChanged';
  end if;
  if exists (select 1 from (
        select lower(btrim(c.tally_ledger)) as ledger, lower(btrim(c.tally_group)) as grp from public.finance_entries e
          join public.finance_categories c on c.id = e.category_id
         where e.organization_id = p_org and e.status = 'approved' and e.entry_date between p_from and p_to
        union
        select lower(btrim(s.tally_ledger)), lower(btrim(s.tally_group)) from public.finance_entries e
          join public.payment_sources s on s.id = e.source_id
         where e.organization_id = p_org and e.status = 'approved' and e.entry_date between p_from and p_to) x
      group by ledger having count(*) > 1) then
    raise exception 'One ledger is under two groups' using hint = 'ledgerTwoGroups';
  end if;
  insert into public.tally_exports (organization_id, from_date, to_date, company, entry_count, income, expense)
    values (p_org, p_from, p_to, f.tally_company, v_count, v_in, v_out) returning id into v_id;
  for r in select e.id, e.kind, e.entry_date, e.voucher_no, c.tally_ledger, c.tally_group, s.tally_ledger as source_ledger,
                  s.tally_group as source_group, s.voucher_type
             from public.finance_entries e join public.finance_categories c on c.id = e.category_id join public.payment_sources s on s.id = e.source_id
            where e.organization_id = p_org and e.status = 'approved' and e.entry_date between p_from and p_to
            order by e.entry_date, e.created_at, e.id loop
    -- An entry that was exported before and unlocked keeps its number.
    if r.voucher_no is null then
      v_year := app.year_start(p_org, r.entry_date);
      insert into public.voucher_counters as k (organization_id, year_start, next_value) values (p_org, v_year, 2)
        on conflict (organization_id, year_start) do update set next_value = k.next_value + 1 returning next_value - 1 into v_no;
      r.voucher_no := format('%s/%s-%s/%s', f.voucher_prefix, to_char(v_year, 'YY'), to_char(v_year + interval '1 year', 'YY'), lpad(v_no::text, greatest(4, length(v_no::text)), '0'));
    end if;
    update public.finance_entries set status = 'exported', export_id = v_id, voucher_no = r.voucher_no,
           voucher = jsonb_build_object('type', case when r.voucher_type = 'journal' then 'Journal' when r.kind = 'income' then 'Receipt' else 'Payment' end,
                                        'ledger', btrim(r.tally_ledger), 'group', btrim(r.tally_group),
                                        'source_ledger', btrim(r.source_ledger), 'source_group', btrim(r.source_group))
     where id = r.id;
  end loop;
  return v_id;
end $$;

-- Opens the entries of an export again. Voucher numbers stay the same, so a new import replaces the old vouchers.
create function public.unlock_tally_export(p_export uuid, p_reason text) returns int
language plpgsql security definer set search_path = '' as $$
declare x public.tally_exports; v_count int;
begin
  select * into x from public.tally_exports where id = p_export for update;
  if x.id is null or not app.can(x.organization_id, 'finance.tally') then
    raise exception 'You cannot unlock this export' using errcode = '42501';
  end if;
  if x.unlocked_at is not null then raise exception 'It is already unlocked' using hint = 'entryChanged'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then raise exception 'Say why' using hint = 'noteNeeded'; end if;
  update public.finance_entries set status = 'approved', export_id = null, voucher = null where export_id = p_export;
  get diagnostics v_count = row_count;
  update public.tally_exports set unlocked_at = now(), unlocked_by = auth.uid(), unlock_reason = left(btrim(p_reason), 300) where id = p_export;
  return v_count;
end $$;

revoke all on function public.create_tally_export(uuid, date, date, int, numeric), public.unlock_tally_export(uuid, text) from public, anon;
grant execute on function public.create_tally_export(uuid, date, date, int, numeric), public.unlock_tally_export(uuid, text) to authenticated;
