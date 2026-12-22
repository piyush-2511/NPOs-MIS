-- ImpactOS 0024: placement. Companies that hire, the jobs they offer, and which beneficiaries were put forward and placed.

insert into public.permissions values
  ('program.placement.view', 'program', 'See recruiters, jobs and placements', 60),
  ('program.placement.edit', 'program', 'Manage recruiters, jobs and placements', 61);

create table public.recruiters (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  code text not null check (char_length(btrim(code)) between 1 and 20),
  contact_name text not null check (char_length(btrim(contact_name)) between 2 and 120),
  designation text check (char_length(designation) <= 120),
  phone text check (phone ~ '^\+?[0-9][0-9 ()-]{5,19}$'),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254),
  address_1 text check (char_length(address_1) <= 160),
  address_2 text check (char_length(address_2) <= 160),
  city text check (char_length(city) <= 80),
  district text check (char_length(district) <= 80),
  state text check (char_length(state) <= 80),
  pin_code text check (pin_code ~ '^[0-9A-Za-z -]{4,10}$'),
  sector_id uuid not null,
  stage_id uuid not null,
  website text check (char_length(website) <= 200),
  last_contact_on date,
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, sector_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, stage_id) references public.lookup_values (organization_id, id)
);
create unique index recruiters_code on public.recruiters (organization_id, lower(btrim(code)));

create table public.job_opportunities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  code text not null check (char_length(btrim(code)) between 1 and 20),
  recruiter_id uuid not null,
  status_id uuid not null,
  coordinator_id uuid not null,
  spoc_name text not null check (char_length(btrim(spoc_name)) between 2 and 120),
  spoc_email text not null check (spoc_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(spoc_email) <= 254),
  spoc_phone text not null check (spoc_phone ~ '^\+?[0-9][0-9 ()-]{5,19}$'),
  sector_id uuid not null,
  role text not null check (char_length(btrim(role)) between 2 and 120),
  description text check (char_length(description) <= 4000),
  positions int not null check (positions between 1 and 100000),
  location text not null check (char_length(btrim(location)) between 2 and 160),
  valid_till date not null,
  interview_location text check (char_length(interview_location) <= 200),
  starts_on date not null,
  pay text check (char_length(pay) <= 120),
  remarks text check (char_length(remarks) <= 2000),
  min_education_id uuid,
  min_age smallint check (min_age between 14 and 100),
  gender_id uuid,
  disability text check (char_length(disability) <= 120),
  needs_motorcycle boolean not null default false,
  min_experience numeric(4, 1) check (min_experience between 0 and 60),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, recruiter_id) references public.recruiters (organization_id, id),
  foreign key (organization_id, status_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, coordinator_id) references public.organization_members (organization_id, id),
  foreign key (organization_id, sector_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, min_education_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, gender_id) references public.lookup_values (organization_id, id)
);
create unique index job_opportunities_code on public.job_opportunities (organization_id, lower(btrim(code)));
create index job_opportunities_recruiter on public.job_opportunities (recruiter_id);

create table public.job_opportunity_skills (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  opportunity_id uuid not null,
  skill_type_id uuid not null,
  skill_id uuid not null,
  level_id uuid not null,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (opportunity_id, skill_id),
  foreign key (organization_id, opportunity_id) references public.job_opportunities (organization_id, id) on delete cascade,
  foreign key (organization_id, skill_type_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, skill_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, level_id) references public.lookup_values (organization_id, id)
);

