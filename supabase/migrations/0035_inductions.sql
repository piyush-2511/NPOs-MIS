-- ImpactOS 0035: induction. A new person is an employee without a code from the first day, and the 9 steps write into the
-- real staff file, so a step can be saved and continued later. Finishing checks the file itself, not only the ticks.
--   1 personal  2 contact  3 job  4 salary  5 ID and bank  6 family  7 education  8 papers  9 policies and app login

create table public.inductions (
  employee_id uuid primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  done smallint[] not null default '{}' check (done <@ array[1, 2, 3, 4, 5, 6, 7, 8, 9]::smallint[]),
  policies uuid[] not null default '{}' check (cardinality(policies) <= 50),
  policies_on date,
  finished_at timestamptz,
  finished_by uuid,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, employee_id) references public.employees (organization_id, id) on delete cascade
);
call app.standard_table('public.inductions');
create trigger b_lock before update on public.inductions for each row execute function app.lock_columns('employee_id');
create policy read on public.inductions for select to authenticated using (app.hr_sees(employee_id, 'hr.employee.view'));
create policy edit on public.inductions for update to authenticated using (finished_at is null and app.hr_sees(employee_id, 'hr.employee.edit')) with check (app.hr_sees(employee_id, 'hr.employee.edit'));
grant select, update (done, policies, policies_on) on public.inductions to authenticated;

create function public.start_induction(p_org uuid, p_type uuid, p_name text, p_branch uuid, p_joined date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  -- The rules of employees (who may add, and where) are checked by its trigger.
  insert into public.employees (organization_id, type_id, name, branch_id, joined_on) values (p_org, p_type, btrim(p_name), p_branch, p_joined) returning id into v_id;
  insert into public.inductions (employee_id, organization_id) values (v_id, p_org);
  return v_id;
end $$;

-- Gives the code and makes the person an active employee. A problem names its step in "detail".
create function public.finish_induction(p_employee uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare e public.employees; i public.inductions; v_step int; v_code text;
begin
  if not app.hr_sees(p_employee, 'hr.employee.edit') then raise exception 'You cannot finish this induction' using errcode = '42501'; end if;
  select * into e from public.employees where id = p_employee for update;
  select * into i from public.inductions where employee_id = p_employee for update;
  if e.code is not null or i.employee_id is null then raise exception 'It is finished already' using hint = 'inductionDone'; end if;
  v_step := case
    when not (i.done @> array[1]::smallint[]) then 1 when not (i.done @> array[2]::smallint[]) then 2
    when e.designation_id is null or e.department_id is null then 3
    when e.pay_basis <> 'unpaid' and not exists (select 1 from public.employee_pay p where p.employee_id = e.id) then 4
    when e.pay_basis <> 'unpaid' and not exists (select 1 from public.employee_private p where p.employee_id = e.id and p.account_encrypted is not null) then 5
    when not (i.done @> array[6]::smallint[]) then 6 when not (i.done @> array[7]::smallint[]) then 7
    when exists (select 1 from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = e.organization_id and l.key = 'staff_document' and v.active and v.behaviour = 'needed'
                   and not exists (select 1 from public.employee_entries x where x.employee_id = e.id and x.data ->> 'papers__document' = v.key)) then 8
    when exists (select 1 from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = e.organization_id and l.key = 'staff_policy' and v.active and v.id <> all (i.policies)) then 9 end;
  if v_step is not null then raise exception 'Step % is not finished', v_step using hint = 'inductionStep', detail = 'step_' || v_step; end if;
  update public.employees set status_id = (select v.id from public.lookup_values v join public.lookup_lists l on l.id = v.list_id
      where l.organization_id = e.organization_id and l.key = 'employee_status' and v.active and v.behaviour = 'active' order by v.sort, v.label limit 1)
   where id = e.id returning code into v_code;
  update public.inductions set done = array[1, 2, 3, 4, 5, 6, 7, 8, 9], finished_at = now(), finished_by = auth.uid() where employee_id = e.id;
  return v_code;
end $$;

-- ---------- the app login ----------
-- An invitation can say which employee it is for. When the person joins, the login and the employee are linked.
alter table public.invitations add column employee_id uuid, add foreign key (organization_id, employee_id) references public.employees (organization_id, id) on delete set null (employee_id);
grant insert (employee_id), select (employee_id) on public.invitations to authenticated;
create function app.check_invitation_employee() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not app.hr_sees(new.employee_id, 'hr.employee.edit') then raise exception 'You cannot invite this employee' using errcode = '42501'; end if;
  if exists (select 1 from public.employees e where e.id = new.employee_id and e.member_id is not null) then raise exception 'This employee has a login' using hint = 'hasLogin'; end if;
  return new;
end $$;
create trigger d_employee before insert on public.invitations for each row when (new.employee_id is not null) execute function app.check_invitation_employee();
create function app.link_employee_login() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.employees e set member_id = m.id from public.organization_members m
   where e.id = new.employee_id and e.member_id is null and m.organization_id = new.organization_id and m.user_id = auth.uid()
     and not exists (select 1 from public.employees x where x.member_id = m.id);
  return null;
end $$;
create trigger e_link after update of accepted_at on public.invitations for each row
  when (new.employee_id is not null and old.accepted_at is null and new.accepted_at is not null) execute function app.link_employee_login();

revoke all on function app.check_invitation_employee(), app.link_employee_login() from public;
revoke all on function public.start_induction(uuid, uuid, text, uuid, date), public.finish_induction(uuid) from public, anon;
grant execute on function public.start_induction(uuid, uuid, text, uuid, date), public.finish_induction(uuid) to authenticated;
