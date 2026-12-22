-- ImpactOS 0017: places. States, districts, blocks, panchayats and villages, kept by each NGO's admin.
-- Camps and field work point to a place, so reports can count by district or village. Every new NGO starts with
-- the states and union territories of India, and adds the rest as it works in them.

insert into public.permissions values ('admin.places', 'admin', 'Manage places: states, districts, blocks and villages', 7);

create table public.places (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  level text not null check (level in ('state', 'district', 'block', 'panchayat', 'village')),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  name_hi text check (char_length(name_hi) <= 120),
  code text check (char_length(code) <= 20),
  parent_id uuid,
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, parent_id) references public.places (organization_id, id)
);
create unique index places_name on public.places (organization_id, level, coalesce(parent_id, organization_id), lower(btrim(name)));
create index places_parent on public.places (parent_id);
call app.standard_table('public.places');
create trigger b_lock before update on public.places for each row execute function app.lock_columns('level');

-- A place sits inside a bigger one: a village in a panchayat or block, a district in a state. A state is inside nothing.
create function app.check_place() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_parent text; v_order text[] := array['state', 'district', 'block', 'panchayat', 'village'];
begin
  if new.parent_id is null then
    return new;
  end if;
  if new.level = 'state' then
    raise exception 'A state is not inside another place' using errcode = 'P0001', hint = 'placeParent';
  end if;
  select level into v_parent from public.places where id = new.parent_id and organization_id = new.organization_id;
  if array_position(v_order, v_parent) >= array_position(v_order, new.level) then
    raise exception 'A place must be inside a bigger place' using errcode = 'P0001', hint = 'placeParent';
  end if;
  if tg_op = 'UPDATE' and new.parent_id is distinct from old.parent_id and exists (
      with recursive up as (select id, parent_id from public.places where id = new.parent_id
                            union all select p.id, p.parent_id from public.places p join up on p.id = up.parent_id)
      select 1 from up where id = new.id) then
    raise exception 'A place cannot be inside itself' using errcode = 'P0001', hint = 'placeParent';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.places for each row execute function app.check_place();

create policy read on public.places for select to authenticated using (organization_id in (select app.my_orgs()));
create policy add on public.places for insert to authenticated with check (organization_id in (select app.orgs_can('admin.places')));
create policy edit on public.places for update to authenticated
  using (organization_id in (select app.orgs_can('admin.places'))) with check (organization_id in (select app.orgs_can('admin.places')));
grant select, insert (organization_id, level, name, name_hi, code, parent_id), update (name, name_hi, code, parent_id, active) on public.places to authenticated;

-- The states and union territories, for a new NGO and for the ones that exist.
create function app.add_states(p_org uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.places (organization_id, level, name)
  select p_org, 'state', s from unnest(array[
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh',
    'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha',
    'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Jammu and Kashmir',
    'Ladakh', 'Lakshadweep', 'Puducherry']) s
  on conflict do nothing $$;

create function app.new_org_places() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.add_states(new.id);
  return new;
end $$;
create trigger places_states after insert on public.organizations for each row execute function app.new_org_places();
select app.add_states(id) from public.organizations;

revoke all on function app.check_place(), app.add_states(uuid), app.new_org_places() from public;
