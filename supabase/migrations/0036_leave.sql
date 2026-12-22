-- ImpactOS 0036: holidays, leave types and leave. The leave that is left is always worked out from the approved requests.
-- The leave year is the financial year of the NGO.

create table public.hr_settings (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  -- 1 is Monday, 7 is Sunday.
  weekly_off smallint[] not null default '{7}' check (weekly_off <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[] and cardinality(weekly_off) < 7),
  -- A day marked "half day" without leave costs half a day of pay.
  half_day_unpaid boolean not null default false,
  salary_category_id uuid,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, salary_category_id) references public.finance_categories (organization_id, id)
);
create table public.holidays (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  name_hi text check (char_length(name_hi) <= 120),
  day date not null,
  -- On an optional holiday the office is open; a person takes leave for it.
  kind text not null default 'festival' check (kind in ('national', 'festival', 'optional')),
  branch_id uuid,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, branch_id) references public.branches (organization_id, id)
);
create unique index holidays_name on public.holidays (organization_id, day, lower(btrim(name)), coalesce(branch_id, '00000000-0000-0000-0000-000000000000'));
create table public.leave_types (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  name_hi text check (char_length(name_hi) <= 80),
  -- Empty means no limit.
  days_per_year numeric(5, 1) check (days_per_year > 0 and days_per_year <= 366),
  paid boolean not null default true,
  -- Long leave such as maternity leave also counts Sundays and holidays.
  counts_every_day boolean not null default false,
  active boolean not null default true,
  sort int not null default 100,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id)
);
create unique index leave_types_name on public.leave_types (organization_id, lower(btrim(name)));
create table public.leave_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  type_id uuid not null,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on and ends_on < starts_on + 366),
  half_day boolean not null default false,
  days numeric(5, 1) not null default 0,
  reason text check (char_length(reason) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  decided_by uuid,
  decided_at timestamptz,
  decision_note text check (char_length(decision_note) <= 500),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (not half_day or starts_on = ends_on),
  unique (organization_id, id),
  foreign key (organization_id, employee_id) references public.employees (organization_id, id),
  foreign key (organization_id, type_id) references public.leave_types (organization_id, id)
);
create index leave_requests_employee on public.leave_requests (employee_id, starts_on);
create index leave_requests_status on public.leave_requests (organization_id, status, starts_on);
call app.standard_table('public.hr_settings');
call app.standard_table('public.holidays');
call app.standard_table('public.leave_types');
call app.standard_table('public.leave_requests');
create trigger b_lock before update on public.leave_requests for each row execute function app.lock_columns('employee_id');

create function app.is_day_off(p_org uuid, p_branch uuid, p_day date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.hr_settings s where s.organization_id = p_org and extract(isodow from p_day)::smallint = any (s.weekly_off))
      or exists (select 1 from public.holidays h where h.organization_id = p_org and h.day = p_day and h.kind <> 'optional' and (h.branch_id is null or h.branch_id = p_branch)) $$;
-- Days of leave between two dates: working days, or every day for long leave.
create function app.leave_days(p_org uuid, p_branch uuid, p_from date, p_to date, p_half boolean, p_every boolean) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(count(*) filter (where p_every or not app.is_day_off(p_org, p_branch, d::date)), 0) * case when p_half then 0.5 else 1 end
    from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') d $$;

-- Replaced in 0038: is the payroll of that month approved or paid?
create function app.month_locked(p_org uuid, p_from date, p_to date) returns boolean
language sql stable security definer set search_path = '' as $$ select false $$;

create function app.check_leave() returns trigger
language plpgsql security definer set search_path = '' as $$
declare e public.employees; t public.leave_types;
begin
  if tg_op = 'UPDATE' and (new.type_id, new.starts_on, new.ends_on, new.half_day) = (old.type_id, old.starts_on, old.ends_on, old.half_day) then return new; end if;
  -- Locked, so that two requests at the same moment cannot overlap.
  select * into e from public.employees where id = new.employee_id for update;
  select * into t from public.leave_types where id = new.type_id;
  if e.code is null then raise exception 'The induction is not finished' using hint = 'finishInduction'; end if;
  if not t.active and (tg_op = 'INSERT' or new.type_id <> old.type_id) then raise exception 'Choose from the list' using hint = 'listChoice', detail = 'type_id'; end if;
  if new.starts_on < e.joined_on or new.ends_on > coalesce(e.left_on, 'infinity') then raise exception 'Not employed on these days' using hint = 'notEmployed', detail = 'starts_on'; end if;
  if exists (select 1 from public.leave_requests x where x.employee_id = new.employee_id and x.id <> new.id and x.status in ('pending', 'approved') and x.starts_on <= new.ends_on and x.ends_on >= new.starts_on) then
    raise exception 'There is leave on these days' using hint = 'leaveOverlap', detail = 'starts_on';
  end if;
  new.days := app.leave_days(new.organization_id, e.branch_id, new.starts_on, new.ends_on, new.half_day, t.counts_every_day);
  if new.days = 0 then raise exception 'These are all days off' using hint = 'leaveNoDays', detail = 'starts_on'; end if;
  return new;
