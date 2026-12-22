-- ImpactOS 0010: programs and projects. Finance needs them for budgets, so they come before the rest of the Program module.

insert into public.permissions values
  ('program.program.view', 'program', 'See programs', 10),
  ('program.program.edit', 'program', 'Add and edit programs', 11),
  ('finance.view', 'finance', 'See Finance pages and reports', 1),
  ('finance.entry.add', 'finance', 'Record and edit income and expenses', 2),
  ('finance.review', 'finance', 'Approve or reject income and expenses', 3),
  ('finance.claim.approve', 'finance', 'Approve expense claims as admin', 4),
  ('finance.claim.pay', 'finance', 'Record payments of expense claims', 5),
  ('finance.budget', 'finance', 'Manage program budgets', 6),
  ('finance.tally', 'finance', 'Export to Tally and unlock exports', 7),
  ('finance.setup', 'finance', 'Change categories, payment sources and finance settings', 8);

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  theme_id uuid not null,
  -- A name for now. It is linked to the donor list when Fundraising arrives.
  funder text check (char_length(funder) <= 160),
  branch_id uuid not null,
  manager_id uuid not null,
  status_id uuid not null,
  starts_on date not null,
  ends_on date check (ends_on >= starts_on),
  sanctioned_amount numeric(14, 2) not null default 0 check (sanctioned_amount >= 0),
  target_beneficiaries int check (target_beneficiaries >= 0),
  description text check (char_length(description) <= 4000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, theme_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, status_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, manager_id) references public.organization_members (organization_id, id)
);
create unique index programs_name on public.programs (organization_id, lower(name));
call app.standard_table('public.programs');

-- Is this value part of that dropdown list?
create function app.in_list(p_org uuid, p_value uuid, p_list text, p_active boolean default true) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.lookup_values v join public.lookup_lists l on l.id = v.list_id
                  where v.id = p_value and v.organization_id = p_org and l.key = p_list and (v.active or not p_active)) $$;

-- New choices must be switched on. A choice that was saved before stays valid after the admin hides it.
create function app.check_program() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.programs;
begin
  if tg_op = 'UPDATE' then o := old; end if;
  if not app.in_list(new.organization_id, new.theme_id, 'program_theme', new.theme_id is distinct from o.theme_id)
     or not app.in_list(new.organization_id, new.status_id, 'program_status', new.status_id is distinct from o.status_id) then
    raise exception 'Choose a theme and a status from the lists' using errcode = '22023';
  end if;
  if new.branch_id is distinct from o.branch_id and not exists (select 1 from public.branches b where b.id = new.branch_id and b.active) then
    raise exception 'Choose an active branch' using errcode = '22023';
  end if;
  if new.manager_id is distinct from o.manager_id
     and not exists (select 1 from public.organization_members m where m.id = new.manager_id and m.status = 'active') then
    raise exception 'Choose an active user' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.programs for each row execute function app.check_program();

create policy read on public.programs for select to authenticated
  using (organization_id in (select app.orgs_can('program.program.view')) or organization_id in (select app.orgs_can('finance.view')));
create policy add on public.programs for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.program.edit')) or organization_id in (select app.orgs_can('finance.budget')));
create policy edit on public.programs for update to authenticated
  using (organization_id in (select app.orgs_can('program.program.edit')) or organization_id in (select app.orgs_can('finance.budget')))
  with check (organization_id in (select app.orgs_can('program.program.edit')) or organization_id in (select app.orgs_can('finance.budget')));
grant select,
  insert (organization_id, name, theme_id, funder, branch_id, manager_id, status_id, starts_on, ends_on, sanctioned_amount, target_beneficiaries, description),
  update (name, theme_id, funder, branch_id, manager_id, status_id, starts_on, ends_on, sanctioned_amount, target_beneficiaries, description)
  on public.programs to authenticated;

-- The names only, without amounts. Everyone may link an expense claim to a program.
create function public.program_choices(p_org uuid) returns table (id uuid, name text, is_open boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, coalesce(v.behaviour, 'open') <> 'closed'
    from public.programs p join public.lookup_values v on v.id = p.status_id
   where p.organization_id = p_org and p_org in (select app.my_orgs())
   order by lower(p.name) $$;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'programs', 30, $json${
  "lists": [
    {"key":"program_theme","name":"Program Theme","name_hi":"कार्यक्रम का विषय","values":[
      {"key":"education","label":"Education","label_hi":"शिक्षा"},{"key":"health","label":"Health","label_hi":"स्वास्थ्य"},
      {"key":"livelihood","label":"Livelihood","label_hi":"आजीविका"},{"key":"water_sanitation","label":"Water and Sanitation","label_hi":"पानी और स्वच्छता"},
      {"key":"women","label":"Women and Girls","label_hi":"महिलाएँ और लड़कियाँ"},{"key":"children","label":"Child Protection","label_hi":"बाल संरक्षण"},
      {"key":"disability","label":"Disability","label_hi":"दिव्यांगता"},{"key":"environment","label":"Environment","label_hi":"पर्यावरण"},
      {"key":"relief","label":"Relief","label_hi":"राहत"},{"key":"other","label":"Other","label_hi":"अन्य"}]},
    {"key":"program_status","name":"Program Status","name_hi":"कार्यक्रम की स्थिति","behaviours":["open","closed"],"values":[
      {"key":"planned","label":"Planned","label_hi":"योजना में","behaviour":"open"},{"key":"active","label":"Active","label_hi":"चालू","behaviour":"open"},
      {"key":"on_hold","label":"On hold","label_hi":"रुका हुआ","behaviour":"open"},{"key":"completed","label":"Completed","label_hi":"पूरा","behaviour":"closed"}]}
  ],
  "roles": [
    {"key":"program_manager","name":"Program Manager","permissions":["program.program.view","program.program.edit"]},
    {"key":"field_worker","name":"Field Worker","permissions":["program.program.view"]}
  ]
}$json$);
-- NGOs that already exist get it too. Their own roles with other names are left alone.
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'programs';

revoke all on function app.in_list(uuid, uuid, text, boolean), app.check_program() from public;
grant execute on function app.in_list(uuid, uuid, text, boolean) to authenticated, service_role;
revoke all on function public.program_choices(uuid) from public, anon;
grant execute on function public.program_choices(uuid) to authenticated, service_role;
