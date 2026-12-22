-- ImpactOS 0009: the Admin pages. Flash updates for the icon in the top bar, and three functions that save a whole
-- form in one step, so a failed save never leaves half of it behind.

insert into public.permissions values ('admin.flash_updates', 'admin', 'Write flash updates', 6);

-- Today in India, whatever clock the server runs on.
create function app.today() returns date
language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Kolkata')::date $$;

create table public.flash_updates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  -- 'donor' updates are for the donor pages, so staff do not get them in the top bar.
  audience text not null default 'organization' check (audience in ('organization', 'donor')),
  -- Empty means every branch, or every department.
  branch_id uuid,
  department_id uuid,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  description text not null check (char_length(btrim(description)) between 2 and 2000),
  starts_on date not null,
  ends_on date not null,
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (ends_on >= starts_on),
  unique (organization_id, id),
  foreign key (organization_id, branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id)
);
create index flash_updates_dates on public.flash_updates (organization_id, ends_on, starts_on);

-- Who has opened which update. The number on the icon counts the ones not opened yet.
create table public.flash_update_reads (
  organization_id uuid not null,
  update_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (update_id, user_id),
  foreign key (organization_id, update_id) references public.flash_updates (organization_id, id) on delete cascade
);

call app.standard_table('public.flash_updates');
call app.standard_table('public.flash_update_reads', 'none');

create function app.my_departments() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select om.department_id from app.my_memberships m join public.organization_members om on om.id = m.member_id
   where om.department_id is not null
  union all
  select d.id from app.my_memberships m join public.departments d on d.organization_id = m.organization_id
   where m.full_access $$;

-- Is this update on the signed-in person's board today?
create function app.on_my_board(u public.flash_updates) returns boolean
language sql stable set search_path = '' as $$
  select u.active and u.audience = 'organization' and app.today() between u.starts_on and u.ends_on
     and u.organization_id in (select app.my_orgs())
     and (u.branch_id is null or u.branch_id in (select app.my_branches()))
     and (u.department_id is null or u.department_id in (select app.my_departments())) $$;

create policy read on public.flash_updates for select to authenticated
  using (organization_id in (select app.orgs_can('admin.flash_updates')) or app.on_my_board(flash_updates));
create policy add on public.flash_updates for insert to authenticated
  with check (organization_id in (select app.orgs_can('admin.flash_updates')));
create policy edit on public.flash_updates for update to authenticated
  using (organization_id in (select app.orgs_can('admin.flash_updates')))
  with check (organization_id in (select app.orgs_can('admin.flash_updates')));
grant select,
  insert (organization_id, audience, branch_id, department_id, name, description, starts_on, ends_on),
  update (audience, branch_id, department_id, name, description, starts_on, ends_on, active) on public.flash_updates to authenticated;

create policy read on public.flash_update_reads for select to authenticated using (user_id = (select auth.uid()));
create policy add on public.flash_update_reads for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.flash_updates u where u.id = update_id and app.on_my_board(u)));
grant select, insert (organization_id, update_id) on public.flash_update_reads to authenticated;

-- What the icon in the top bar shows, newest first.
create function public.my_flash_updates(p_org uuid)
returns table (id uuid, name text, description text, starts_on date, ends_on date, is_new boolean)
language sql stable security invoker set search_path = '' as $$
  select u.id, u.name, u.description, u.starts_on, u.ends_on,
         not exists (select 1 from public.flash_update_reads r where r.update_id = u.id and r.user_id = (select auth.uid()))
    from public.flash_updates u
   where u.organization_id = p_org and app.on_my_board(u)
   order by u.starts_on desc, u.created_at desc
   limit 50 $$;

create function public.read_flash_updates(p_org uuid) returns void
language sql security invoker set search_path = '' as $$
  insert into public.flash_update_reads (organization_id, update_id)
  select p_org, u.id from public.my_flash_updates(p_org) u where u.is_new
  on conflict do nothing $$;

-- ---------- saving in one step ----------
-- These run with the rights of the signed-in person, so the rules of each table decide who may do it.
create function public.save_role_permissions(p_role uuid, p_permissions text[]) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.roles where id = p_role and not full_access;
  if v_org is null or v_org not in (select app.orgs_full_access()) then
    raise exception 'Only a full-access admin can change roles' using errcode = '42501';
  end if;
  delete from public.role_permissions where role_id = p_role and permission <> all (p_permissions);
  insert into public.role_permissions (organization_id, role_id, permission)
    select v_org, p_role, p from unnest(p_permissions) p on conflict do nothing;
end $$;

-- Which types a field is shown for. An empty list means every type.
create function public.set_field_types(p_field uuid, p_types uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.form_fields where id = p_field;
  if v_org is null or v_org not in (select app.orgs_can('admin.parameters')) then
    raise exception 'You cannot change this form' using errcode = '42501';
  end if;
  delete from public.form_field_types where field_id = p_field and type_id <> all (p_types);
  insert into public.form_field_types (organization_id, field_id, type_id)
    select v_org, p_field, t from unnest(p_types) t
     where not exists (select 1 from public.form_field_types x where x.field_id = p_field and x.type_id = t);
end $$;

create function public.set_section_types(p_section uuid, p_types uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.form_sections where id = p_section;
  if v_org is null or v_org not in (select app.orgs_can('admin.parameters')) then
    raise exception 'You cannot change this form' using errcode = '42501';
  end if;
  delete from public.form_section_types where section_id = p_section and type_id <> all (p_types);
  insert into public.form_section_types (organization_id, section_id, type_id)
    select v_org, p_section, t from unnest(p_types) t
     where not exists (select 1 from public.form_section_types x where x.section_id = p_section and x.type_id = t);
end $$;

-- Puts rows in the given order. p_table is one of the sortable tables of the form set-up.
create function public.sort_setup(p_table text, p_ids uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_table not in ('record_types', 'lookup_values', 'form_sections', 'form_fields') then
    raise exception 'This cannot be sorted: %', p_table using errcode = '22023';
  end if;
  execute format('update public.%I t set sort = o.n * 10 from unnest($1) with ordinality o (id, n) where t.id = o.id and t.sort <> o.n * 10', p_table)
    using p_ids;
end $$;

revoke all on function app.today(), app.my_departments(), app.on_my_board(public.flash_updates) from public;
grant execute on function app.today(), app.my_departments(), app.on_my_board(public.flash_updates) to authenticated, service_role;
revoke all on function public.my_flash_updates(uuid), public.read_flash_updates(uuid), public.save_role_permissions(uuid, text[]),
  public.set_field_types(uuid, uuid[]), public.set_section_types(uuid, uuid[]), public.sort_setup(text, uuid[]) from public, anon;
grant execute on function public.my_flash_updates(uuid), public.read_flash_updates(uuid), public.save_role_permissions(uuid, text[]),
  public.set_field_types(uuid, uuid[]), public.set_section_types(uuid, uuid[]), public.sort_setup(text, uuid[]) to authenticated, service_role;