end $$;
create trigger c_check before insert or update on public.leave_requests for each row execute function app.check_leave();

create function app.leave_year(p_org uuid, p_day date) returns date
language sql stable security definer set search_path = '' as $$
  select make_date(extract(year from p_day)::int - case when extract(month from p_day) < m then 1 else 0 end, m, 1)
    from (select coalesce((select financial_year_start_month from public.organization_details where organization_id = p_org), 4)::int as m) x $$;
-- Days of one kind of leave in one leave year. A request over two years counts in each for its own days.
create function app.leave_used(p_employee uuid, p_type uuid, p_year date, p_status text) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(app.leave_days(r.organization_id, e.branch_id, greatest(r.starts_on, p_year), least(r.ends_on, (p_year + interval '1 year')::date - 1), r.half_day, t.counts_every_day)), 0)
    from public.leave_requests r join public.employees e on e.id = r.employee_id join public.leave_types t on t.id = r.type_id
   where r.employee_id = p_employee and r.type_id = p_type and r.status = p_status and r.starts_on < p_year + interval '1 year' and r.ends_on >= p_year $$;

create function public.leave_balance(p_org uuid, p_day date default null, p_employee uuid default null) returns table (employee_id uuid, type_id uuid, allowed numeric, taken numeric, waiting numeric)
language sql stable security definer set search_path = '' as $$
  select e.id, t.id, t.days_per_year, app.leave_used(e.id, t.id, y.start, 'approved'), app.leave_used(e.id, t.id, y.start, 'pending')
    from public.employees e join public.leave_types t on t.organization_id = e.organization_id and t.active, (select app.leave_year(p_org, coalesce(p_day, app.today())) as start) y
   where e.organization_id = p_org and e.code is not null and (p_employee is null or e.id = p_employee)
     and ((p_org in (select app.orgs_can('hr.leave.view')) and e.branch_id in (select app.my_branches())) or e.id in (select app.my_employee_ids())) $$;

