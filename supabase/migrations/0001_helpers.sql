-- ImpactOS 0001: extensions and helpers that every later file uses.
-- Once a file has been applied to a shared database, never edit it. Add a new file instead.

create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;
create extension if not exists citext with schema extensions;

-- Helper functions live here. This schema is not exposed through the API.
create schema app;
revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;

-- Fills the standard columns and stops a record moving to another organisation.
-- created_by and updated_by have no foreign key on purpose: history must survive if a login is removed.
create function app.touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.created_by := auth.uid();
  else
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    if to_jsonb(new) ->> 'organization_id' is distinct from to_jsonb(old) ->> 'organization_id' then
      raise exception 'A record cannot move to another organisation' using errcode = '42501';
    end if;
  end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

-- Stops the named columns from changing after a record is created.
create function app.lock_columns() returns trigger
language plpgsql set search_path = '' as $$
declare c text;
begin
  foreach c in array tg_argv loop
    if to_jsonb(new) -> c is distinct from to_jsonb(old) -> c then
      raise exception 'This cannot be changed after it is created: %', replace(c, '_', ' ') using errcode = '22023';
    end if;
  end loop;
  return new;
end $$;

-- Writes every change to audit_log. Mode 'names_only' records which columns changed, without their values.
-- Mode 'by_section' does the same for rows that belong to a private form section.
create function app.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  v_new jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_hide boolean := tg_argv[0] = 'names_only';
  v_changes jsonb;
begin
  if tg_argv[0] = 'by_section' then
    select s.is_private into v_hide from public.form_sections s where s.id = (v_row ->> 'section_id')::uuid;
    v_hide := coalesce(v_hide, true);
  end if;
  select jsonb_object_agg(k, case when v_hide then 'null'::jsonb
           else jsonb_strip_nulls(jsonb_build_object('from', v_old -> k, 'to', v_new -> k)) end)
    into v_changes
    from jsonb_object_keys(v_row) k
   where v_old -> k is distinct from v_new -> k
     and k not in ('created_at', 'created_by', 'updated_at', 'updated_by');
  if v_changes is null then return null; end if;
  insert into public.audit_log (organization_id, user_id, action, table_name, record_id, changes)
  values (coalesce(v_row ->> 'organization_id', case when tg_table_name = 'organizations' then v_row ->> 'id' end)::uuid,
          auth.uid(), lower(tg_op), tg_table_name, (v_row ->> 'id')::uuid, v_changes);
  return null;
end $$;

-- Switches on row-level security, removes all default access, and adds the standard triggers.
-- Each file then grants only what is needed.
create procedure app.standard_table(p_table regclass, p_audit text default 'full')
language plpgsql set search_path = '' as $$
begin
  execute format('alter table %s enable row level security', p_table);
  execute format('revoke all on %s from public, anon, authenticated', p_table);
  execute format('grant all on %s to service_role', p_table);
  if exists (select 1 from pg_catalog.pg_attribute a
              where a.attrelid = p_table and a.attname = 'updated_by' and not a.attisdropped) then
    execute format('create trigger a_touch before insert or update on %s for each row execute function app.touch()', p_table);
  end if;
  if p_audit <> 'none' then
    execute format('create trigger z_audit after insert or update or delete on %s for each row execute function app.audit(%L)', p_table, p_audit);
  end if;
end $$;

-- A short internal name made from a label. The random part keeps it unique, also for Hindi labels.
create function app.make_key(p_label text) returns text
language sql volatile set search_path = '' as $$
  select left(coalesce(nullif(trim(both '_' from regexp_replace(lower(p_label), '[^a-z0-9]+', '_', 'g')), ''), 'item'), 40)
         || '_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)
$$;

create function app.fill_key() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.key is null then
    new.key := app.make_key(coalesce(to_jsonb(new) ->> 'label', to_jsonb(new) ->> 'name'));
  end if;
  if new.key !~ '^[a-z0-9][a-z0-9_]{0,79}$' then
    raise exception 'The internal key may contain only small letters, numbers and _' using errcode = '22023';
  end if;
  return new;
end $$;

revoke all on all routines in schema app from public;
grant execute on function app.make_key(text) to authenticated, service_role;
