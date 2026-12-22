-- ImpactOS 0037: attendance, one mark for each person each day. Leave is not marked here: an approved leave request counts
-- by itself, so the two can never say different things.

create table public.attendance (
  employee_id uuid not null,
  day date not null,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  mark text not null check (mark in ('present', 'late', 'half_day', 'absent')),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  primary key (employee_id, day),
  foreign key (organization_id, employee_id) references public.employees (organization_id, id) on delete cascade
);
create index attendance_day on public.attendance (organization_id, day);
call app.standard_table('public.attendance');
create policy read on public.attendance for select to authenticated using (employee_id in (select app.my_employee_ids()) or app.hr_sees(employee_id, 'hr.attendance'));
grant select on public.attendance to authenticated;

-- Saves a day at once. p_marks is {"employee id": "present"}; an empty mark takes the mark away.
create function public.save_attendance(p_org uuid, p_day date, p_marks jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  if p_org not in (select app.orgs_can('hr.attendance')) then raise exception 'You cannot mark attendance' using errcode = '42501'; end if;
  if p_day is null or p_day > app.today() then raise exception 'The date is in the future' using hint = 'dateFuture'; end if;
  if app.month_locked(p_org, p_day, p_day) then raise exception 'The payroll of this month is closed' using hint = 'monthLocked'; end if;
  if jsonb_typeof(p_marks) is distinct from 'object' then raise exception 'Not valid' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_object_keys(p_marks) k where not exists (select 1 from public.employees e where e.id::text = k and e.organization_id = p_org and e.code is not null
               and e.branch_id in (select app.my_branches()) and e.joined_on <= p_day and coalesce(e.left_on, 'infinity') >= p_day)) then
    raise exception 'A person was not employed on this day' using hint = 'notEmployed';
  end if;
  delete from public.attendance a using jsonb_each_text(p_marks) m where a.employee_id = m.key::uuid and a.day = p_day and coalesce(m.value, '') = '';
  insert into public.attendance (organization_id, employee_id, day, mark) select p_org, m.key::uuid, p_day, m.value from jsonb_each_text(p_marks) m where coalesce(m.value, '') <> ''
    on conflict (employee_id, day) do update set mark = excluded.mark where attendance.mark <> excluded.mark;
  select count(*) into v_count from jsonb_each_text(p_marks) m where coalesce(m.value, '') <> '';
  return v_count;
end $$;
revoke all on function public.save_attendance(uuid, date, jsonb) from public, anon;
grant execute on function public.save_attendance(uuid, date, jsonb) to authenticated;
