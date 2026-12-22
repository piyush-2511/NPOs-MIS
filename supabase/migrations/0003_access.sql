-- ImpactOS 0003: who may do what. Access needs all three: the NGO has the module, the person has the module,
-- and the person's role has the permission.

create table public.modules (
  key text primary key,
  name text not null,
  sort smallint not null
);
insert into public.modules values
  ('program', 'Program', 1), ('finance', 'Finance', 2), ('marketing', 'Marketing', 3), ('hr', 'Human Resources', 4),
  ('fundraising', 'Fundraising', 5), ('governance', 'Governance', 6), ('admin', 'Admin', 7);

-- Which modules an NGO has. Changed only by the server (later, by the super dashboard).
create table public.organization_modules (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  module text not null references public.modules (key),
  primary key (organization_id, module)
);

-- The fixed list of actions the app understands. Each later file adds its own.
create table public.permissions (
  key text primary key,
  module text not null references public.modules (key),
  name text not null,
  sort smallint not null default 0
);
insert into public.permissions values
  ('admin.organization', 'admin', 'Change organisation details', 1),
  ('admin.parameters', 'admin', 'Change types, lists, fields and numbering', 2),
  ('admin.branches', 'admin', 'Manage branches and departments', 3),
  ('admin.users', 'admin', 'Invite and manage users', 4),
  ('admin.audit', 'admin', 'See the history of changes', 5);

create table public.roles (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  key text not null,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  description text,
  full_access boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, key)
);
create unique index roles_name on public.roles (organization_id, lower(name));

create table public.role_permissions (
  organization_id uuid not null,
  role_id uuid not null,
  permission text not null references public.permissions (key),
  primary key (role_id, permission),
  foreign key (organization_id, role_id) references public.roles (organization_id, id) on delete cascade
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id),
  role_id uuid not null,
  all_branches boolean not null default false,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, user_id),
  foreign key (organization_id, role_id) references public.roles (organization_id, id)
);
create index organization_members_user on public.organization_members (user_id);

create table public.member_modules (
  organization_id uuid not null,
  member_id uuid not null,
  module text not null,
  primary key (member_id, module),
  foreign key (organization_id, member_id) references public.organization_members (organization_id, id) on delete cascade,
  foreign key (organization_id, module) references public.organization_modules (organization_id, module) on delete cascade
);

-- For staff without email. Used only by the server at sign-in.
create table public.username_logins (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  username extensions.citext not null check (username::text ~ '^[A-Za-z0-9][A-Za-z0-9._-]{2,39}$'),
  user_id uuid not null unique references public.profiles (id) on delete cascade,
  primary key (organization_id, username)
);

call app.standard_table('public.modules', 'none');
call app.standard_table('public.organization_modules');
call app.standard_table('public.permissions', 'none');
call app.standard_table('public.roles');
call app.standard_table('public.role_permissions');
call app.standard_table('public.organization_members');
call app.standard_table('public.member_modules');
call app.standard_table('public.username_logins');
create trigger b_key before insert on public.roles for each row execute function app.fill_key();
create trigger b_lock before update on public.roles for each row execute function app.lock_columns('key', 'full_access');
create trigger b_lock before update on public.organization_members for each row execute function app.lock_columns('user_id');

-- ---------- questions the security rules ask ----------
create view app.my_memberships as
  select m.organization_id, m.id as member_id, m.role_id, r.full_access, (m.all_branches or r.full_access) as all_branches
    from public.organization_members m
    join public.organizations o on o.id = m.organization_id and o.status = 'active'
    join public.roles r on r.id = m.role_id and r.active
   where m.user_id = auth.uid() and m.status = 'active';
revoke all on app.my_memberships from public, anon, authenticated;

create function app.my_orgs() returns setof uuid
language sql stable security definer set search_path = '' as $$ select organization_id from app.my_memberships $$;

