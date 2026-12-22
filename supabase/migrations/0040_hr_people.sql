-- ImpactOS 0040: names and approved leave for those who mark attendance, decide on leave or do payroll. They need no right
-- to open the staff files for it.

create function public.hr_people(p_org uuid) returns table (id uuid, name text, code text, branch_id uuid, department_id uuid, designation_id uuid, joined_on date, left_on date, active boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, e.name, e.code, e.branch_id, e.department_id, e.designation_id, e.joined_on, e.left_on, app.behaviour(e.status_id) is distinct from 'left'
    from public.employees e
   where e.organization_id = p_org and e.code is not null and e.branch_id in (select app.my_branches())
     and exists (select 1 from unnest(array['hr.employee.view', 'hr.attendance', 'hr.leave.view', 'hr.leave.approve', 'hr.payroll', 'hr.payroll.approve']) p where app.can(p_org, p))
   order by e.name, e.code $$;

create function public.approved_leave(p_org uuid, p_from date, p_to date) returns table (employee_id uuid, type_id uuid, starts_on date, ends_on date, half_day boolean, every_day boolean)
language sql stable security definer set search_path = '' as $$
  select r.employee_id, r.type_id, r.starts_on, r.ends_on, r.half_day, t.counts_every_day
    from public.leave_requests r join public.leave_types t on t.id = r.type_id join public.employees e on e.id = r.employee_id
   where r.organization_id = p_org and r.status = 'approved' and r.starts_on <= p_to and r.ends_on >= p_from
     and (r.employee_id in (select app.my_employee_ids()) or (e.branch_id in (select app.my_branches()) and (app.can(p_org, 'hr.attendance') or app.can(p_org, 'hr.leave.view')))) $$;
revoke all on function public.hr_people(uuid), public.approved_leave(uuid, date, date) from public, anon;
grant execute on function public.hr_people(uuid), public.approved_leave(uuid, date, date) to authenticated;
