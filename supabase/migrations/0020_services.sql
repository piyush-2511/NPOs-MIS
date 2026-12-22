-- ImpactOS 0020: services. The NGO's list of services, who gives them, and the services planned, given and held as
-- sessions. One set of tables serves both a beneficiary and a batch: each row is for exactly one of the two.

insert into public.permissions values
  ('program.service.view', 'program', 'See scheduled and availed services and sessions', 30),
  ('program.service.add', 'program', 'Schedule and record services and sessions', 31),
  ('program.catalogue.manage', 'program', 'Manage the list of services and the service providers', 32);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  code text not null check (char_length(btrim(code)) between 1 and 20),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  type_id uuid not null,
  department_id uuid not null,
  group_type text not null default 'individual' check (group_type in ('individual', 'group', 'both')),
  external boolean not null default false,
  charges numeric(14, 2) not null default 0 check (charges >= 0),
  cost numeric(14, 2) not null default 0 check (cost >= 0),
  effort text check (char_length(effort) <= 120),
  description text check (char_length(description) <= 2000),
  outcome text check (char_length(outcome) <= 500),
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, type_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id)
);
create unique index services_code on public.services (organization_id, lower(btrim(code)));
create unique index services_name on public.services (organization_id, lower(btrim(name)));

create table public.service_providers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  code text not null check (char_length(btrim(code)) between 1 and 20),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  type_id uuid,
  -- Set when the provider is one of the NGO's own users, so "My Sessions" can find them.
  member_id uuid,
  availability text check (availability in ('full_time', 'part_time', 'on_call')),
  -- 1 is Monday, 7 is Sunday.
  weekdays smallint[] not null default '{}' check (weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  email text check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  mobile text check (mobile ~ '^\+?[0-9][0-9 ()-]{5,19}$'),
  phone text check (phone ~ '^\+?[0-9][0-9 ()-]{5,19}$'),
  address text check (char_length(address) <= 500),
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, type_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, member_id) references public.organization_members (organization_id, id)
);
create unique index service_providers_code on public.service_providers (organization_id, lower(btrim(code)));
create unique index service_providers_member on public.service_providers (member_id);

-- Planned services. A recurring service is saved as one row for each date.
create table public.service_schedules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  beneficiary_id uuid,
  batch_id uuid,
  service_id uuid not null,
  provider_id uuid,
  branch_id uuid not null,
  department_id uuid,
  program_id uuid,
  scheduled_on date not null,
  ends_on date check (ends_on >= scheduled_on),
  external boolean not null default false,
  charges numeric(14, 2) not null default 0 check (charges >= 0),
  cost numeric(14, 2) not null default 0 check (cost >= 0),
  contribution numeric(14, 2) not null default 0 check (contribution >= 0),
  effort text check (char_length(effort) <= 120),
  recommendation text check (char_length(recommendation) <= 1000),
  remarks text check (char_length(remarks) <= 1000),
  status text not null default 'scheduled' check (status in ('scheduled', 'availed', 'cancelled')),
  cancel_reason text check (char_length(cancel_reason) <= 500),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (num_nonnulls(beneficiary_id, batch_id) = 1),
  unique (organization_id, id),
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade,
  foreign key (organization_id, batch_id) references public.batches (organization_id, id) on delete cascade,
  foreign key (organization_id, service_id) references public.services (organization_id, id),
  foreign key (organization_id, provider_id) references public.service_providers (organization_id, id),
  foreign key (organization_id, branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id),
  foreign key (organization_id, program_id) references public.programs (organization_id, id)
);
create index service_schedules_date on public.service_schedules (organization_id, scheduled_on);
create index service_schedules_ben on public.service_schedules (beneficiary_id);
create index service_schedules_batch on public.service_schedules (batch_id);
create index service_schedules_program on public.service_schedules (program_id);

-- Services given ("availed"). The balance is the charges less what the beneficiary paid, and is worked out when read.
create table public.service_deliveries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  schedule_id uuid unique,
  beneficiary_id uuid,
  batch_id uuid,
  service_id uuid not null,
  provider_id uuid not null,
  branch_id uuid not null,
  department_id uuid,
  program_id uuid,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  external boolean not null default false,
  charges numeric(14, 2) not null default 0 check (charges >= 0),
  cost numeric(14, 2) not null default 0 check (cost >= 0),
  contribution numeric(14, 2) not null default 0 check (contribution >= 0),
  effort text check (char_length(effort) <= 120),
  recommendation text check (char_length(recommendation) <= 1000),
  receipt_no text check (char_length(receipt_no) <= 40),
  outcome text check (char_length(outcome) <= 500),
  outcome_note text check (char_length(outcome_note) <= 2000),
  remarks text check (char_length(remarks) <= 1000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (num_nonnulls(beneficiary_id, batch_id) = 1),
  unique (organization_id, id),
  foreign key (organization_id, schedule_id) references public.service_schedules (organization_id, id),
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade,
  foreign key (organization_id, batch_id) references public.batches (organization_id, id) on delete cascade,
  foreign key (organization_id, service_id) references public.services (organization_id, id),
  foreign key (organization_id, provider_id) references public.service_providers (organization_id, id),
  foreign key (organization_id, branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id),
  foreign key (organization_id, program_id) references public.programs (organization_id, id)
);
create index service_deliveries_date on public.service_deliveries (organization_id, starts_on);
create index service_deliveries_ben on public.service_deliveries (beneficiary_id);
create index service_deliveries_batch on public.service_deliveries (batch_id);
create index service_deliveries_program on public.service_deliveries (program_id);
create index service_deliveries_service on public.service_deliveries (service_id);

