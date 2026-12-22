-- ImpactOS 0005: the flexible part. Each NGO's admin decides the types, dropdown lists, form tabs, fields and numbering.
-- Nothing here is fixed for one kind of NGO. The app reads these tables to draw its forms, and the database uses the
-- same tables to check what is saved.
--
--   record_types    what kinds of record there are      (Individual, School, Village, Self-help group, Cattle camp ...)
--   lookup_lists    dropdown lists, and their values
--   form_sections   the tabs or groups of a form
--   form_fields     the fields in each section, and which types they are shown for
--   number_series   how file numbers and receipt numbers look

-- Things the app can keep records of. Each later file adds its own, such as donor or employee.
create table public.entities (
  key text primary key,
  module text not null references public.modules (key),
  name text not null,
  -- Needed to open a section marked private.
  private_permission text references public.permissions (key)
);

create table public.record_types (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  entity text not null references public.entities (key),
  key text not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  name_hi text,
  -- The one thing reports need to know, so that people are never added up with villages.
  counts_as text not null default 'other' check (counts_as in ('person', 'group', 'place', 'other')),
  sort int not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, entity, key)
);
create unique index record_types_name on public.record_types (organization_id, entity, lower(name));

create table public.lookup_lists (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  key text not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  name_hi text,
  -- Some lists drive rules. Example: a beneficiary status behaves like 'open' or 'closed'.
  -- The admin may add any status and name it freely, then picks which of these it behaves like.
  behaviours text[] not null default '{}',
  is_system boolean not null default false,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, key)
);

create table public.lookup_values (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  list_id uuid not null,
  key text not null,
  label text not null check (char_length(btrim(label)) between 1 and 160),
  label_hi text,
  code text,
  parent_id uuid,
  behaviour text,
  color text check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort int not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (list_id, key),
  foreign key (organization_id, list_id) references public.lookup_lists (organization_id, id) on delete cascade,
  foreign key (organization_id, parent_id) references public.lookup_values (organization_id, id)
);
create unique index lookup_values_label on public.lookup_values (list_id, lower(label)) where active;

create table public.form_sections (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  entity text not null references public.entities (key),
  key text not null,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  name_hi text,
  -- main: part of the first form. single: a tab filled in once. list: a tab with many rows, such as family members.
  storage text not null default 'single' check (storage in ('main', 'single', 'list')),
  is_private boolean not null default false,
  sort int not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (not (is_private and storage = 'main')),
  unique (organization_id, id),
  unique (organization_id, id, entity),
  unique (organization_id, entity, key)
);

create table public.form_fields (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  entity text not null,
  section_id uuid not null,
  key text not null,
  label text not null check (char_length(btrim(label)) between 1 and 120),
  label_hi text,
  help text,
  type text not null check (type in ('text', 'long_text', 'number', 'money', 'date', 'yes_no', 'choice', 'multi_choice',
                                     'phone', 'email', 'last4', 'file', 'branch', 'staff')),
  list_id uuid,
  min_value numeric,
  max_value numeric,
  required boolean not null default false,
  searchable boolean not null default false,
  show_in_list boolean not null default false,
  sort int not null default 100,
  active boolean not null default true,
  -- Set only for fields the app itself works with, such as name or status. They can be renamed and moved.
  core_column text,
  -- The app cannot work without this field, so it can't be hidden or made optional.
  locked boolean not null default false,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check ((type in ('choice', 'multi_choice')) = (list_id is not null)),
  check (not locked or (active and required)),
  check (min_value <= max_value),
  unique (organization_id, id),
  unique (organization_id, entity, key),
  unique (organization_id, entity, core_column),
  foreign key (organization_id, section_id, entity) references public.form_sections (organization_id, id, entity) on delete cascade,
  foreign key (organization_id, list_id) references public.lookup_lists (organization_id, id)
);
create index form_fields_section on public.form_fields (section_id);

-- Which types a section or field is shown for. No rows means every type.
create table public.form_section_types (
  organization_id uuid not null,
  section_id uuid not null,
  type_id uuid not null,
  primary key (section_id, type_id),
  foreign key (organization_id, section_id) references public.form_sections (organization_id, id) on delete cascade,
  foreign key (organization_id, type_id) references public.record_types (organization_id, id) on delete cascade
);
create table public.form_field_types (
  organization_id uuid not null,
  field_id uuid not null,
  type_id uuid not null,
  primary key (field_id, type_id),
  foreign key (organization_id, field_id) references public.form_fields (organization_id, id) on delete cascade,
  foreign key (organization_id, type_id) references public.record_types (organization_id, id) on delete cascade
);

