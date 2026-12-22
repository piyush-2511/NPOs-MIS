-- ImpactOS 0014: the budget of a program, split by category, and how much of it is used.

create table public.program_budget_heads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  program_id uuid not null,
  category_id uuid not null,
  kind text not null default 'expense' check (kind = 'expense'),
  amount numeric(14, 2) not null check (amount >= 0),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (program_id, category_id),
  foreign key (organization_id, program_id) references public.programs (organization_id, id) on delete cascade,
  foreign key (organization_id, category_id, kind) references public.finance_categories (organization_id, id, kind)
);
call app.standard_table('public.program_budget_heads');
create trigger b_lock before update on public.program_budget_heads for each row execute function app.lock_columns('program_id', 'category_id');

create policy read on public.program_budget_heads for select to authenticated using (organization_id in (select app.orgs_can('finance.view')));
create policy add on public.program_budget_heads for insert to authenticated with check (organization_id in (select app.orgs_can('finance.budget')));
create policy edit on public.program_budget_heads for update to authenticated
  using (organization_id in (select app.orgs_can('finance.budget'))) with check (organization_id in (select app.orgs_can('finance.budget')));
create policy remove on public.program_budget_heads for delete to authenticated using (organization_id in (select app.orgs_can('finance.budget')));
grant select, insert (organization_id, program_id, category_id, amount), update (amount), delete on public.program_budget_heads to authenticated;

-- Approved money only. Claims that are on their way are shown apart, because they will be spent soon.
create function public.program_money(p_org uuid) returns table (program_id uuid, received numeric, spent numeric, unpaid_claims numeric)
language sql stable security invoker set search_path = '' as $$
  select p.id,
         coalesce((select sum(e.amount) from public.finance_entries e where e.program_id = p.id and e.kind = 'income' and e.status in ('approved', 'exported')), 0),
         coalesce((select sum(e.amount) from public.finance_entries e where e.program_id = p.id and e.kind = 'expense' and e.status in ('approved', 'exported')), 0),
         coalesce((select sum(b.amount) from public.expense_claims c join public.expense_claim_bills b on b.claim_id = c.id and b.paid_on is null
                    where c.program_id = p.id and c.status in ('supervisor', 'approval', 'payment')), 0)
    from public.programs p
   where p.organization_id = p_org and p_org in (select app.orgs_can('finance.view')) $$;

-- Every budget head, and every category that has spending without a budget.
create function public.program_heads(p_program uuid) returns table (head_id uuid, category_id uuid, category text, budget numeric, spent numeric)
language sql stable security invoker set search_path = '' as $$
  with s as (select e.category_id, sum(e.amount) as spent from public.finance_entries e
              where e.program_id = p_program and e.kind = 'expense' and e.status in ('approved', 'exported') group by e.category_id),
       h as (select b.id, b.category_id, b.amount from public.program_budget_heads b where b.program_id = p_program)
  select h.id, c.id, c.label, coalesce(h.amount, 0), coalesce(s.spent, 0)
    from h full join s on s.category_id = h.category_id
    join public.finance_categories c on c.id = coalesce(h.category_id, s.category_id)
   order by c.sort, lower(c.label) $$;

revoke all on function public.program_money(uuid), public.program_heads(uuid) from public, anon;
grant execute on function public.program_money(uuid), public.program_heads(uuid) to authenticated;
