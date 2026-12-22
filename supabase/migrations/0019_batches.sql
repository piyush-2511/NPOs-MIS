-- ImpactOS 0019: batches. A group of beneficiaries who get services together, such as a training class or a club.

insert into public.permissions values
  ('program.batch.view', 'program', 'See batches', 20),
  ('program.batch.edit', 'program', 'Create, change and close batches', 21);

create table public.batches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  branch_id uuid not null,
  program_id uuid,
  formed_on date not null,
  description text check (char_length(description) <= 2000),
  closed_on date check (closed_on >= formed_on),
  close_note text check (char_length(close_note) <= 1000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, program_id) references public.programs (organization_id, id)
);
create unique index batches_name on public.batches (organization_id, lower(btrim(name)));
create index batches_branch on public.batches (organization_id, branch_id, formed_on desc);
create index batches_program on public.batches (program_id);

-- Up to three co-ordinators. The first one is the main co-ordinator.
create table public.batch_coordinators (
  organization_id uuid not null,
  batch_id uuid not null,
  member_id uuid not null,
  sort smallint not null check (sort between 1 and 3),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  primary key (batch_id, member_id),
  unique (batch_id, sort),
  foreign key (organization_id, batch_id) references public.batches (organization_id, id) on delete cascade,
  foreign key (organization_id, member_id) references public.organization_members (organization_id, id)
);
create index batch_coordinators_member on public.batch_coordinators (member_id);

create table public.batch_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  batch_id uuid not null,
  beneficiary_id uuid not null,
  joined_on date not null default current_date,
  left_on date check (left_on >= joined_on),
  outcome text check (char_length(outcome) <= 500),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (batch_id, beneficiary_id),
  foreign key (organization_id, batch_id) references public.batches (organization_id, id) on delete cascade,
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade
);
create index batch_members_ben on public.batch_members (beneficiary_id);

call app.standard_table('public.batches');
call app.standard_table('public.batch_coordinators');
call app.standard_table('public.batch_members');
create trigger b_lock before update on public.batch_members for each row execute function app.lock_columns('batch_id', 'beneficiary_id');

-- A closed batch keeps its members and services as they were. Choices must be active when they are made.
create function app.check_batch() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.batches;
begin
  if tg_op = 'UPDATE' then o := old; end if;
  if o.closed_on is not null and new.closed_on is not null and (new.name, new.branch_id, new.program_id, new.formed_on, new.description)
       is distinct from (o.name, o.branch_id, o.program_id, o.formed_on, o.description) then
    raise exception 'This batch is closed' using errcode = 'P0001', hint = 'batchClosed';
  end if;
  if new.branch_id is distinct from o.branch_id and not exists (select 1 from public.branches b where b.id = new.branch_id and b.active) then
    raise exception 'Choose an active branch' using errcode = 'P0001', hint = 'branchInactive';
  end if;
  if auth.uid() is not null and new.branch_id is distinct from o.branch_id and new.branch_id not in (select app.my_branches()) then
    raise exception 'You cannot use that branch' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.batches for each row execute function app.check_batch();

-- Runs as the person, so the server can still remove everything when a whole NGO is deleted.
create function app.check_batch_part() returns trigger
language plpgsql set search_path = '' as $$
declare v_batch uuid := case when tg_op = 'DELETE' then old.batch_id else new.batch_id end;
begin
  if current_user <> 'authenticated' then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if exists (select 1 from public.batches where id = v_batch and closed_on is not null)
     and (tg_op <> 'UPDATE' or tg_table_name <> 'batch_members' or (new.left_on, new.joined_on) is distinct from (old.left_on, old.joined_on)) then
    raise exception 'This batch is closed' using errcode = 'P0001', hint = 'batchClosed';
  end if;
  if tg_op = 'INSERT' and tg_table_name = 'batch_coordinators'
     and not exists (select 1 from public.organization_members m where m.id = new.member_id and m.status = 'active') then
    raise exception 'Choose an active user' using errcode = 'P0001', hint = 'memberInactive';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger c_check before insert or update or delete on public.batch_coordinators for each row execute function app.check_batch_part();
create trigger c_check before insert or update or delete on public.batch_members for each row execute function app.check_batch_part();

-- ---------- rules ----------
create policy read on public.batches for select to authenticated
  using (organization_id in (select app.orgs_can('program.batch.view')) and branch_id in (select app.my_branches()));
create policy add on public.batches for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.batch.edit')) and branch_id in (select app.my_branches()));
create policy edit on public.batches for update to authenticated
  using (organization_id in (select app.orgs_can('program.batch.edit')) and branch_id in (select app.my_branches()))
  with check (organization_id in (select app.orgs_can('program.batch.edit')) and branch_id in (select app.my_branches()));
grant select, insert (organization_id, name, branch_id, program_id, formed_on, description),
  update (name, branch_id, program_id, formed_on, description, closed_on, close_note) on public.batches to authenticated;

create policy read on public.batch_coordinators for select to authenticated
  using (exists (select 1 from public.batches b where b.id = batch_id));
create policy add on public.batch_coordinators for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.batch.edit')) and exists (select 1 from public.batches b where b.id = batch_id));
create policy remove on public.batch_coordinators for delete to authenticated
  using (organization_id in (select app.orgs_can('program.batch.edit')) and exists (select 1 from public.batches b where b.id = batch_id));
grant select, insert (organization_id, batch_id, member_id, sort), delete on public.batch_coordinators to authenticated;

-- A member is seen by those who may see both the batch and the beneficiary.
create policy read on public.batch_members for select to authenticated
  using (exists (select 1 from public.batches b where b.id = batch_id) and exists (select 1 from public.beneficiaries x where x.id = beneficiary_id));
create policy add on public.batch_members for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.batch.edit'))
              and exists (select 1 from public.batches b where b.id = batch_id) and exists (select 1 from public.beneficiaries x where x.id = beneficiary_id and x.trashed_at is null));
create policy edit on public.batch_members for update to authenticated
  using (organization_id in (select app.orgs_can('program.batch.edit')) and exists (select 1 from public.batches b where b.id = batch_id))
  with check (organization_id in (select app.orgs_can('program.batch.edit')));
create policy remove on public.batch_members for delete to authenticated
  using (organization_id in (select app.orgs_can('program.batch.edit')) and exists (select 1 from public.batches b where b.id = batch_id));
grant select, insert (organization_id, batch_id, beneficiary_id, joined_on, left_on, outcome), update (joined_on, left_on, outcome), delete
  on public.batch_members to authenticated;

revoke all on function app.check_batch(), app.check_batch_part() from public;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'batches', 40, $json${
  "roles": [
    {"key":"program_manager","name":"Program Manager","permissions":["program.batch.view","program.batch.edit"]},
    {"key":"field_worker","name":"Field Worker","permissions":["program.batch.view"]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'batches';
