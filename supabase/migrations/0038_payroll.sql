-- ImpactOS 0038: payroll. One run for each month: draft, approved, paid. The database works everything out, and each line
-- keeps a copy of what it was worked out from, so an old payslip never changes.
--
-- The rates are rows with a start date, because the law changes them. The start values below must be confirmed by the
-- NGO's accountant:
--   * PF: 12% each, on wages up to a ceiling: 15,000, and 25,000 since 17 September 2026 (S.O. 5109(E)). Months count
--     whole here, so the new ceiling starts with October 2026.
--   * ESI: 0.75% and 3.25% of wages, for people with wages up to 21,000. It goes on until the end of the half-year
--     (April to September, October to March) when the pay rises above the limit.
--   * Wages, since the Labour Codes of 21 November 2025: basic pay and allowances, without house rent and the like; but
--     what is left out may be at most half of the pay, and the rest is added back.

create table public.payroll_rates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  starts_on date not null check (extract(day from starts_on) = 1),
  pf_employee numeric(5, 2) not null check (pf_employee between 0 and 100),
  pf_employer numeric(5, 2) not null check (pf_employer between 0 and 100),
  pf_ceiling numeric(12, 2) not null check (pf_ceiling >= 0),
  esi_employee numeric(5, 2) not null check (esi_employee between 0 and 100),
  esi_employer numeric(5, 2) not null check (esi_employer between 0 and 100),
  esi_limit numeric(12, 2) not null check (esi_limit >= 0),
  -- "Other allowance" counts as wages.
  other_counts boolean not null default true,
  -- What does not count as wages may be at most this share of the pay. 100 switches the rule off.
  excluded_max numeric(5, 2) not null default 50 check (excluded_max between 0 and 100),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, starts_on)
);
create table public.payroll_runs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  status text not null default 'draft' check (status in ('draft', 'approved', 'paid')),
  prepared_by uuid,
  prepared_at timestamptz,
  approved_by uuid,
  approved_at timestamptz,
  paid_on date,
  paid_by uuid,
  source_id uuid,
  reference text check (char_length(reference) <= 60),
  -- Why it was opened again, or why the payment was taken back.
  reopen_reason text check (char_length(reopen_reason) <= 500),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check ((status = 'draft') = (approved_at is null)),
  check ((status = 'paid') = (paid_on is not null)),
  unique (organization_id, id),
  unique (organization_id, month),
  foreign key (organization_id, source_id) references public.payment_sources (organization_id, id)
);
create table public.payroll_lines (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  run_id uuid not null,
  month date not null,
  employee_id uuid not null,
  -- Name, code, job, bank and the NGO as they were.
  facts jsonb not null,
  days smallint not null,
  unpaid_days numeric(5, 1) not null,
  basic numeric(12, 2) not null,
  hra numeric(12, 2) not null,
  other_allowance numeric(12, 2) not null,
  -- Earned: the three above for the paid days.
  gross numeric(12, 2) not null,
  addition numeric(12, 2) not null default 0 check (addition >= 0),
  deduction numeric(12, 2) not null default 0 check (deduction >= 0),
  adjust_note text check (char_length(adjust_note) <= 300),
  pf_wages numeric(12, 2) not null,
  pf numeric(12, 2) not null,
  pf_employer numeric(12, 2) not null,
  esi_wages numeric(12, 2) not null,
  esi numeric(12, 2) not null,
  esi_employer numeric(12, 2) not null,
  professional_tax numeric(12, 2) not null,
  tds numeric(12, 2) not null,
  net numeric(12, 2) not null generated always as (gross + addition - deduction - pf - esi - professional_tax - tds) stored,
  sent_at timestamptz,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (addition + deduction = 0 or adjust_note is not null),
  unique (run_id, employee_id),
  foreign key (organization_id, run_id) references public.payroll_runs (organization_id, id) on delete cascade,
  foreign key (organization_id, employee_id) references public.employees (organization_id, id)
);
create index payroll_lines_employee on public.payroll_lines (employee_id, month desc);
call app.standard_table('public.payroll_rates');
call app.standard_table('public.payroll_runs');
call app.standard_table('public.payroll_lines', 'names_only');