create table public.placements (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  opportunity_id uuid not null,
  beneficiary_id uuid not null,
  selection_id uuid not null,
  offer_id uuid,
  placed_on date,
  salary numeric(14, 2) check (salary >= 0),
  note text check (char_length(note) <= 1000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (opportunity_id, beneficiary_id),
  foreign key (organization_id, opportunity_id) references public.job_opportunities (organization_id, id),
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade,
  foreign key (organization_id, selection_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, offer_id) references public.lookup_values (organization_id, id)
);
create index placements_ben on public.placements (beneficiary_id);

call app.standard_table('public.recruiters');
call app.standard_table('public.job_opportunities');
call app.standard_table('public.job_opportunity_skills');
call app.standard_table('public.placements');
create trigger b_lock before update on public.placements for each row execute function app.lock_columns('opportunity_id', 'beneficiary_id');

-- Every choice must come from its own list. A value saved earlier stays valid after the admin hides it.
create function app.check_placement_part() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  j jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end;
  c record;
begin
  for c in select * from (values
      ('sector_id', 'job_sector'), ('stage_id', 'partnership_stage'), ('status_id', 'opportunity_status'),
      ('min_education_id', 'degree_exam'), ('gender_id', 'gender'), ('skill_type_id', 'skill_type'), ('skill_id', 'skill_name'),
      ('level_id', 'skill_level'), ('selection_id', 'selection_status'), ('offer_id', 'offer_status')) x (col, list)
  loop
    if j ->> c.col is not null and not app.in_list(new.organization_id, (j ->> c.col)::uuid, c.list, j -> c.col is distinct from o -> c.col) then
      raise exception 'Choose from the list' using errcode = 'P0001', hint = 'listChoice', detail = c.col;
    end if;
  end loop;
  if j ->> 'coordinator_id' is not null and j -> 'coordinator_id' is distinct from o -> 'coordinator_id'
     and not exists (select 1 from public.organization_members m where m.id = (j ->> 'coordinator_id')::uuid and m.status = 'active') then
    raise exception 'Choose an active user' using errcode = 'P0001', hint = 'memberInactive', detail = 'coordinator_id';
  end if;
  if j ->> 'recruiter_id' is not null and j -> 'recruiter_id' is distinct from o -> 'recruiter_id'
     and not exists (select 1 from public.recruiters r where r.id = (j ->> 'recruiter_id')::uuid and r.active) then
    raise exception 'Choose an active recruiter' using errcode = 'P0001', hint = 'recruiterInactive', detail = 'recruiter_id';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.recruiters for each row execute function app.check_placement_part();
create trigger c_check before insert or update on public.job_opportunities for each row execute function app.check_placement_part();
create trigger c_check before insert or update on public.job_opportunity_skills for each row execute function app.check_placement_part();
create trigger c_check before insert or update on public.placements for each row execute function app.check_placement_part();

-- ---------- rules ----------
do $$
declare t text;
begin
  foreach t in array array['recruiters', 'job_opportunities'] loop
    execute format('create policy read on public.%I for select to authenticated using (organization_id in (select app.orgs_can(''program.placement.view'')))', t);
    execute format('create policy add on public.%I for insert to authenticated with check (organization_id in (select app.orgs_can(''program.placement.edit'')))', t);
    execute format('create policy edit on public.%I for update to authenticated using (organization_id in (select app.orgs_can(''program.placement.edit''))) with check (organization_id in (select app.orgs_can(''program.placement.edit'')))', t);
  end loop;
end $$;
grant select,
  insert (organization_id, name, code, contact_name, designation, phone, email, address_1, address_2, city, district, state, pin_code, sector_id, stage_id, website, last_contact_on),
  update (name, code, contact_name, designation, phone, email, address_1, address_2, city, district, state, pin_code, sector_id, stage_id, website, last_contact_on, active)
  on public.recruiters to authenticated;
grant select,
  insert (organization_id, name, code, recruiter_id, status_id, coordinator_id, spoc_name, spoc_email, spoc_phone, sector_id, role, description, positions, location,
          valid_till, interview_location, starts_on, pay, remarks, min_education_id, min_age, gender_id, disability, needs_motorcycle, min_experience),
  update (name, code, recruiter_id, status_id, coordinator_id, spoc_name, spoc_email, spoc_phone, sector_id, role, description, positions, location,
          valid_till, interview_location, starts_on, pay, remarks, min_education_id, min_age, gender_id, disability, needs_motorcycle, min_experience)
  on public.job_opportunities to authenticated;

create policy read on public.job_opportunity_skills for select to authenticated
  using (exists (select 1 from public.job_opportunities x where x.id = opportunity_id));
create policy add on public.job_opportunity_skills for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.placement.edit')) and exists (select 1 from public.job_opportunities x where x.id = opportunity_id));
create policy remove on public.job_opportunity_skills for delete to authenticated
  using (organization_id in (select app.orgs_can('program.placement.edit')));
grant select, insert (organization_id, opportunity_id, skill_type_id, skill_id, level_id), delete on public.job_opportunity_skills to authenticated;

-- A placement is seen by those who may see both the job and the beneficiary.
create policy read on public.placements for select to authenticated
  using (exists (select 1 from public.job_opportunities x where x.id = opportunity_id) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy add on public.placements for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.placement.edit'))
              and exists (select 1 from public.job_opportunities x where x.id = opportunity_id)
              and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id and b.trashed_at is null));
create policy edit on public.placements for update to authenticated
  using (organization_id in (select app.orgs_can('program.placement.edit')) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id))
  with check (organization_id in (select app.orgs_can('program.placement.edit')));
grant select, insert (organization_id, opportunity_id, beneficiary_id, selection_id, offer_id, placed_on, salary, note),
  update (selection_id, offer_id, placed_on, salary, note) on public.placements to authenticated;

revoke all on function app.check_placement_part() from public;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'placement', 90, $json${
  "lists": [
    {"key":"partnership_stage","name":"Partnership Stage","name_hi":"साझेदारी का चरण","values":[
      {"key":"yet_to_start","label":"Yet To Initiate Discussion"},{"key":"initiated","label":"Initiated Discussion"},
      {"key":"agreed","label":"Agreed"},{"key":"rejected","label":"Rejected"},{"key":"inactive","label":"Inactive"}]},
    {"key":"opportunity_status","name":"Opportunity Status","name_hi":"नौकरी की स्थिति","behaviours":["open","closed"],"values":[
      {"key":"open","label":"Open","label_hi":"खुला","behaviour":"open"},{"key":"in_progress","label":"In Progress","label_hi":"चालू","behaviour":"open"},
      {"key":"completed","label":"Completed","label_hi":"पूरा","behaviour":"closed"},{"key":"cancelled","label":"Cancelled","label_hi":"रद्द","behaviour":"closed"}]},
    {"key":"selection_status","name":"Candidate Selection Status","name_hi":"चयन की स्थिति","values":[
      {"key":"put_forward","label":"Put forward"},{"key":"interviewed","label":"Interviewed"},{"key":"selected","label":"Selected"},{"key":"not_selected","label":"Not selected"}]},
    {"key":"offer_status","name":"Candidate Offer Acceptance Status","name_hi":"नौकरी स्वीकार की स्थिति","values":[
      {"key":"accepted","label":"Accepted"},{"key":"declined","label":"Declined"},{"key":"joined","label":"Joined"},{"key":"left","label":"Left the job"}]}
  ],
  "roles": [
    {"key":"program_manager","name":"Program Manager","permissions":["program.placement.view","program.placement.edit"]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'placement';
