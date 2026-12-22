-- ImpactOS 0022: camps, and external programs (events held for many people, such as meetings and awareness drives,
-- where only the number of participants is kept).

insert into public.permissions values
  ('program.camp.view', 'program', 'See camps', 50),
  ('program.camp.edit', 'program', 'Add and change camps', 51),
  ('program.external.view', 'program', 'See external programs', 52),
  ('program.external.edit', 'program', 'Add and change external programs', 53);

create table public.camps (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  type_id uuid,
  branch_id uuid not null,
  department_id uuid,
  provider_id uuid,
  program_id uuid,
  place_id uuid,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  -- A name for now. It is linked to the donor list when Fundraising arrives.
  funder text check (char_length(funder) <= 160),
  file_id uuid,
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, type_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id),
  foreign key (organization_id, provider_id) references public.service_providers (organization_id, id),
  foreign key (organization_id, program_id) references public.programs (organization_id, id),
  foreign key (organization_id, place_id) references public.places (organization_id, id),
  foreign key (organization_id, file_id) references public.files (organization_id, id)
);
create index camps_branch on public.camps (organization_id, branch_id, starts_on desc);
create index camps_program on public.camps (program_id);

create table public.camp_members (
  organization_id uuid not null,
  camp_id uuid not null,
  beneficiary_id uuid not null,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  primary key (camp_id, beneficiary_id),
  foreign key (organization_id, camp_id) references public.camps (organization_id, id) on delete cascade,
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade
);
create index camp_members_ben on public.camp_members (beneficiary_id);

create table public.external_programs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  branch_id uuid not null,
  location text check (char_length(location) <= 200),
  department_id uuid,
  category_id uuid,
  program_id uuid,
  participants int check (participants between 0 and 10000000),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  trainer text check (char_length(trainer) <= 160),
  contribution_cash numeric(14, 2) not null default 0 check (contribution_cash >= 0),
  contribution_kind text check (char_length(contribution_kind) <= 500),
  outcome text check (char_length(outcome) <= 2000),
  follow_up text check (char_length(follow_up) <= 2000),
  file_id uuid,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id),
  foreign key (organization_id, category_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, program_id) references public.programs (organization_id, id),
  foreign key (organization_id, file_id) references public.files (organization_id, id)
);
create index external_programs_branch on public.external_programs (organization_id, branch_id, starts_on desc);
create index external_programs_program on public.external_programs (program_id);

call app.standard_table('public.camps');
call app.standard_table('public.camp_members');
call app.standard_table('public.external_programs');

-- New choices must be active. A branch must be one the person works in.
create function app.check_event() returns trigger
language plpgsql security definer set search_path = '' as $$
declare j jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end;
begin
  if j -> 'branch_id' is distinct from o -> 'branch_id' then
    if not exists (select 1 from public.branches b where b.id = new.branch_id and b.active) then
      raise exception 'Choose an active branch' using errcode = 'P0001', hint = 'branchInactive';
    end if;
    if auth.uid() is not null and new.branch_id not in (select app.my_branches()) then
      raise exception 'You cannot use that branch' using errcode = '42501';
    end if;
  end if;
  if j ->> 'department_id' is not null and j -> 'department_id' is distinct from o -> 'department_id'
     and not exists (select 1 from public.departments d where d.id = (j ->> 'department_id')::uuid and d.active) then
    raise exception 'Choose an active department' using errcode = 'P0001', hint = 'departmentInactive';
  end if;
  if j ->> 'type_id' is not null and not app.in_list(new.organization_id, (j ->> 'type_id')::uuid, 'camp_type', j -> 'type_id' is distinct from o -> 'type_id') then
    raise exception 'Choose a camp type from the list' using errcode = 'P0001', hint = 'listChoice';
  end if;
  if j ->> 'category_id' is not null and not app.in_list(new.organization_id, (j ->> 'category_id')::uuid, 'program_category', j -> 'category_id' is distinct from o -> 'category_id') then
    raise exception 'Choose a category from the list' using errcode = 'P0001', hint = 'listChoice';
  end if;
  if j ->> 'provider_id' is not null and j -> 'provider_id' is distinct from o -> 'provider_id'
     and not exists (select 1 from public.service_providers p where p.id = (j ->> 'provider_id')::uuid and p.active) then
    raise exception 'Choose an active service provider' using errcode = 'P0001', hint = 'providerInactive';
  end if;
  if j ->> 'file_id' is not null and j -> 'file_id' is distinct from o -> 'file_id'
     and not exists (select 1 from public.files f where f.id = (j ->> 'file_id')::uuid and f.status = 'ready' and f.uploaded_by = auth.uid()) then
    raise exception 'The file was not found' using errcode = 'P0001', hint = 'fileMissing';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.camps for each row execute function app.check_event();