create or replace function app.month_locked(p_org uuid, p_from date, p_to date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.payroll_runs r where r.organization_id = p_org and r.status <> 'draft' and r.month <= p_to and (r.month + interval '1 month')::date > p_from) $$;

-- The salary of a month that is closed cannot change behind its payslips.
create function app.guard_pay() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_from date := case when tg_op = 'DELETE' then old.starts_on when tg_op = 'UPDATE' then least(old.starts_on, new.starts_on) else new.starts_on end; v_emp uuid := coalesce(new.employee_id, old.employee_id);
begin
  if exists (select 1 from public.payroll_lines l join public.payroll_runs r on r.id = l.run_id where l.employee_id = v_emp and r.status <> 'draft' and l.month >= v_from) then
    raise exception 'The payroll of that month is closed' using hint = 'payMonthLocked', detail = 'starts_on';
  end if;
  return coalesce(new, old);
end $$;
create trigger c_guard before insert or update on public.employee_pay for each row execute function app.guard_pay();
create trigger c_guard_delete before delete on public.employee_pay for each row when (pg_trigger_depth() = 0) execute function app.guard_pay();

-- Days without pay between two dates: absent without leave, unpaid leave, and half days when the NGO wants that.
create function app.unpaid_days(p_employee uuid, p_from date, p_to date) returns numeric
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(x.leave_unpaid + greatest(0, x.away - x.leave_all)), 0) from (
    select case when d.off then 0 else case a.mark when 'absent' then 1 when 'half_day' then case when s.half_day_unpaid then 0.5 else 0 end else 0 end end as away,
           coalesce(l.part, 0) as leave_all, case when l.paid then 0 else coalesce(l.part, 0) end as leave_unpaid
      from public.employees e join public.hr_settings s on s.organization_id = e.organization_id
      cross join lateral (select g::date as day, app.is_day_off(e.organization_id, e.branch_id, g::date) as off from generate_series(p_from::timestamp, p_to::timestamp, interval '1 day') g) d
      left join public.attendance a on a.employee_id = e.id and a.day = d.day
      left join lateral (select case when r.half_day then 0.5 else 1 end as part, t.paid from public.leave_requests r join public.leave_types t on t.id = r.type_id
                          where r.employee_id = e.id and r.status = 'approved' and d.day between r.starts_on and r.ends_on and (t.counts_every_day or not d.off) limit 1) l on true
     where e.id = p_employee) x $$;

-- Wages in the sense of the law, from the parts of a salary.
create function app.wages(r public.payroll_rates, p_basic numeric, p_hra numeric, p_other numeric) returns numeric
language sql immutable set search_path = '' as $$
  select p_basic + case when r.other_counts then p_other else 0 end
       + greatest(0, p_hra + case when r.other_counts then 0 else p_other end - (p_basic + p_hra + p_other) * r.excluded_max / 100) $$;