create table public.service_sessions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  beneficiary_id uuid,
  batch_id uuid,
  service_id uuid not null,
  session_on date not null,
  starts_at time not null,
  ends_at time not null check (ends_at > starts_at),
  type_id uuid not null,
  provider_id uuid not null,
  status_id uuid not null,
  remarks text check (char_length(remarks) <= 1000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (num_nonnulls(beneficiary_id, batch_id) = 1),
  unique (organization_id, id),
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade,
  foreign key (organization_id, batch_id) references public.batches (organization_id, id) on delete cascade,
  foreign key (organization_id, service_id) references public.services (organization_id, id),
  foreign key (organization_id, type_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, provider_id) references public.service_providers (organization_id, id),
  foreign key (organization_id, status_id) references public.lookup_values (organization_id, id)
);
create index service_sessions_date on public.service_sessions (organization_id, session_on desc);
create index service_sessions_ben on public.service_sessions (beneficiary_id);
create index service_sessions_batch on public.service_sessions (batch_id);
create index service_sessions_provider on public.service_sessions (provider_id);

call app.standard_table('public.services');
call app.standard_table('public.service_providers');
call app.standard_table('public.service_schedules');
call app.standard_table('public.service_deliveries');
call app.standard_table('public.service_sessions');
create trigger b_lock before update on public.service_schedules for each row execute function app.lock_columns('beneficiary_id', 'batch_id');
create trigger b_lock before update on public.service_deliveries for each row execute function app.lock_columns('beneficiary_id', 'batch_id', 'schedule_id');
create trigger b_lock before update on public.service_sessions for each row execute function app.lock_columns('beneficiary_id', 'batch_id');

create function app.check_services() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not app.in_list(new.organization_id, new.type_id, 'service_type', tg_op = 'INSERT' or new.type_id is distinct from old.type_id) then
    raise exception 'Choose a service type from the list' using errcode = 'P0001', hint = 'listChoice';
  end if;
  if (tg_op = 'INSERT' or new.department_id is distinct from old.department_id)
     and not exists (select 1 from public.departments d where d.id = new.department_id and d.active) then
    raise exception 'Choose an active department' using errcode = 'P0001', hint = 'departmentInactive';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.services for each row execute function app.check_services();

create function app.check_provider() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.type_id is not null and not app.in_list(new.organization_id, new.type_id, 'provider_type', tg_op = 'INSERT' or new.type_id is distinct from old.type_id) then
    raise exception 'Choose a provider type from the list' using errcode = 'P0001', hint = 'listChoice';
  end if;
  if new.member_id is not null and (tg_op = 'INSERT' or new.member_id is distinct from old.member_id)
     and not exists (select 1 from public.organization_members m where m.id = new.member_id and m.status = 'active') then
    raise exception 'Choose an active user' using errcode = 'P0001', hint = 'memberInactive';
  end if;
  new.weekdays := (select coalesce(array_agg(distinct d order by d), '{}') from unnest(new.weekdays) d);
  return new;
end $$;
create trigger c_check before insert or update on public.service_providers for each row execute function app.check_provider();

-- The same checks for planned services, given services and sessions. New choices must be active; a closed batch or a
-- beneficiary in the trash gets no new service.
create function app.check_service_record() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  j jsonb := to_jsonb(new);
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end;
  v_closed date;