-- {BRANCH} is the branch code, {FY} the financial year (2627), {N} the running number.
create table public.number_series (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  key text not null,
  name text not null,
  pattern text not null check (pattern like '%{N}%' and char_length(pattern) <= 40
                               and replace(replace(replace(pattern, '{BRANCH}', ''), '{FY}', ''), '{N}', '') !~ '[{}]'),
  digits smallint not null default 4 check (digits between 1 and 10),
  restart_yearly boolean not null default false,
  next_value bigint not null default 1 check (next_value > 0),
  period text,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  primary key (organization_id, key),
  check (not restart_yearly or pattern like '%{FY}%')
);

-- The starting set-up a new NGO gets. There can be several, for example one for health NGOs and one for schools.
create table public.setup_templates (
  template text not null,
  part text not null,
  sort int not null default 100,
  content jsonb not null,
  primary key (template, part)
);

call app.standard_table('public.entities', 'none');
call app.standard_table('public.record_types');
call app.standard_table('public.lookup_lists');
call app.standard_table('public.lookup_values');
call app.standard_table('public.form_sections');
call app.standard_table('public.form_fields');
call app.standard_table('public.form_section_types');
call app.standard_table('public.form_field_types');
call app.standard_table('public.number_series', 'none');
call app.standard_table('public.setup_templates', 'none');

create trigger b_key before insert on public.record_types for each row execute function app.fill_key();
create trigger b_key before insert on public.lookup_lists for each row execute function app.fill_key();
create trigger b_key before insert on public.lookup_values for each row execute function app.fill_key();
create trigger b_key before insert on public.form_sections for each row execute function app.fill_key();
create trigger b_key before insert on public.form_fields for each row execute function app.fill_key();

-- Labels can always change. What saved records depend on cannot.
create trigger b_lock before update on public.record_types for each row execute function app.lock_columns('entity', 'key');
create trigger b_lock before update on public.lookup_lists for each row execute function app.lock_columns('key', 'behaviours', 'is_system');
create trigger b_lock before update on public.lookup_values for each row execute function app.lock_columns('list_id', 'key', 'behaviour');
create trigger b_lock before update on public.form_sections for each row execute function app.lock_columns('entity', 'key', 'storage');
create trigger b_lock before update on public.form_fields for each row execute function app.lock_columns('entity', 'key', 'type', 'list_id', 'core_column', 'locked');

-- A list that drives rules must keep at least one value for each behaviour.
create function app.guard_lookup_value() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_behaviours text[];
begin
  select behaviours into v_behaviours from public.lookup_lists where id = new.list_id for update;
  if cardinality(v_behaviours) = 0 then
    if new.behaviour is not null then
      raise exception 'Values in this list have no behaviour' using errcode = '22023';
    end if;
  elsif new.behaviour is null or new.behaviour <> all (v_behaviours) then
    raise exception 'Choose how "%" behaves: %', new.label, array_to_string(v_behaviours, ', ') using errcode = '22023';
  end if;
  if tg_op = 'UPDATE' and old.active and not new.active and new.behaviour is not null and not exists (
      select 1 from public.lookup_values v
       where v.list_id = new.list_id and v.id <> new.id and v.active and v.behaviour = new.behaviour) then
    raise exception 'Keep at least one value that behaves as "%"', new.behaviour using errcode = '22023';
  end if;
  return new;
end $$;
create trigger c_guard before insert or update on public.lookup_values for each row execute function app.guard_lookup_value();

-- Private tabs hold things like health details, so only a full-access admin may open one up.
-- A section with a locked field cannot be hidden.
create function app.guard_section() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.is_private and not new.is_private and current_user = 'authenticated'
     and not exists (select 1 from app.orgs_full_access() f where f = new.organization_id) then
    raise exception 'Only a full-access admin can make a private section open to others' using errcode = '42501';
  end if;
  if old.active and not new.active and exists (select 1 from public.form_fields f where f.section_id = new.id and f.locked) then
    raise exception 'This section has a field the app needs, so it cannot be hidden' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger c_guard before update on public.form_sections for each row execute function app.guard_section();

