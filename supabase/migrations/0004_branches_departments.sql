-- ImpactOS 0004: branches, departments, branch access and staff invitations.

create table public.branches (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  code text not null check (code ~ '^[A-Z0-9]{1,10}$'),
  reports_to uuid,
  address_1 text, address_2 text, address_3 text,
  city text, district text, state text, country text default 'India', pin_code text,
  contact_person text, phone text, fax text, email text,
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, code),
  foreign key (organization_id, reports_to) references public.branches (organization_id, id)
);

create table public.departments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 80),
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id)
);
create unique index departments_name on public.departments (organization_id, lower(name));

alter table public.organization_members
  add column main_branch_id uuid,
  add column department_id uuid,
  add foreign key (organization_id, main_branch_id) references public.branches (organization_id, id),
  add foreign key (organization_id, department_id) references public.departments (organization_id, id);

create table public.member_branches (
  organization_id uuid not null,
  member_id uuid not null,
  branch_id uuid not null,
  primary key (member_id, branch_id),
  foreign key (organization_id, member_id) references public.organization_members (organization_id, id) on delete cascade,
  foreign key (organization_id, branch_id) references public.branches (organization_id, id) on delete cascade
);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email extensions.citext not null check (email::text ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role_id uuid not null,
  modules text[] not null default '{}',
  branch_ids uuid[] not null default '{}',
  all_branches boolean not null default false,
  main_branch_id uuid,
  department_id uuid,
  -- Only a fingerprint of the link is kept, so a leaked database cannot be used to join.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, role_id) references public.roles (organization_id, id),
  foreign key (organization_id, main_branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id)
);
create unique index invitations_open on public.invitations (organization_id, email) where accepted_at is null and cancelled_at is null;

call app.standard_table('public.branches');
call app.standard_table('public.departments');
call app.standard_table('public.member_branches');
call app.standard_table('public.invitations', 'names_only');

-- A branch cannot report to itself, directly or through other branches.
create function app.guard_branch() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.reports_to is not null and exists (
    with recursive up as (
      select new.reports_to as id
      union
      select b.reports_to from public.branches b join up on b.id = up.id where b.reports_to is not null)
    select 1 from up where id = new.id) then
    raise exception 'A branch cannot report to itself' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger c_guard before insert or update of reports_to on public.branches for each row execute function app.guard_branch();

create function app.my_branches() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select b.id from app.my_memberships m join public.branches b on b.organization_id = m.organization_id
   where m.all_branches
      or exists (select 1 from public.member_branches mb where mb.member_id = m.member_id and mb.branch_id = b.id) $$;
grant execute on function app.my_branches() to authenticated, service_role;

create function app.guard_invitation() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then return new; end if;
  if not app.may_give_role(new.organization_id, new.role_id) then
    raise exception 'You cannot give a role with more access than your own' using errcode = '42501';
  end if;
  if exists (select 1 from unnest(new.modules) m where new.organization_id not in (select app.orgs_with_module(m))) then
    raise exception 'You can only give modules that you have' using errcode = '42501';
  end if;
  if exists (select 1 from unnest(new.branch_ids || new.main_branch_id) b where b is not null and b not in (select app.my_branches())) then
    raise exception 'You can only give branches that you can see' using errcode = '42501';
  end if;
  if new.all_branches and not exists (select 1 from app.orgs_full_access() f where f = new.organization_id) then
    raise exception 'Only a full-access admin can give access to all branches' using errcode = '42501';
  end if;
  new.expires_at := least(new.expires_at, now() + interval '30 days');
  return new;
end $$;
create trigger c_guard before insert on public.invitations for each row execute function app.guard_invitation();

-- The invited person calls this after signing in with the invited email address.
create function public.accept_invitation(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.invitations; v_member uuid;
begin
  select * into i from public.invitations where token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') for update;
  if not found or i.accepted_at is not null or i.cancelled_at is not null or i.expires_at < now() then
    raise exception 'This invitation is not valid any more. Ask for a new one.' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users u
                  where u.id = auth.uid() and lower(u.email) = lower(i.email::text) and u.email_confirmed_at is not null) then
    raise exception 'Sign in with the email address that was invited' using errcode = '42501';
  end if;
  if exists (select 1 from public.organization_members m where m.organization_id = i.organization_id and m.user_id = auth.uid()) then
    raise exception 'You already belong to this organisation' using errcode = '22023';
  end if;
  insert into public.organization_members (organization_id, user_id, role_id, all_branches, main_branch_id, department_id)
  values (i.organization_id, auth.uid(), i.role_id, i.all_branches, i.main_branch_id, i.department_id) returning id into v_member;
  insert into public.member_modules (organization_id, member_id, module)
    select i.organization_id, v_member, om.module from public.organization_modules om
     where om.organization_id = i.organization_id and om.module = any (i.modules);
  insert into public.member_branches (organization_id, member_id, branch_id)
    select i.organization_id, v_member, b.id from public.branches b
     where b.organization_id = i.organization_id and (b.id = any (i.branch_ids) or b.id = i.main_branch_id);
  update public.invitations set accepted_at = now() where id = i.id;
  return i.organization_id;
end $$;
revoke all on function public.accept_invitation(text) from public, anon;
grant execute on function public.accept_invitation(text) to authenticated;

-- ---------- rules ----------
create policy read on public.branches for select to authenticated using (organization_id in (select app.my_orgs()));
create policy add on public.branches for insert to authenticated with check (organization_id in (select app.orgs_can('admin.branches')));
create policy edit on public.branches for update to authenticated
  using (organization_id in (select app.orgs_can('admin.branches')))
  with check (organization_id in (select app.orgs_can('admin.branches')));
create policy read on public.departments for select to authenticated using (organization_id in (select app.my_orgs()));
create policy add on public.departments for insert to authenticated with check (organization_id in (select app.orgs_can('admin.branches')));
create policy edit on public.departments for update to authenticated
  using (organization_id in (select app.orgs_can('admin.branches')))
  with check (organization_id in (select app.orgs_can('admin.branches')));
grant select, insert, update on public.branches, public.departments to authenticated;

create policy read on public.member_branches for select to authenticated using (organization_id in (select app.my_orgs()));
create policy add on public.member_branches for insert to authenticated
  with check (app.can(organization_id, 'admin.users') and branch_id in (select app.my_branches())
              and member_id <> app.my_member_id(organization_id));
create policy remove on public.member_branches for delete to authenticated
  using (app.can(organization_id, 'admin.users') and member_id <> app.my_member_id(organization_id));
grant select, insert, delete on public.member_branches to authenticated;
grant update (main_branch_id, department_id) on public.organization_members to authenticated;

create policy read on public.invitations for select to authenticated using (organization_id in (select app.orgs_can('admin.users')));
create policy add on public.invitations for insert to authenticated with check (organization_id in (select app.orgs_can('admin.users')));
create policy cancel on public.invitations for update to authenticated
  using (organization_id in (select app.orgs_can('admin.users')) and accepted_at is null and cancelled_at is null)
  with check (organization_id in (select app.orgs_can('admin.users')));
-- token_hash can be written but never read back.
grant select (id, organization_id, email, role_id, modules, branch_ids, all_branches, main_branch_id, department_id,
              expires_at, accepted_at, cancelled_at, created_at, created_by),
  insert (organization_id, email, role_id, modules, branch_ids, all_branches, main_branch_id, department_id, token_hash, expires_at),
  update (cancelled_at) on public.invitations to authenticated;

revoke all on function app.my_branches(), app.guard_branch(), app.guard_invitation() from public;
