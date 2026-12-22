-- ImpactOS 0008: what the Admin > User page needs.

-- Sign-in addresses are kept by Supabase, not in profiles. Only people who manage users can read their NGO's list.
create function public.staff_emails(p_org uuid) returns table (user_id uuid, email text)
language sql stable security definer set search_path = '' as $$
  select m.user_id, u.email::text
    from public.organization_members m join auth.users u on u.id = m.user_id
   where m.organization_id = p_org and p_org in (select app.orgs_can('admin.users')) $$;

-- Saves a person's role, modules and branches together, or not at all. It runs with the caller's own rights, so every
-- rule in 0003 and 0004 still applies. Modules and branches that the caller cannot give are left as they are.
create function public.save_member_access(
  p_member uuid, p_role uuid, p_modules text[], p_all_branches boolean, p_branches uuid[], p_main_branch uuid, p_department uuid
) returns void
language plpgsql set search_path = '' as $$
declare v_org uuid; v_branches uuid[] := array_remove(p_branches || p_main_branch, null);
begin
  update public.organization_members
     set role_id = p_role, all_branches = p_all_branches, main_branch_id = p_main_branch, department_id = p_department
   where id = p_member returning organization_id into v_org;
  if not found then
    raise exception 'This person was not found' using errcode = 'P0002';
  end if;

  delete from public.member_modules d
   where d.member_id = p_member and d.module <> all (p_modules) and v_org in (select app.orgs_with_module(d.module));
  insert into public.member_modules (organization_id, member_id, module)
    select distinct v_org, p_member, m from unnest(p_modules) m
     where not exists (select 1 from public.member_modules x where x.member_id = p_member and x.module = m);

  delete from public.member_branches d
   where d.member_id = p_member and d.branch_id <> all (v_branches) and d.branch_id in (select app.my_branches());
  insert into public.member_branches (organization_id, member_id, branch_id)
    select distinct v_org, p_member, b from unnest(v_branches) b
     where not exists (select 1 from public.member_branches x where x.member_id = p_member and x.branch_id = b);
end $$;

revoke all on function public.staff_emails(uuid), public.save_member_access(uuid, uuid, text[], boolean, uuid[], uuid, uuid) from public, anon;
grant execute on function public.staff_emails(uuid), public.save_member_access(uuid, uuid, text[], boolean, uuid[], uuid, uuid) to authenticated;