-- A field cannot move between the first form and a tab, because its saved values would be lost.
create function app.guard_field() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_old text; v_new text;
begin
  if new.section_id <> old.section_id then
    select storage into v_old from public.form_sections where id = old.section_id;
    select storage into v_new from public.form_sections where id = new.section_id;
    if v_old <> 'main' or v_new <> 'main' then
      raise exception 'A field can move only between sections of the first form' using errcode = '22023';
    end if;
  end if;
  return new;
end $$;
create trigger c_guard before update on public.form_fields for each row execute function app.guard_field();

-- Types can only be matched with sections and fields of the same kind of record. Locked fields are for every type.
create function app.guard_form_type() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_entity text; v_locked boolean := false;
begin
  if tg_table_name = 'form_section_types' then
    select s.entity, exists (select 1 from public.form_fields f where f.section_id = s.id and f.locked)
      into v_entity, v_locked from public.form_sections s where s.id = new.section_id;
  else
    select f.entity, f.locked into v_entity, v_locked from public.form_fields f where f.id = new.field_id;
  end if;
  if v_locked then
    raise exception 'The app needs this for every type' using errcode = '22023';
  end if;
  if not exists (select 1 from public.record_types t where t.id = new.type_id and t.entity = v_entity) then
    raise exception 'That type belongs to a different kind of record' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger c_guard before insert on public.form_section_types for each row execute function app.guard_form_type();
create trigger c_guard before insert on public.form_field_types for each row execute function app.guard_form_type();

create function app.guard_number_series() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user = 'authenticated' and new.next_value < old.next_value then
    raise exception 'The next number cannot go back, because numbers would repeat' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger c_guard before update on public.number_series for each row execute function app.guard_number_series();

