-- ImpactOS 0002: NGOs, people who can sign in, and the history of changes.

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 160),
  short_name text not null check (char_length(btrim(short_name)) between 1 and 40),
  -- The web address: slug.theimpactos.in
  slug text not null unique check (
    slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'
    and slug not in ('www', 'app', 'auth', 'api', 'admin', 'console', 'mail', 'help', 'support', 'status', 'static', 'files', 'staging')),
  status text not null default 'active' check (status in ('active', 'suspended', 'closed')),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid
);

create table public.organization_details (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  head_name text,
  financial_year_start_month smallint not null default 4 check (financial_year_start_month between 1 and 12),
  pan text check (pan ~ '^[A-Z]{5}[0-9]{4}[A-Z]$'),
  reg_80g_number text,
  reg_80g_valid_until date,
  reg_80g_details text,
  fcra_details text,
  mission text,
  about text,
  address_1 text, address_2 text, address_3 text,
  city text, district text, state text, country text not null default 'India', pin_code text,
  website text, contact_person text, phone text, fax text, email text,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 120),
  phone text,
  locale text not null default 'en' check (locale in ('en', 'hi')),
  must_change_password boolean not null default false,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid
);

create table public.audit_log (
  id bigint generated always as identity primary key,
  organization_id uuid,
  user_id uuid,
  action text not null,
  table_name text not null,
  record_id uuid,
  changes jsonb,
  at timestamptz not null default now()
);
create index audit_log_org_at on public.audit_log (organization_id, at desc);
create index audit_log_record on public.audit_log (table_name, record_id);

-- Written only by the server.
create table public.sign_in_events (
  id bigint generated always as identity primary key,
  organization_id uuid references public.organizations (id) on delete set null,
  user_id uuid,
  event text not null check (event in ('signed_in', 'failed', 'signed_out', 'password_changed', 'invited', 'joined')),
  ip inet,
  user_agent text,
  at timestamptz not null default now()
);
create index sign_in_events_org_at on public.sign_in_events (organization_id, at desc);

call app.standard_table('public.organizations');
call app.standard_table('public.organization_details');
call app.standard_table('public.profiles', 'none');
call app.standard_table('public.audit_log', 'none');
call app.standard_table('public.sign_in_events', 'none');

-- Nobody can rewrite history through the API, including our own server code.
revoke update, delete, truncate on public.audit_log from service_role;

-- Every new login gets a profile.
create function app.new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
                                nullif(split_part(new.email, '@', 1), ''), 'New user'), 120))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger impactos_new_user after insert on auth.users for each row execute function app.new_user();

revoke all on function app.new_user() from public;