begin
  if tg_op = 'INSERT' then
    if new.beneficiary_id is not null and exists (select 1 from public.beneficiaries b where b.id = new.beneficiary_id and b.trashed_at is not null) then
      raise exception 'This beneficiary is in the trash' using errcode = 'P0001', hint = 'beneficiaryTrashed';
    end if;
    select closed_on into v_closed from public.batches where id = new.batch_id;
    if v_closed is not null then
      raise exception 'This batch is closed' using errcode = 'P0001', hint = 'batchClosed';
    end if;
  end if;
  if j -> 'service_id' is distinct from o -> 'service_id'
     and not exists (select 1 from public.services s where s.id = new.service_id and s.active) then
    raise exception 'Choose an active service' using errcode = 'P0001', hint = 'serviceInactive';
  end if;
  if j ->> 'provider_id' is not null and j -> 'provider_id' is distinct from o -> 'provider_id'
     and not exists (select 1 from public.service_providers p where p.id = (j ->> 'provider_id')::uuid and p.active) then
    raise exception 'Choose an active service provider' using errcode = 'P0001', hint = 'providerInactive';
  end if;
  if j ? 'branch_id' and j -> 'branch_id' is distinct from o -> 'branch_id'
     and not exists (select 1 from public.branches b where b.id = (j ->> 'branch_id')::uuid and b.active) then
    raise exception 'Choose an active branch' using errcode = 'P0001', hint = 'branchInactive';
  end if;
  if j ->> 'department_id' is not null and j -> 'department_id' is distinct from o -> 'department_id'
     and not exists (select 1 from public.departments d where d.id = (j ->> 'department_id')::uuid and d.active) then
    raise exception 'Choose an active department' using errcode = 'P0001', hint = 'departmentInactive';
  end if;
  if tg_table_name = 'service_sessions' then
    if not app.in_list(new.organization_id, (j ->> 'type_id')::uuid, 'session_type', j -> 'type_id' is distinct from o -> 'type_id')
       or not app.in_list(new.organization_id, (j ->> 'status_id')::uuid, 'session_status', j -> 'status_id' is distinct from o -> 'status_id') then
      raise exception 'Choose a session type and status from the lists' using errcode = 'P0001', hint = 'listChoice';
    end if;
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.service_schedules for each row execute function app.check_service_record();
create trigger c_check before insert or update on public.service_deliveries for each row execute function app.check_service_record();
create trigger c_check before insert or update on public.service_sessions for each row execute function app.check_service_record();

-- A schedule that is availed or cancelled is done. Recording the service marks its schedule as availed.
create function app.guard_schedule() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status <> 'scheduled' then
    raise exception 'This service is no longer scheduled' using errcode = 'P0001', hint = 'scheduleDone';
  end if;
  if new.status = 'availed' and current_setting('app.availing', true) is distinct from 'on' then
    raise exception 'Record the service to mark it as availed' using errcode = 'P0001', hint = 'scheduleDone';
  end if;
  if new.status = 'cancelled' and coalesce(btrim(new.cancel_reason), '') = '' then
    raise exception 'Give a reason' using errcode = 'P0001', hint = 'reasonNeeded';
  end if;
  return new;
end $$;
create trigger c_guard before update on public.service_schedules for each row execute function app.guard_schedule();

create function app.avail_schedule() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.service_schedules;
begin
  if new.schedule_id is null then return new; end if;
  select * into s from public.service_schedules where id = new.schedule_id and organization_id = new.organization_id for update;
  if not found or s.status <> 'scheduled' then
    raise exception 'This service is no longer scheduled' using errcode = 'P0001', hint = 'scheduleDone';
  end if;
  new.beneficiary_id := s.beneficiary_id;
  new.batch_id := s.batch_id;
  perform set_config('app.availing', 'on', true);
  update public.service_schedules set status = 'availed' where id = s.id;
  perform set_config('app.availing', 'off', true);
  return new;
end $$;
create trigger b_avail before insert on public.service_deliveries for each row execute function app.avail_schedule();

-- ---------- rules ----------
create policy read on public.services for select to authenticated using (organization_id in (select app.my_orgs()));
create policy add on public.services for insert to authenticated with check (organization_id in (select app.orgs_can('program.catalogue.manage')));
create policy edit on public.services for update to authenticated
  using (organization_id in (select app.orgs_can('program.catalogue.manage'))) with check (organization_id in (select app.orgs_can('program.catalogue.manage')));
grant select, insert (organization_id, code, name, type_id, department_id, group_type, external, charges, cost, effort, description, outcome),
  update (code, name, type_id, department_id, group_type, external, charges, cost, effort, description, outcome, active) on public.services to authenticated;

create policy read on public.service_providers for select to authenticated using (organization_id in (select app.my_orgs()));
create policy add on public.service_providers for insert to authenticated with check (organization_id in (select app.orgs_can('program.catalogue.manage')));
create policy edit on public.service_providers for update to authenticated
  using (organization_id in (select app.orgs_can('program.catalogue.manage'))) with check (organization_id in (select app.orgs_can('program.catalogue.manage')));
grant select, insert (organization_id, code, name, type_id, member_id, availability, weekdays, email, mobile, phone, address),
  update (code, name, type_id, member_id, availability, weekdays, email, mobile, phone, address, active) on public.service_providers to authenticated;