create function app.fill_payroll(p_run uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  run public.payroll_runs; r public.payroll_rates; e record; p public.employee_pay; p0 public.employee_pay;
  v_end date; v_half date; v_n int; v_from date; v_to date; v_unpaid numeric; f numeric; v_gross numeric; w numeric; v_pf_w numeric; v_esi_w numeric; v_ids uuid[] := '{}';
begin
  select * into run from public.payroll_runs where id = p_run;
  v_end := (run.month + interval '1 month')::date - 1;
  v_n := v_end - run.month + 1;
  -- The first month of the ESI half-year.
  v_half := make_date(extract(year from run.month)::int - case when extract(month from run.month) < 4 then 1 else 0 end, case when extract(month from run.month) between 4 and 9 then 4 else 10 end, 1);
  select * into r from public.payroll_rates where organization_id = run.organization_id order by (starts_on <= run.month) desc, case when starts_on <= run.month then run.month - starts_on else starts_on - run.month end limit 1;
  if r.id is null then raise exception 'There are no payroll rates' using hint = 'payrollRates'; end if;
  for e in
    select x.*, b.name as branch, d.name as department, v.label as designation, i.account_last4, i.bank_name, i.pan_last4, i.uan, i.esi_number
      from public.employees x join public.branches b on b.id = x.branch_id left join public.departments d on d.id = x.department_id left join public.lookup_values v on v.id = x.designation_id left join public.employee_private i on i.employee_id = x.id
     where x.organization_id = run.organization_id and x.code is not null and x.pay_basis <> 'unpaid' and x.joined_on <= v_end and coalesce(x.left_on, 'infinity') >= run.month
  loop
    select * into p from public.employee_pay where employee_id = e.id and starts_on <= v_end order by starts_on desc limit 1;
    continue when p.id is null;
    v_ids := v_ids || e.id;
    v_from := greatest(e.joined_on, run.month); v_to := least(coalesce(e.left_on, v_end), v_end);
    v_unpaid := least(v_n, v_n - (v_to - v_from + 1) + app.unpaid_days(e.id, v_from, v_to));
    f := (v_n - v_unpaid) / v_n;
    v_gross := round((p.basic + p.hra + p.other_allowance) * f);
    v_pf_w := 0; v_esi_w := 0;
    if e.pay_basis = 'payroll' then
      w := round(app.wages(r, p.basic, p.hra, p.other_allowance) * f);
      if p.pf_member then v_pf_w := case when p.pf_above_ceiling then w else least(w, r.pf_ceiling) end; end if;
      if p.esi_member then
        -- Who is covered is decided by the pay at the start of the half-year, or when the person joined.
        select * into p0 from public.employee_pay where employee_id = e.id order by (starts_on <= v_half) desc, case when starts_on <= v_half then v_half - starts_on else starts_on - v_half end limit 1;
        if app.wages(r, p0.basic, p0.hra, p0.other_allowance) <= r.esi_limit or app.wages(r, p.basic, p.hra, p.other_allowance) <= r.esi_limit then v_esi_w := w; end if;
      end if;
    end if;
    insert into public.payroll_lines as l (organization_id, run_id, month, employee_id, facts, days, unpaid_days, basic, hra, other_allowance, gross, pf_wages, pf, pf_employer, esi_wages, esi, esi_employer, professional_tax, tds)
      values (run.organization_id, run.id, run.month, e.id,
        jsonb_build_object('name', e.name, 'code', e.code, 'designation', e.designation, 'department', e.department, 'branch', e.branch, 'joined_on', e.joined_on, 'pay_basis', e.pay_basis,
          'bank', e.bank_name, 'account_last4', e.account_last4, 'pan_last4', e.pan_last4, 'uan', e.uan, 'esi_number', e.esi_number, 'org', (select o.name from public.organizations o where o.id = run.organization_id)),
        v_n, v_unpaid, p.basic, p.hra, p.other_allowance, v_gross,
        v_pf_w, round(v_pf_w * r.pf_employee / 100), round(v_pf_w * r.pf_employer / 100), v_esi_w, ceil(v_esi_w * r.esi_employee / 100), ceil(v_esi_w * r.esi_employer / 100),
        case when v_gross > 0 then p.professional_tax else 0 end, case when v_gross > 0 then p.tds else 0 end)
    on conflict (run_id, employee_id) do update set facts = excluded.facts, days = excluded.days, unpaid_days = excluded.unpaid_days, basic = excluded.basic, hra = excluded.hra, other_allowance = excluded.other_allowance, gross = excluded.gross,
      pf_wages = excluded.pf_wages, pf = excluded.pf, pf_employer = excluded.pf_employer, esi_wages = excluded.esi_wages, esi = excluded.esi, esi_employer = excluded.esi_employer, professional_tax = excluded.professional_tax, tds = excluded.tds;
  end loop;
  delete from public.payroll_lines where run_id = run.id and employee_id <> all (v_ids);
end $$;

-- Makes the draft of a month, or works it out again. Additions and deductions typed by hand stay.
create function public.prepare_payroll(p_org uuid, p_month date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_status text; v_month date := date_trunc('month', p_month)::date;
begin
  if p_org not in (select app.orgs_can('hr.payroll')) then raise exception 'You cannot prepare payroll' using errcode = '42501'; end if;
  if v_month is null or v_month > app.today() then raise exception 'That month has not started' using hint = 'payrollMonth'; end if;
  insert into public.payroll_runs (organization_id, month) values (p_org, v_month) on conflict (organization_id, month) do nothing;
  select id, status into v_id, v_status from public.payroll_runs where organization_id = p_org and month = v_month for update;
  if v_status <> 'draft' then raise exception 'It is approved already' using hint = 'payrollLocked'; end if;
  perform app.fill_payroll(v_id);
  update public.payroll_runs set prepared_by = auth.uid(), prepared_at = now() where id = v_id;
  return v_id;
end $$;

create function public.adjust_payroll(p_line uuid, p_addition numeric, p_deduction numeric, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare l public.payroll_lines;
begin
  select * into l from public.payroll_lines where id = p_line for update;
  if not found or not app.can(l.organization_id, 'hr.payroll') then raise exception 'You cannot change this' using errcode = '42501'; end if;
  if (select status from public.payroll_runs where id = l.run_id for update) <> 'draft' then raise exception 'It is approved already' using hint = 'payrollLocked'; end if;
  if coalesce(p_addition, 0) + coalesce(p_deduction, 0) > 0 and coalesce(char_length(btrim(p_note)), 0) < 3 then raise exception 'Say why' using hint = 'reasonNeeded', detail = 'note'; end if;
  update public.payroll_lines set addition = coalesce(p_addition, 0), deduction = coalesce(p_deduction, 0), adjust_note = left(nullif(btrim(p_note), ''), 300) where id = l.id;
end $$;

-- p_total is what the person saw. When attendance, leave or a salary changed since, nothing is approved.
create function public.approve_payroll(p_run uuid, p_total numeric) returns void
language plpgsql security definer set search_path = '' as $$
declare run public.payroll_runs;
begin
  select * into run from public.payroll_runs where id = p_run for update;
  if not found or not app.can(run.organization_id, 'hr.payroll.approve') then raise exception 'You cannot approve payroll' using errcode = '42501'; end if;
  if run.status <> 'draft' then raise exception 'It is approved already' using hint = 'payrollLocked'; end if;
  if run.prepared_by = auth.uid() and run.organization_id not in (select app.orgs_full_access()) then raise exception 'Someone else must approve it' using hint = 'payrollOwn'; end if;
  perform app.fill_payroll(run.id);
  if not exists (select 1 from public.payroll_lines where run_id = run.id) then raise exception 'Nobody is in it' using hint = 'payrollEmpty'; end if;
  if (select sum(net) from public.payroll_lines where run_id = run.id) is distinct from p_total then raise exception 'Something changed' using hint = 'payrollChanged'; end if;
  if exists (select 1 from public.payroll_lines where run_id = run.id and net < 0) then raise exception 'A net pay is below zero' using hint = 'payNegative'; end if;
  update public.payroll_runs set status = 'approved', approved_by = auth.uid(), approved_at = now() where id = run.id;
end $$;

create function public.reopen_payroll(p_run uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare run public.payroll_runs;
begin
  select * into run from public.payroll_runs where id = p_run for update;
  if not found or not app.can(run.organization_id, 'hr.payroll.approve') then raise exception 'You cannot open this payroll' using errcode = '42501'; end if;
  if run.status <> 'approved' then raise exception 'It is not waiting for payment' using hint = 'payrollLocked'; end if;
  if coalesce(char_length(btrim(p_reason)), 0) < 3 then raise exception 'Say why' using hint = 'reasonNeeded', detail = 'reason'; end if;
  update public.payroll_runs set status = 'draft', approved_by = null, approved_at = null, reopen_reason = left(btrim(p_reason), 500) where id = run.id;
end $$;

-- The salaries are paid outside the app and recorded here. Finance gets one entry for the month. PF, ESI and tax are
-- recorded in Finance when they are paid to the offices.
create function public.pay_payroll(p_run uuid, p_total numeric, p_paid_on date, p_source uuid, p_reference text) returns void
language plpgsql security definer set search_path = '' as $$
declare run public.payroll_runs; v_total numeric; v_people int; v_cat uuid; v_ref text := nullif(btrim(p_reference), '');
begin
  select * into run from public.payroll_runs where id = p_run for update;
  if not found or not app.can(run.organization_id, 'hr.payroll.pay') then raise exception 'You cannot record payments' using errcode = '42501'; end if;
  if run.status <> 'approved' then raise exception 'It is not waiting for payment' using hint = 'payrollLocked'; end if;
  if p_paid_on is null or p_paid_on > app.today() then raise exception 'The date is in the future' using hint = 'dateFuture', detail = 'paid_on'; end if;
  if v_ref is null then raise exception 'Enter the reference' using hint = 'required', detail = 'reference'; end if;
  select sum(net), count(*) into v_total, v_people from public.payroll_lines where run_id = run.id;
  if v_total is distinct from p_total then raise exception 'Something changed' using hint = 'payrollChanged'; end if;
  if app.org_has_module(run.organization_id, 'finance') then
    if not exists (select 1 from public.payment_sources s where s.id = p_source and s.organization_id = run.organization_id and s.active) then raise exception 'Choose an account' using hint = 'listChoice', detail = 'source_id'; end if;
    select c.id into v_cat from public.finance_categories c left join public.hr_settings s on s.organization_id = c.organization_id where c.organization_id = run.organization_id and c.kind = 'expense' and c.active
     order by c.id is not distinct from s.salary_category_id desc, c.sort, c.label limit 1;
    if v_cat is null then raise exception 'Finance has no expense category' using hint = 'financeSetup'; end if;
    if v_total > 0 then
      insert into public.finance_entries (organization_id, kind, entry_date, category_id, source_id, party, amount, narration, status, reviewed_by, reviewed_at, origin, origin_id)
        values (run.organization_id, 'expense', p_paid_on, v_cat, p_source, 'Staff salaries', v_total,
          format('Salaries for %s, %s people, ref %s', to_char(run.month, 'FMMonth YYYY'), v_people, left(v_ref, 60)), 'approved', auth.uid(), now(), 'payroll', run.id);
    end if;
  else p_source := null; end if;
  update public.payroll_runs set status = 'paid', paid_on = p_paid_on, paid_by = auth.uid(), source_id = p_source, reference = left(v_ref, 60) where id = run.id;
end $$;

create function public.undo_payroll_payment(p_run uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare run public.payroll_runs;
begin
  select * into run from public.payroll_runs where id = p_run for update;
  if not found or not app.can(run.organization_id, 'hr.payroll.pay') then raise exception 'You cannot change payments' using errcode = '42501'; end if;
  if run.status <> 'paid' then raise exception 'It is not paid' using hint = 'payrollLocked'; end if;
  if coalesce(char_length(btrim(p_reason)), 0) < 3 then raise exception 'Say why' using hint = 'reasonNeeded', detail = 'reason'; end if;
  if exists (select 1 from public.finance_entries where organization_id = run.organization_id and origin = 'payroll' and origin_id = run.id and status = 'exported') then raise exception 'It has gone to Tally' using hint = 'entryExported'; end if;
  delete from public.finance_entries where organization_id = run.organization_id and origin = 'payroll' and origin_id = run.id;
  update public.payroll_runs set status = 'approved', paid_on = null, paid_by = null, source_id = null, reference = null, reopen_reason = left(btrim(p_reason), 500) where id = run.id;
end $$;

-- Employees who should be paid in a month but cannot be: without a salary, or without a bank account.
create function public.payroll_gaps(p_org uuid, p_month date) returns table (employee_id uuid, name text, problem text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.name, x.problem from public.employees e
    cross join lateral (select 'noPay' as problem where not exists (select 1 from public.employee_pay p where p.employee_id = e.id and p.starts_on < p_month + interval '1 month')
                        union all select 'noBank' where not exists (select 1 from public.employee_private i where i.employee_id = e.id and i.account_encrypted is not null)) x
   where e.organization_id = p_org and p_org in (select app.orgs_can('hr.payroll')) and e.code is not null and e.pay_basis <> 'unpaid' and e.joined_on < p_month + interval '1 month' and coalesce(e.left_on, 'infinity') >= p_month
   order by e.name $$;
create function public.payroll_accounts(p_org uuid) returns table (id uuid, name text)
language sql stable security definer set search_path = '' as $$
  select s.id, s.label from public.payment_sources s where s.organization_id = p_org and s.active and app.org_has_module(p_org, 'finance') and p_org in (select app.orgs_can('hr.payroll.pay')) order by s.sort, s.label $$;
create function public.salary_categories(p_org uuid) returns table (id uuid, name text, active boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, c.label, c.active from public.finance_categories c where c.organization_id = p_org and c.kind = 'expense' and app.org_has_module(p_org, 'finance') and p_org in (select app.orgs_can('hr.setup')) order by c.sort, c.label $$;
create function public.payslips_sent(p_lines uuid[]) returns void
language sql security definer set search_path = '' as $$
  update public.payroll_lines l set sent_at = now() where l.id = any (p_lines) and app.can(l.organization_id, 'hr.payroll') $$;

-- ---------- rules ----------
create policy read on public.payroll_rates for select to authenticated using (organization_id in (select app.orgs_can('hr.payroll')) or organization_id in (select app.orgs_can('hr.setup')));
create policy add on public.payroll_rates for insert to authenticated with check (organization_id in (select app.orgs_can('hr.setup')));
create policy edit on public.payroll_rates for update to authenticated using (organization_id in (select app.orgs_can('hr.setup'))) with check (organization_id in (select app.orgs_can('hr.setup')));
grant select, insert, update on public.payroll_rates to authenticated;
create policy read on public.payroll_runs for select to authenticated using (
  organization_id in (select app.orgs_can('hr.payroll')) or organization_id in (select app.orgs_can('hr.payroll.approve')) or organization_id in (select app.orgs_can('hr.payroll.pay')));
grant select on public.payroll_runs to authenticated;
create function app.my_payslips() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select l.id from public.payroll_lines l join public.payroll_runs r on r.id = l.run_id where r.status = 'paid' and l.employee_id in (select app.my_employee_ids()) $$;
-- Everyone sees their own payslips, once they are paid.
create policy read on public.payroll_lines for select to authenticated using (
  organization_id in (select app.orgs_can('hr.payroll')) or organization_id in (select app.orgs_can('hr.payroll.approve')) or organization_id in (select app.orgs_can('hr.payroll.pay')) or id in (select app.my_payslips()));
grant select on public.payroll_lines to authenticated;

create or replace function app.hr_switched_on() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.organization_modules where organization_id = new.organization_id and module = 'hr') then
    perform app.add_hr_defaults(new.organization_id);
    perform app.add_payroll_defaults(new.organization_id);
  end if;
  return null;
end $$;
create function app.add_payroll_defaults(p_org uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.payroll_rates (organization_id, starts_on, pf_employee, pf_employer, pf_ceiling, esi_employee, esi_employer, esi_limit)
    select p_org, x.d, 12, 12, x.c, 0.75, 3.25, 21000 from (values (date '2025-12-01', 15000), (date '2026-10-01', 25000)) x (d, c)
     where not exists (select 1 from public.payroll_rates where organization_id = p_org) $$;
select app.add_payroll_defaults(organization_id) from public.organization_modules where module = 'hr';

revoke all on function app.guard_pay(), app.unpaid_days(uuid, date, date), app.wages(public.payroll_rates, numeric, numeric, numeric), app.fill_payroll(uuid), app.my_payslips(), app.add_payroll_defaults(uuid) from public;
grant execute on function app.my_payslips() to authenticated, service_role;
revoke all on function public.prepare_payroll(uuid, date), public.adjust_payroll(uuid, numeric, numeric, text), public.approve_payroll(uuid, numeric), public.reopen_payroll(uuid, text), public.pay_payroll(uuid, numeric, date, uuid, text),
  public.undo_payroll_payment(uuid, text), public.payroll_gaps(uuid, date), public.payroll_accounts(uuid), public.salary_categories(uuid), public.payslips_sent(uuid[]) from public, anon;
grant execute on function public.prepare_payroll(uuid, date), public.adjust_payroll(uuid, numeric, numeric, text), public.approve_payroll(uuid, numeric), public.reopen_payroll(uuid, text), public.pay_payroll(uuid, numeric, date, uuid, text),
  public.undo_payroll_payment(uuid, text), public.payroll_gaps(uuid, date), public.payroll_accounts(uuid), public.salary_categories(uuid), public.payslips_sent(uuid[]) to authenticated;
