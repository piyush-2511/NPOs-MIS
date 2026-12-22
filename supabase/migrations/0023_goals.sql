-- ImpactOS 0023: goal sheets. A plan for one beneficiary with any number of goals, each with a starting value, a target
-- and what was reached. Goal sheets are part of the beneficiary file, so they follow the beneficiary's permissions.

create table public.goal_sheets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  beneficiary_id uuid not null,
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  owner_id uuid not null,
  status_id uuid not null,
  remarks text check (char_length(remarks) <= 2000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade,
  foreign key (organization_id, owner_id) references public.organization_members (organization_id, id),
  foreign key (organization_id, status_id) references public.lookup_values (organization_id, id)
);
create index goal_sheets_ben on public.goal_sheets (beneficiary_id);
create index goal_sheets_owner on public.goal_sheets (owner_id, starts_on desc);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  sheet_id uuid not null,
  sort smallint not null default 1,
  goal text not null check (char_length(btrim(goal)) between 2 and 500),
  measure text check (char_length(measure) <= 60),
  baseline numeric(14, 2),
  target numeric(14, 2),
  achieved numeric(14, 2),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, sheet_id) references public.goal_sheets (organization_id, id) on delete cascade
);
create index goals_sheet on public.goals (sheet_id, sort);

call app.standard_table('public.goal_sheets');
call app.standard_table('public.goals');
create trigger b_lock before update on public.goal_sheets for each row execute function app.lock_columns('beneficiary_id');
create trigger b_lock before update on public.goals for each row execute function app.lock_columns('sheet_id');

create function app.check_goal_sheet() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not app.in_list(new.organization_id, new.status_id, 'goal_status', tg_op = 'INSERT' or new.status_id is distinct from old.status_id) then
    raise exception 'Choose a status from the list' using errcode = 'P0001', hint = 'listChoice';
  end if;
  if (tg_op = 'INSERT' or new.owner_id is distinct from old.owner_id)
     and not exists (select 1 from public.organization_members m where m.id = new.owner_id and m.status = 'active') then
    raise exception 'Choose an active user' using errcode = 'P0001', hint = 'memberInactive';
  end if;
  if tg_op = 'INSERT' and exists (select 1 from public.beneficiaries b where b.id = new.beneficiary_id and b.trashed_at is not null) then
    raise exception 'This beneficiary is in the trash' using errcode = 'P0001', hint = 'beneficiaryTrashed';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.goal_sheets for each row execute function app.check_goal_sheet();

create policy read on public.goal_sheets for select to authenticated
  using (exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy add on public.goal_sheets for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.beneficiary.edit')) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy edit on public.goal_sheets for update to authenticated
  using (organization_id in (select app.orgs_can('program.beneficiary.edit')) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id))
  with check (organization_id in (select app.orgs_can('program.beneficiary.edit')));
grant select, insert (organization_id, name, beneficiary_id, starts_on, ends_on, owner_id, status_id, remarks),
  update (name, starts_on, ends_on, owner_id, status_id, remarks) on public.goal_sheets to authenticated;

create policy read on public.goals for select to authenticated using (exists (select 1 from public.goal_sheets s where s.id = sheet_id));
create policy add on public.goals for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.beneficiary.edit')) and exists (select 1 from public.goal_sheets s where s.id = sheet_id));
create policy edit on public.goals for update to authenticated
  using (organization_id in (select app.orgs_can('program.beneficiary.edit')) and exists (select 1 from public.goal_sheets s where s.id = sheet_id))
  with check (organization_id in (select app.orgs_can('program.beneficiary.edit')));
create policy remove on public.goals for delete to authenticated
  using (organization_id in (select app.orgs_can('program.beneficiary.edit')) and exists (select 1 from public.goal_sheets s where s.id = sheet_id));
grant select, insert (organization_id, sheet_id, sort, goal, measure, baseline, target, achieved),
  update (sort, goal, measure, baseline, target, achieved), delete on public.goals to authenticated;

revoke all on function app.check_goal_sheet() from public;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'goals', 80, $json${
  "lists": [
    {"key":"goal_status","name":"Goal Sheet Status","name_hi":"लक्ष्य पत्र की स्थिति","behaviours":["open","closed"],"values":[
      {"key":"open","label":"Open","label_hi":"खुला","behaviour":"open"},{"key":"in_progress","label":"In Progress","label_hi":"चालू","behaviour":"open"},
      {"key":"completed","label":"Completed","label_hi":"पूरा","behaviour":"closed"},{"key":"closed","label":"Closed","label_hi":"बंद","behaviour":"closed"}]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'goals';
