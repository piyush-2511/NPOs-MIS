-- ImpactOS 0006: uploaded files, messages to people, and Excel imports.

-- The file itself is in Cloudflare R2. Other records point to a row here.
create table public.files (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  storage_key text not null unique,
  name text not null check (char_length(name) between 1 and 255),
  mime text not null,
  size_bytes bigint not null check (size_bytes between 1 and 104857600),
  -- pending: upload started. ready: the server has checked it. trash: waiting to be removed.
  status text not null default 'pending' check (status in ('pending', 'ready', 'trash')),
  uploaded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id)
);
create index files_org_status on public.files (organization_id, status);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  emailed_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user on public.notifications (user_id, created_at desc);

create table public.import_jobs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  entity text not null references public.entities (key),
  file_id uuid,
  started_by uuid references public.profiles (id) on delete set null,
  status text not null default 'checking' check (status in ('checking', 'ready', 'saving', 'done', 'failed', 'undone')),
  column_map jsonb not null default '{}',
  total_rows int not null default 0,
  saved_rows int not null default 0,
  errors jsonb not null default '[]',
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, file_id) references public.files (organization_id, id)
);

call app.standard_table('public.files');
call app.standard_table('public.notifications', 'none');
call app.standard_table('public.import_jobs', 'none');

-- The server writes all three. A person sees the files they uploaded themselves. Any other file is opened through
-- the server, which first checks that the person may see the record it belongs to.
create policy read on public.files for select to authenticated
  using (uploaded_by = (select auth.uid()) and organization_id in (select app.my_orgs()));
grant select on public.files to authenticated;

create policy read on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy mark_read on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant select, update (read_at) on public.notifications to authenticated;

create policy read on public.import_jobs for select to authenticated
  using (started_by = (select auth.uid()) and organization_id in (select app.my_orgs()));
grant select on public.import_jobs to authenticated;