-- Gives the next number. The row stays locked until the record is saved, so two people never get the same one.
create function app.next_number(p_org uuid, p_key text, p_branch uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare
  s public.number_series;
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_month int; v_year int; v_fy text; n bigint;
begin
  select * into s from public.number_series where organization_id = p_org and key = p_key for update;
  if not found then raise exception 'Numbering is not set up for: %', p_key using errcode = '22023'; end if;
  select financial_year_start_month into v_month from public.organization_details where organization_id = p_org;
  v_year := extract(year from v_today)::int - case when extract(month from v_today) < coalesce(v_month, 4) then 1 else 0 end;
  v_fy := lpad((v_year % 100)::text, 2, '0') || lpad(((v_year + 1) % 100)::text, 2, '0');
  n := case when s.restart_yearly and s.period <> v_fy then 1 else s.next_value end;
  update public.number_series set next_value = n + 1, period = v_fy where organization_id = p_org and key = p_key;
  return replace(replace(replace(s.pattern,
    '{BRANCH}', coalesce((select code from public.branches where id = p_branch and organization_id = p_org), '')),
    '{FY}', v_fy), '{N}', lpad(n::text, greatest(s.digits, length(n::text)), '0'));
end $$;

-- Checks one set of answers against the admin's form. Raises a plain message for the first problem.
--   p_section  null for the first form, or the id of a tab
--   p_core     the whole row as JSON, for fields stored in their own column
--   p_strict   also check that required fields are filled
-- A value that was already saved stays valid, even if the admin later hides it from the list.
create function app.check_form(p_org uuid, p_entity text, p_type uuid, p_section uuid, p_data jsonb, p_core jsonb,
                               p_old_data jsonb, p_old_core jsonb, p_strict boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  f record; v jsonb; v_prev jsonb; t text; v_item text; v_ok boolean; v_bad text; v_keys text[] := '{}';
begin
  if jsonb_typeof(p_data) is distinct from 'object' then
    raise exception 'The form data is not valid' using errcode = '22023';
  end if;
  for f in
    select ff.*, ff.active and s.active
             and (not exists (select 1 from public.form_section_types x where x.section_id = s.id)
                  or exists (select 1 from public.form_section_types x where x.section_id = s.id and x.type_id = p_type))
             and (not exists (select 1 from public.form_field_types x where x.field_id = ff.id)
                  or exists (select 1 from public.form_field_types x where x.field_id = ff.id and x.type_id = p_type)) as shown
      from public.form_fields ff join public.form_sections s on s.id = ff.section_id
     where ff.organization_id = p_org and ff.entity = p_entity
       and case when p_section is null then s.storage = 'main' else s.id = p_section end
     order by s.sort, ff.sort, ff.key
  loop
    if f.core_column is not null then
      v := p_core -> f.core_column; v_prev := p_old_core -> f.core_column;
    else
      v_keys := v_keys || f.key;
      v := p_data -> f.key; v_prev := p_old_data -> f.key;
    end if;

    if v is null or v in ('null'::jsonb, '""'::jsonb, '[]'::jsonb) or (jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '') then
      if f.required and f.shown and p_strict then
        raise exception '% is needed', f.label using errcode = '22023', detail = f.key;
      end if;
      continue;
    end if;
    if v is not distinct from v_prev then continue; end if;

    t := v #>> '{}';
    v_bad := null;
    if f.type in ('number', 'money') then
      if jsonb_typeof(v) <> 'number' then v_bad := 'must be a number';
      elsif f.type = 'money' and (t::numeric < 0 or t::numeric <> round(t::numeric, 2)) then v_bad := 'must be an amount with at most 2 decimals';
      elsif t::numeric < f.min_value then v_bad := 'must be at least ' || f.min_value;
      elsif t::numeric > f.max_value then v_bad := 'must be at most ' || f.max_value;
      end if;
    elsif f.type = 'yes_no' then
      if jsonb_typeof(v) <> 'boolean' then v_bad := 'must be yes or no'; end if;
    elsif f.type = 'multi_choice' then
      if jsonb_typeof(v) <> 'array' then v_bad := 'must be a list of choices';
      else
        for v_item in select jsonb_array_elements_text(v) loop
          if not exists (select 1 from public.lookup_values l where l.list_id = f.list_id and l.key = v_item
                          and (l.active or coalesce(v_prev ? v_item, false))) then
            v_bad := 'has a choice that is not in the list';
          end if;
        end loop;
      end if;
    elsif jsonb_typeof(v) <> 'string' then
      v_bad := 'is not valid';
    elsif f.type = 'choice' then
      select exists (select 1 from public.lookup_values l where l.list_id = f.list_id and l.active
                        and case when f.core_column is null then l.key = t else l.id::text = t end) into v_ok;
      if not v_ok then v_bad := 'must be a choice from the list'; end if;
    elsif f.type = 'date' then
      if t !~ '^\d{4}-\d{2}-\d{2}$' then v_bad := 'must be a date';
      else
        begin perform t::date; exception when others then v_bad := 'must be a real date'; end;
      end if;
    elsif f.type = 'phone' then
      if t !~ '^\+?[0-9][0-9 ()-]{5,19}$' then v_bad := 'must be a phone number'; end if;
    elsif f.type = 'email' then
      if t !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(t) > 254 then v_bad := 'must be an email address'; end if;
    elsif f.type = 'last4' then
      if t !~ '^\d{4}$' then v_bad := 'must be only the last 4 digits'; end if;
    elsif f.type = 'file' then
      if not exists (select 1 from public.files x where x.id::text = t and x.organization_id = p_org and x.status = 'ready') then v_bad := 'has a file that was not found'; end if;
    elsif f.type = 'branch' then
      if not exists (select 1 from public.branches x where x.id::text = t and x.organization_id = p_org and x.active) then v_bad := 'must be an active branch'; end if;
    elsif f.type = 'staff' then
      if not exists (select 1 from public.organization_members x where x.id::text = t and x.organization_id = p_org and x.status = 'active') then v_bad := 'must be an active user'; end if;
    elsif length(t) > (case when f.type = 'long_text' then 5000 else 500 end) then
      v_bad := 'is too long';
    end if;
    if v_bad is not null then
      raise exception '% %', f.label, v_bad using errcode = '22023', detail = f.key;
    end if;
  end loop;

  select k into v_item from jsonb_object_keys(p_data) k where k <> all (v_keys) limit 1;
  if found then raise exception 'There is no field called "%"', v_item using errcode = '22023'; end if;
end $$;

-- Adds a starting set-up to an NGO. Safe to run again: it adds what is missing and never changes the admin's choices.
create function app.apply_template(p_org uuid, p_content jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare l jsonb; x jsonb; y jsonb; v_id uuid; v_field uuid; i int; j int;
begin
  for l in select jsonb_array_elements(p_content -> 'lists') loop
    insert into public.lookup_lists (organization_id, key, name, name_hi, behaviours, is_system)
    values (p_org, l ->> 'key', l ->> 'name', l ->> 'name_hi',
            coalesce((select array_agg(b) from jsonb_array_elements_text(l -> 'behaviours') b), '{}'), true)
    on conflict (organization_id, key) do nothing returning id into v_id;
    if v_id is null then continue; end if;
    for x, i in select * from jsonb_array_elements(l -> 'values') with ordinality loop
      insert into public.lookup_values (organization_id, list_id, key, label, label_hi, behaviour, sort)
      values (p_org, v_id, x ->> 'key', x ->> 'label', x ->> 'label_hi', x ->> 'behaviour', i * 10);
    end loop;
  end loop;

  for x, i in select * from jsonb_array_elements(p_content -> 'types') with ordinality loop
    insert into public.record_types (organization_id, entity, key, name, name_hi, counts_as, sort)
    values (p_org, x ->> 'entity', x ->> 'key', x ->> 'name', x ->> 'name_hi', x ->> 'counts_as', i * 10)
    on conflict do nothing;
  end loop;

  for x, i in select * from jsonb_array_elements(p_content -> 'sections') with ordinality loop
    v_id := null;
    insert into public.form_sections (organization_id, entity, key, name, name_hi, storage, is_private, sort)
    values (p_org, x ->> 'entity', x ->> 'key', x ->> 'name', x ->> 'name_hi', x ->> 'storage', coalesce((x ->> 'private')::boolean, false), i * 10)
    on conflict (organization_id, entity, key) do nothing returning id into v_id;
    if v_id is not null then
      insert into public.form_section_types (organization_id, section_id, type_id)
        select p_org, v_id, t.id from public.record_types t
         where t.organization_id = p_org and t.entity = x ->> 'entity' and x -> 'types' ? t.key;
    else
      select id into v_id from public.form_sections where organization_id = p_org and entity = x ->> 'entity' and key = x ->> 'key';
    end if;
    for y, j in select * from jsonb_array_elements(x -> 'fields') with ordinality loop
      v_field := null;
      insert into public.form_fields (organization_id, entity, section_id, key, label, label_hi, help, type, list_id,
                                      required, searchable, show_in_list, sort, core_column, locked)
      values (p_org, x ->> 'entity', v_id, y ->> 'key', y ->> 'label', y ->> 'label_hi', y ->> 'help', y ->> 'type',
              (select id from public.lookup_lists where organization_id = p_org and key = y ->> 'list'),
              coalesce((y ->> 'required')::boolean, false), coalesce((y ->> 'searchable')::boolean, false),
              coalesce((y ->> 'show_in_list')::boolean, false), j * 10, y ->> 'core', coalesce((y ->> 'locked')::boolean, false))
      on conflict (organization_id, entity, key) do nothing returning id into v_field;
      if v_field is not null then
        insert into public.form_field_types (organization_id, field_id, type_id)
          select p_org, v_field, t.id from public.record_types t
           where t.organization_id = p_org and t.entity = x ->> 'entity' and y -> 'types' ? t.key;
      end if;
    end loop;
  end loop;

  insert into public.number_series (organization_id, key, name, pattern, digits, restart_yearly)
    select p_org, n ->> 'key', n ->> 'name', n ->> 'pattern', (n ->> 'digits')::smallint, (n ->> 'restart_yearly')::boolean
      from jsonb_array_elements(p_content -> 'numbers') n
  on conflict do nothing;

  for x in select jsonb_array_elements(p_content -> 'roles') loop
    insert into public.roles (organization_id, key, name, description)
    values (p_org, x ->> 'key', x ->> 'name', x ->> 'description') on conflict do nothing;
    insert into public.role_permissions (organization_id, role_id, permission)
      select p_org, r.id, p.value from public.roles r, jsonb_array_elements_text(x -> 'permissions') p
       where r.organization_id = p_org and r.key = x ->> 'key'
    on conflict do nothing;
  end loop;
end $$;

-- Creates an NGO. The person who calls it becomes its full-access admin.
create function public.create_organization(p_name text, p_short_name text, p_slug text, p_template text default 'standard') returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_org uuid; v_role uuid; v_member uuid; v_branch uuid;
begin
  if not exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) then
    raise exception 'Confirm your email address first' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtext('create_organization'), hashtext(auth.uid()::text));
  if (select count(*) from public.organizations where created_by = auth.uid()) >= 3 then
    raise exception 'You have already created 3 organisations' using errcode = '22023';
  end if;
  if not exists (select 1 from public.setup_templates where template = p_template) then
    raise exception 'That starting set-up does not exist' using errcode = '22023';
  end if;
  insert into public.organizations (name, short_name, slug) values (btrim(p_name), btrim(p_short_name), lower(btrim(p_slug))) returning id into v_org;
  insert into public.organization_details (organization_id) values (v_org);
  insert into public.organization_modules (organization_id, module) select v_org, key from public.modules;
  insert into public.roles (organization_id, key, name, description, full_access)
    values (v_org, 'admin', 'Admin', 'Full access to everything', true) returning id into v_role;
  insert into public.branches (organization_id, name, code) values (v_org, 'Head Office', 'HO') returning id into v_branch;
  insert into public.departments (organization_id, name) values (v_org, 'General');
  insert into public.organization_members (organization_id, user_id, role_id, all_branches, main_branch_id)
    values (v_org, auth.uid(), v_role, true, v_branch) returning id into v_member;
  insert into public.member_modules (organization_id, member_id, module) select v_org, v_member, key from public.modules;
  perform app.apply_template(v_org, t.content)
     from (select content from public.setup_templates where template = p_template order by sort, part) t;
  return v_org;
end $$;
revoke all on function public.create_organization(text, text, text, text) from public, anon;
grant execute on function public.create_organization(text, text, text, text) to authenticated;

-- ---------- rules: everyone in the NGO reads the set-up, only people with 'admin.parameters' change it ----------
create policy read on public.entities for select to authenticated using (true);
grant select on public.entities to authenticated;

do $$
declare t text;
begin
  foreach t in array array['record_types', 'lookup_lists', 'lookup_values', 'form_sections', 'form_fields', 'form_section_types', 'form_field_types', 'number_series'] loop
    execute format('create policy read on public.%I for select to authenticated using (organization_id in (select app.my_orgs()))', t);
    execute format('create policy add on public.%I for insert to authenticated with check (organization_id in (select app.orgs_can(''admin.parameters'')))', t);
    execute format('create policy edit on public.%I for update to authenticated using (organization_id in (select app.orgs_can(''admin.parameters''))) with check (organization_id in (select app.orgs_can(''admin.parameters'')))', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  foreach t in array array['form_section_types', 'form_field_types'] loop
    execute format('create policy remove on public.%I for delete to authenticated using (organization_id in (select app.orgs_can(''admin.parameters'')))', t);
    execute format('grant insert, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Nothing is deleted: an unused type, value or field is switched off, so old records still make sense.
grant insert (organization_id, entity, name, name_hi, counts_as, sort), update (name, name_hi, counts_as, sort, active) on public.record_types to authenticated;
grant insert (organization_id, name, name_hi), update (name, name_hi) on public.lookup_lists to authenticated;
grant insert (organization_id, list_id, label, label_hi, code, parent_id, behaviour, color, sort), update (label, label_hi, code, parent_id, color, sort, active) on public.lookup_values to authenticated;
grant insert (organization_id, entity, name, name_hi, storage, is_private, sort), update (name, name_hi, is_private, sort, active) on public.form_sections to authenticated;
grant insert (organization_id, entity, section_id, label, label_hi, help, type, list_id, min_value, max_value, required, searchable, show_in_list, sort),
  update (section_id, label, label_hi, help, min_value, max_value, required, searchable, show_in_list, sort, active) on public.form_fields to authenticated;
grant update (pattern, digits, restart_yearly, next_value) on public.number_series to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'base', 10, '{}');

revoke all on function app.guard_lookup_value(), app.guard_section(), app.guard_field(), app.guard_form_type(), app.guard_number_series(),
  app.next_number(uuid, text, uuid), app.check_form(uuid, text, uuid, uuid, jsonb, jsonb, jsonb, jsonb, boolean),
  app.apply_template(uuid, jsonb) from public;