create trigger c_check before insert or update on public.external_programs for each row execute function app.check_event();

-- ---------- rules ----------
create policy read on public.camps for select to authenticated
  using (organization_id in (select app.orgs_can('program.camp.view')) and branch_id in (select app.my_branches()));
create policy add on public.camps for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.camp.edit')) and branch_id in (select app.my_branches()));
create policy edit on public.camps for update to authenticated
  using (organization_id in (select app.orgs_can('program.camp.edit')) and branch_id in (select app.my_branches()))
  with check (organization_id in (select app.orgs_can('program.camp.edit')) and branch_id in (select app.my_branches()));
grant select, insert (organization_id, name, type_id, branch_id, department_id, provider_id, program_id, place_id, starts_on, ends_on, funder, file_id, note),
  update (name, type_id, branch_id, department_id, provider_id, program_id, place_id, starts_on, ends_on, funder, file_id, note) on public.camps to authenticated;

create policy read on public.camp_members for select to authenticated
  using (exists (select 1 from public.camps c where c.id = camp_id) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy add on public.camp_members for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.camp.edit'))
              and exists (select 1 from public.camps c where c.id = camp_id) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id and b.trashed_at is null));
create policy remove on public.camp_members for delete to authenticated
  using (organization_id in (select app.orgs_can('program.camp.edit')) and exists (select 1 from public.camps c where c.id = camp_id));
grant select, insert (organization_id, camp_id, beneficiary_id), delete on public.camp_members to authenticated;

create policy read on public.external_programs for select to authenticated
  using (organization_id in (select app.orgs_can('program.external.view')) and branch_id in (select app.my_branches()));
create policy add on public.external_programs for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.external.edit')) and branch_id in (select app.my_branches()));
create policy edit on public.external_programs for update to authenticated
  using (organization_id in (select app.orgs_can('program.external.edit')) and branch_id in (select app.my_branches()))
  with check (organization_id in (select app.orgs_can('program.external.edit')) and branch_id in (select app.my_branches()));
grant select,
  insert (organization_id, name, branch_id, location, department_id, category_id, program_id, participants, starts_on, ends_on, trainer, contribution_cash, contribution_kind, outcome, follow_up, file_id),
  update (name, branch_id, location, department_id, category_id, program_id, participants, starts_on, ends_on, trainer, contribution_cash, contribution_kind, outcome, follow_up, file_id)
  on public.external_programs to authenticated;

-- The camp and external program papers are opened by those who may see the camp or the program.
create or replace function public.can_open_file(p_file uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.files f where f.id = p_file)
      or exists (select 1 from public.finance_entries e where e.file_id = p_file)
      or exists (select 1 from public.expense_claim_bills b where b.file_id = p_file)
      or exists (select 1 from public.beneficiaries b where b.photo_file_id = p_file)
      or exists (select 1 from public.beneficiary_entries e where e.data @? format('$.* ? (@ == "%s")', p_file)::jsonpath)
      or exists (select 1 from public.beneficiary_consents c where c.file_id = p_file)
      or exists (select 1 from public.camps c where c.file_id = p_file)
      or exists (select 1 from public.external_programs x where x.file_id = p_file) $$;

revoke all on function app.check_event() from public;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'camps', 70, $json${
  "lists": [
    {"key":"camp_type","name":"Camp Type","name_hi":"शिविर का प्रकार","values":[
      {"key":"health","label":"Health camp","label_hi":"स्वास्थ्य शिविर"},{"key":"eye","label":"Eye camp","label_hi":"नेत्र शिविर"},
      {"key":"awareness","label":"Awareness camp","label_hi":"जागरूकता शिविर"},{"key":"distribution","label":"Distribution camp","label_hi":"वितरण शिविर"}]},
    {"key":"program_category","name":"Program Category","name_hi":"कार्यक्रम की श्रेणी","values":[
      {"key":"awareness","label":"Awareness","label_hi":"जागरूकता"},{"key":"celebrations","label":"Celebrations","label_hi":"उत्सव"},
      {"key":"events","label":"Events","label_hi":"आयोजन"},{"key":"fgd","label":"Focus Group Discussions","label_hi":"समूह चर्चा"},
      {"key":"meetings","label":"Meetings","label_hi":"बैठक"},{"key":"survey","label":"Survey","label_hi":"सर्वे"}]}
  ],
  "roles": [
    {"key":"program_manager","name":"Program Manager","permissions":["program.camp.view","program.camp.edit","program.external.view","program.external.edit"]},
    {"key":"field_worker","name":"Field Worker","permissions":["program.camp.view","program.camp.edit","program.external.view","program.external.edit"]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'camps';