create function public.decide_leave(p_request uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.leave_requests; t public.leave_types; v_year date; v_note text := nullif(btrim(p_note), '');
begin
  select * into r from public.leave_requests where id = p_request;
  if not found or not app.hr_sees(r.employee_id, 'hr.leave.approve') then raise exception 'You cannot decide on this leave' using errcode = '42501'; end if;
  perform 1 from public.employees where id = r.employee_id for update;
  select * into r from public.leave_requests where id = p_request for update;
  if r.status <> 'pending' then raise exception 'It was decided already' using hint = 'leaveDecided'; end if;
  if r.employee_id in (select app.my_employee_ids()) and r.organization_id not in (select app.orgs_full_access()) then
    raise exception 'Someone else must decide on your leave' using hint = 'leaveOwn';
  end if;
  if not p_approve and coalesce(char_length(v_note), 0) < 3 then raise exception 'Say why' using hint = 'reasonNeeded'; end if;
  select * into t from public.leave_types where id = r.type_id;
  if p_approve then
    if not t.paid and app.month_locked(r.organization_id, r.starts_on, r.ends_on) then raise exception 'The payroll of this month is closed' using hint = 'monthLocked'; end if;
    if t.days_per_year is not null then
      v_year := app.leave_year(r.organization_id, r.starts_on);
      while v_year <= r.ends_on loop
        if app.leave_used(r.employee_id, t.id, v_year, 'approved')
           + app.leave_days(r.organization_id, (select branch_id from public.employees where id = r.employee_id), greatest(r.starts_on, v_year), least(r.ends_on, (v_year + interval '1 year')::date - 1), r.half_day, t.counts_every_day)
           > t.days_per_year then raise exception 'Not enough days are left' using hint = 'leaveBalance'; end if;
        v_year := (v_year + interval '1 year')::date;
      end loop;
    end if;
  end if;
  update public.leave_requests set status = case when p_approve then 'approved' else 'rejected' end, decided_by = auth.uid(), decided_at = now(), decision_note = left(v_note, 500) where id = r.id;
end $$;

-- A person takes back their own leave until it starts. HR can cancel any leave.
create function public.cancel_leave(p_request uuid, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.leave_requests; v_hr boolean;
begin
  select * into r from public.leave_requests where id = p_request for update;
  v_hr := app.hr_sees(r.employee_id, 'hr.leave.approve');
  if r.id is null or not (v_hr or r.employee_id in (select app.my_employee_ids())) then raise exception 'You cannot cancel this leave' using errcode = '42501'; end if;
  if r.status not in ('pending', 'approved') then raise exception 'It was decided already' using hint = 'leaveDecided'; end if;
  if not v_hr and r.status = 'approved' and r.starts_on <= app.today() then raise exception 'It has started' using hint = 'leaveStarted'; end if;
  if r.status = 'approved' and app.month_locked(r.organization_id, r.starts_on, r.ends_on) then raise exception 'The payroll of this month is closed' using hint = 'monthLocked'; end if;
  update public.leave_requests set status = 'cancelled', decided_by = auth.uid(), decided_at = now(), decision_note = left(nullif(btrim(p_note), ''), 500) where id = r.id;
end $$;

-- ---------- rules ----------
create policy read on public.hr_settings for select to authenticated using (organization_id in (select app.my_orgs()));
create policy edit on public.hr_settings for update to authenticated using (organization_id in (select app.orgs_can('hr.setup'))) with check (organization_id in (select app.orgs_can('hr.setup')));
grant select, update (weekly_off, half_day_unpaid, salary_category_id) on public.hr_settings to authenticated;
do $$
declare t text;
begin
  foreach t in array array['holidays', 'leave_types'] loop
    execute format('create policy read on public.%I for select to authenticated using (organization_id in (select app.my_orgs()))', t);
    execute format('create policy add on public.%I for insert to authenticated with check (organization_id in (select app.orgs_can(''hr.setup'')))', t);
    execute format('create policy edit on public.%I for update to authenticated using (organization_id in (select app.orgs_can(''hr.setup''))) with check (organization_id in (select app.orgs_can(''hr.setup'')))', t);
  end loop;
end $$;
create policy remove on public.holidays for delete to authenticated using (organization_id in (select app.orgs_can('hr.setup')));
grant select, delete, insert (organization_id, name, name_hi, day, kind, branch_id), update (name, name_hi, day, kind, branch_id) on public.holidays to authenticated;
grant select, insert (organization_id, name, name_hi, days_per_year, paid, counts_every_day, sort), update (name, name_hi, days_per_year, active, sort) on public.leave_types to authenticated;

create policy read on public.leave_requests for select to authenticated using (employee_id in (select app.my_employee_ids()) or app.hr_sees(employee_id, 'hr.leave.view'));
create policy add on public.leave_requests for insert to authenticated with check (employee_id in (select app.my_employee_ids()) or app.hr_sees(employee_id, 'hr.leave.approve'));
create policy edit on public.leave_requests for update to authenticated
  using (status = 'pending' and (employee_id in (select app.my_employee_ids()) or app.hr_sees(employee_id, 'hr.leave.approve'))) with check (status = 'pending');
grant select, insert (organization_id, employee_id, type_id, starts_on, ends_on, half_day, reason), update (type_id, starts_on, ends_on, half_day, reason) on public.leave_requests to authenticated;

create function app.add_hr_defaults(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare d date;
begin
  insert into public.hr_settings (organization_id) values (p_org) on conflict do nothing;
  update public.hr_settings set salary_category_id = (select id from public.finance_categories where organization_id = p_org and kind = 'expense' and label = 'Salary and Staff Cost') where organization_id = p_org and salary_category_id is null;
  if not exists (select 1 from public.leave_types where organization_id = p_org) then
    insert into public.leave_types (organization_id, name, name_hi, days_per_year, paid, counts_every_day, sort) values
      (p_org, 'Casual Leave', 'आकस्मिक अवकाश', 12, true, false, 10), (p_org, 'Sick Leave', 'बीमारी अवकाश', 6, true, false, 20), (p_org, 'Earned Leave', 'अर्जित अवकाश', 15, true, false, 30),
      (p_org, 'Maternity Leave', 'मातृत्व अवकाश', 182, true, true, 40), (p_org, 'Paternity Leave', 'पितृत्व अवकाश', 5, true, false, 50), (p_org, 'Unpaid Leave', 'अवैतनिक अवकाश', null, false, false, 60);
  end if;
  if not exists (select 1 from public.holidays where organization_id = p_org) then
    foreach d in array array[make_date(extract(year from app.today())::int, 1, 26), make_date(extract(year from app.today())::int, 8, 15), make_date(extract(year from app.today())::int, 10, 2)] loop
      if d < app.today() then d := (d + interval '1 year')::date; end if;
      insert into public.holidays (organization_id, name, name_hi, day, kind) values (p_org,
        case extract(month from d) when 1 then 'Republic Day' when 8 then 'Independence Day' else 'Gandhi Jayanti' end,
        case extract(month from d) when 1 then 'गणतंत्र दिवस' when 8 then 'स्वतंत्रता दिवस' else 'गांधी जयंती' end, d, 'national');
    end loop;
  end if;
end $$;
create function app.hr_switched_on() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.organization_modules where organization_id = new.organization_id and module = 'hr') then perform app.add_hr_defaults(new.organization_id); end if;
  return null;
end $$;
create trigger g_hr after insert on public.organization_modules for each row when (new.module in ('hr', 'finance')) execute function app.hr_switched_on();
select app.add_hr_defaults(organization_id) from public.organization_modules where module = 'hr';

revoke all on function app.is_day_off(uuid, uuid, date), app.leave_days(uuid, uuid, date, date, boolean, boolean), app.month_locked(uuid, date, date), app.check_leave(), app.leave_year(uuid, date),
  app.leave_used(uuid, uuid, date, text), app.add_hr_defaults(uuid), app.hr_switched_on() from public;
revoke all on function public.leave_balance(uuid, date, uuid), public.decide_leave(uuid, boolean, text), public.cancel_leave(uuid, text) from public, anon;
grant execute on function public.leave_balance(uuid, date, uuid), public.decide_leave(uuid, boolean, text), public.cancel_leave(uuid, text) to authenticated;