-- A service record is seen with the beneficiary or the batch it is for.
do $$
declare t text;
begin
  foreach t in array array['service_schedules', 'service_deliveries', 'service_sessions'] loop
    execute format($f$create policy read on public.%I for select to authenticated using (
      organization_id in (select app.orgs_can('program.service.view'))
      and (exists (select 1 from public.beneficiaries b where b.id = beneficiary_id) or exists (select 1 from public.batches x where x.id = batch_id)))$f$, t);
    execute format($f$create policy add on public.%I for insert to authenticated with check (
      organization_id in (select app.orgs_can('program.service.add'))
      and (exists (select 1 from public.beneficiaries b where b.id = beneficiary_id) or exists (select 1 from public.batches x where x.id = batch_id)))$f$, t);
    execute format($f$create policy edit on public.%I for update to authenticated
      using (organization_id in (select app.orgs_can('program.service.add'))
             and (exists (select 1 from public.beneficiaries b where b.id = beneficiary_id) or exists (select 1 from public.batches x where x.id = batch_id)))
      with check (organization_id in (select app.orgs_can('program.service.add')))$f$, t);
  end loop;
end $$;
grant select,
  insert (organization_id, beneficiary_id, batch_id, service_id, provider_id, branch_id, department_id, program_id, scheduled_on, ends_on, external, charges, cost, contribution, effort, recommendation, remarks),
  update (provider_id, branch_id, department_id, program_id, scheduled_on, ends_on, external, charges, cost, contribution, effort, recommendation, remarks, status, cancel_reason)
  on public.service_schedules to authenticated;
grant select,
  insert (organization_id, schedule_id, beneficiary_id, batch_id, service_id, provider_id, branch_id, department_id, program_id, starts_on, ends_on, external, charges, cost, contribution, effort, recommendation, receipt_no, outcome, outcome_note, remarks),
  update (service_id, provider_id, branch_id, department_id, program_id, starts_on, ends_on, external, charges, cost, contribution, effort, recommendation, receipt_no, outcome, outcome_note, remarks)
  on public.service_deliveries to authenticated;
grant select,
  insert (organization_id, beneficiary_id, batch_id, service_id, session_on, starts_at, ends_at, type_id, provider_id, status_id, remarks),
  update (service_id, session_on, starts_at, ends_at, type_id, provider_id, status_id, remarks)
  on public.service_sessions to authenticated;

revoke all on function app.check_services(), app.check_provider(), app.check_service_record(), app.guard_schedule(), app.avail_schedule() from public;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'services', 50, $json${
  "lists": [
    {"key":"service_type","name":"Service Type","name_hi":"सेवा का प्रकार","values":[
      {"key":"appliance","label":"Appliance"},{"key":"assessment","label":"Assessment"},{"key":"assistance","label":"Assistance"},
      {"key":"certificate","label":"Certificate"},{"key":"counselling","label":"Counselling"},{"key":"fee","label":"Fee"},
      {"key":"guidance","label":"Guidance"},{"key":"meals","label":"Meals"},{"key":"medical","label":"Medical"},
      {"key":"placement","label":"Placement"},{"key":"school","label":"School"},{"key":"skilling","label":"Skilling"},
      {"key":"construction","label":"Construction"},{"key":"repair","label":"Repair"}]},
    {"key":"session_type","name":"Session Type","name_hi":"सत्र का प्रकार","values":[
      {"key":"individual","label":"Individual","label_hi":"व्यक्तिगत"},{"key":"group","label":"Group","label_hi":"समूह"},
      {"key":"home_visit","label":"Home visit","label_hi":"घर पर"},{"key":"online","label":"Online","label_hi":"ऑनलाइन"}]},
    {"key":"session_status","name":"Session Status","name_hi":"सत्र की स्थिति","behaviours":["planned","held","missed"],"values":[
      {"key":"scheduled","label":"Scheduled","label_hi":"तय","behaviour":"planned"},
      {"key":"completed","label":"Completed","label_hi":"पूरा","behaviour":"held"},
      {"key":"cancelled","label":"Cancelled","label_hi":"रद्द","behaviour":"missed"},
      {"key":"no_show","label":"No show","label_hi":"नहीं आए","behaviour":"missed"}]},
    {"key":"provider_type","name":"Service Provider Type","name_hi":"सेवा देने वाले का प्रकार","values":[
      {"key":"staff","label":"Internal staff"},{"key":"agency","label":"External agency"},{"key":"contractor","label":"Contractor"},{"key":"volunteer","label":"Volunteer"}]}
  ],
  "roles": [
    {"key":"program_manager","name":"Program Manager","permissions":["program.service.view","program.service.add","program.catalogue.manage"]},
    {"key":"field_worker","name":"Field Worker","permissions":["program.service.view","program.service.add"]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'services';