create function app.my_member_id(p_org uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select member_id from app.my_memberships where organization_id = p_org $$;

create function app.orgs_full_access() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select organization_id from app.my_memberships where full_access $$;

create function app.orgs_with_module(p_module text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.organization_id from app.my_memberships m
    join public.organization_modules om on om.organization_id = m.organization_id and om.module = p_module
   where m.full_access
      or exists (select 1 from public.member_modules mm where mm.member_id = m.member_id and mm.module = p_module) $$;

-- The NGOs where the signed-in person may do this action.
create function app.orgs_can(p_permission text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.organization_id from app.my_memberships m
    join public.permissions p on p.key = p_permission
   where m.organization_id in (select app.orgs_with_module(p.module))
     and (m.full_access
          or exists (select 1 from public.role_permissions rp where rp.role_id = m.role_id and rp.permission = p.key)) $$;

create function app.can(p_org uuid, p_permission text) returns boolean
language sql stable security definer set search_path = '' as $$ select p_org in (select app.orgs_can(p_permission)) $$;

create function app.my_colleagues() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select user_id from public.organization_members where organization_id in (select app.my_orgs()) $$;

-- Nobody can hand out more than they have themselves.
create function app.may_give_role(p_org uuid, p_role uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.roles r
     where r.id = p_role and r.organization_id = p_org and r.active
       and (p_org in (select app.orgs_full_access())
            or (not r.full_access and not exists (
                  select 1 from public.role_permissions rp
                   where rp.role_id = r.id and not app.can(p_org, rp.permission))))) $$;

create function app.guard_member() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then return new; end if;  -- trusted server code
  if old.user_id = auth.uid() then
    raise exception 'You cannot change your own access' using errcode = '42501';
  end if;
  if old.role_id is distinct from new.role_id and not app.may_give_role(new.organization_id, new.role_id) then
    raise exception 'You cannot give a role with more access than your own' using errcode = '42501';
  end if;
  if not exists (select 1 from app.orgs_full_access() f where f = new.organization_id) then
    if not app.may_give_role(old.organization_id, old.role_id) then
      raise exception 'You cannot change a person who has more access than you' using errcode = '42501';
    end if;
    if new.all_branches and not old.all_branches then
      raise exception 'Only a full-access admin can give access to all branches' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger c_guard before update on public.organization_members for each row execute function app.guard_member();

-- ---------- rules ----------
create policy read on public.modules for select to authenticated using (true);
create policy read on public.permissions for select to authenticated using (true);
grant select on public.modules, public.permissions to authenticated;

create policy read on public.organizations for select to authenticated using (id in (select app.my_orgs()));
create policy edit on public.organizations for update to authenticated
  using (id in (select app.orgs_can('admin.organization'))) with check (id in (select app.orgs_can('admin.organization')));
grant select, update (name, short_name) on public.organizations to authenticated;

create policy read on public.organization_details for select to authenticated using (organization_id in (select app.my_orgs()));
create policy edit on public.organization_details for update to authenticated
  using (organization_id in (select app.orgs_can('admin.organization')))
  with check (organization_id in (select app.orgs_can('admin.organization')));
grant select, update on public.organization_details to authenticated;

create policy read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or id in (select app.my_colleagues()));
create policy edit_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
grant select, update (full_name, phone, locale) on public.profiles to authenticated;

create policy read on public.audit_log for select to authenticated using (organization_id in (select app.orgs_can('admin.audit')));
create policy read on public.sign_in_events for select to authenticated using (organization_id in (select app.orgs_can('admin.audit')));
grant select on public.audit_log, public.sign_in_events to authenticated;

create policy read on public.organization_modules for select to authenticated using (organization_id in (select app.my_orgs()));
grant select on public.organization_modules to authenticated;

-- Only a full-access admin edits roles. The full-access role itself cannot be edited, so an NGO can't lock itself out.
create policy read on public.roles for select to authenticated using (organization_id in (select app.my_orgs()));
create policy add on public.roles for insert to authenticated
  with check (organization_id in (select app.orgs_full_access()) and not full_access);
create policy edit on public.roles for update to authenticated
  using (organization_id in (select app.orgs_full_access()) and not full_access) with check (not full_access);
grant select, insert (organization_id, name, description), update (name, description, active) on public.roles to authenticated;

create policy read on public.role_permissions for select to authenticated using (organization_id in (select app.my_orgs()));
create policy add on public.role_permissions for insert to authenticated with check (organization_id in (select app.orgs_full_access()));
create policy remove on public.role_permissions for delete to authenticated using (organization_id in (select app.orgs_full_access()));
grant select, insert, delete on public.role_permissions to authenticated;

-- People join through an invitation, so there is no insert here. They are made inactive, never deleted.
create policy read on public.organization_members for select to authenticated using (organization_id in (select app.my_orgs()));
create policy edit on public.organization_members for update to authenticated
  using (organization_id in (select app.orgs_can('admin.users')))
  with check (organization_id in (select app.orgs_can('admin.users')));
grant select, update (role_id, all_branches, status) on public.organization_members to authenticated;

create policy read on public.member_modules for select to authenticated using (organization_id in (select app.my_orgs()));
create policy add on public.member_modules for insert to authenticated
  with check (app.can(organization_id, 'admin.users') and organization_id in (select app.orgs_with_module(module))
              and member_id <> app.my_member_id(organization_id));
create policy remove on public.member_modules for delete to authenticated
  using (app.can(organization_id, 'admin.users') and member_id <> app.my_member_id(organization_id));
grant select, insert, delete on public.member_modules to authenticated;

revoke all on all routines in schema app from public;
grant execute on function app.my_orgs(), app.my_member_id(uuid), app.orgs_full_access(), app.orgs_with_module(text),
  app.orgs_can(text), app.can(uuid, text), app.my_colleagues(), app.may_give_role(uuid, uuid) to authenticated, service_role;
