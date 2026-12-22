-- ImpactOS 0015: the sums behind the reports and the Finance dashboard. They run with the rights of the person who asks.

-- The first day of the financial year that a date falls in. The first month is set under Admin > Organisation.
create function app.year_start(p_org uuid, p_date date) returns date
language sql stable security definer set search_path = '' as $$
  select (date_trunc('year', p_date) + make_interval(months => m - 1)
          - case when extract(month from p_date) < m then interval '1 year' else interval '0' end)::date
    from (select coalesce((select financial_year_start_month from public.organization_details where organization_id = p_org), 4) as m) x $$;

create function public.finance_report(p_org uuid, p_group text, p_from date, p_to date, p_pending boolean)
returns table (label text, income numeric, expense numeric, entries bigint)
language sql stable security invoker set search_path = '' as $$
  select x.label, coalesce(sum(x.amount) filter (where x.kind = 'income'), 0), coalesce(sum(x.amount) filter (where x.kind = 'expense'), 0), count(*)
    from (select e.kind, e.amount,
                 case p_group when 'category' then c.label when 'program' then p.name when 'party' then btrim(e.party)
                              when 'source' then s.label when 'person' then u.full_name end as label
            from public.finance_entries e
            join public.finance_categories c on c.id = e.category_id
            join public.payment_sources s on s.id = e.source_id
            left join public.programs p on p.id = e.program_id
            left join public.profiles u on u.id = e.created_by
           where e.organization_id = p_org and e.entry_date between p_from and p_to
             and (e.status in ('approved', 'exported') or (p_pending and e.status = 'pending'))) x
   group by x.label
   order by sum(x.amount) desc, x.label $$;

create function public.finance_months(p_org uuid, p_from date, p_to date, p_pending boolean)
returns table (month date, income numeric, expense numeric)
language sql stable security invoker set search_path = '' as $$
  select m::date, coalesce(sum(e.amount) filter (where e.kind = 'income'), 0), coalesce(sum(e.amount) filter (where e.kind = 'expense'), 0)
    from generate_series(date_trunc('month', p_from::timestamp), date_trunc('month', p_to::timestamp), interval '1 month') m
    left join public.finance_entries e on e.organization_id = p_org and e.entry_date between greatest(p_from, m::date) and least(p_to, (m + interval '1 month')::date - 1)
         and (e.status in ('approved', 'exported') or (p_pending and e.status = 'pending'))
   group by m order by m $$;

-- What each person got back for their claims.
create function public.payouts(p_org uuid, p_from date, p_to date) returns table (person_id uuid, name text, bills bigint, amount numeric)
language sql stable security invoker set search_path = '' as $$
  select c.person_id, p.full_name, count(*), sum(b.amount)
    from public.expense_claim_bills b join public.expense_claims c on c.id = b.claim_id
    join public.organization_members m on m.id = c.person_id join public.profiles p on p.id = m.user_id
   where b.organization_id = p_org and b.paid_on between p_from and p_to and p_org in (select app.orgs_can('finance.view'))
   group by c.person_id, p.full_name order by lower(p.full_name) $$;

create function public.finance_summary(p_org uuid) returns table (
  year_start date, month_income numeric, month_expense numeric, year_income numeric, year_expense numeric, balance numeric,
  waiting bigint, not_exported bigint, claims_to_pay numeric, claims_to_approve bigint)
language sql stable security invoker set search_path = '' as $$
  with d as (select app.today() as today, app.year_start(p_org, app.today()) as y),
       e as (select x.kind, x.entry_date, x.amount, x.status, s.voucher_type
               from public.finance_entries x join public.payment_sources s on s.id = x.source_id where x.organization_id = p_org),
       ok as (select * from e where status in ('approved', 'exported'))
  select d.y,
         coalesce((select sum(amount) from ok where kind = 'income' and entry_date >= date_trunc('month', d.today)), 0),
         coalesce((select sum(amount) from ok where kind = 'expense' and entry_date >= date_trunc('month', d.today)), 0),
         coalesce((select sum(amount) from ok where kind = 'income' and entry_date >= d.y), 0),
         coalesce((select sum(amount) from ok where kind = 'expense' and entry_date >= d.y), 0),
         -- A journal, such as a staff advance being used up, does not move money in the bank or the cash box.
         f.opening_balance + coalesce((select sum(case kind when 'income' then amount else -amount end) from ok where voucher_type = 'payment_receipt'), 0),
         (select count(*) from e where status = 'pending'),
         (select count(*) from e where status = 'approved'),
         coalesce((select sum(b.amount) from public.expense_claims c join public.expense_claim_bills b on b.claim_id = c.id and b.paid_on is null
                    where c.organization_id = p_org and c.status = 'payment'), 0),
         (select count(*) from public.expense_claims c where c.organization_id = p_org and c.status in ('supervisor', 'approval'))
    from d, public.finance_settings f where f.organization_id = p_org $$;

revoke all on function app.year_start(uuid, date) from public;
grant execute on function app.year_start(uuid, date) to authenticated, service_role;
revoke all on function public.finance_report(uuid, text, date, date, boolean), public.finance_months(uuid, date, date, boolean),
  public.payouts(uuid, date, date), public.finance_summary(uuid) from public, anon;
grant execute on function public.finance_report(uuid, text, date, date, boolean), public.finance_months(uuid, date, date, boolean),
  public.payouts(uuid, date, date), public.finance_summary(uuid) to authenticated;
