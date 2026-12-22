-- ImpactOS 0031: how much space the files of an NGO use, its limit, and deleting for good.
-- The limit belongs to the plan, so an NGO cannot change it. Photos stay in the trash for some days, then a daily job
-- deletes their files. The rows stay, so reports still know that a photo existed.

create table public.storage_settings (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  limit_bytes bigint not null default 10737418240 check (limit_bytes > 0),
  warn_percent smallint not null default 70 check (warn_percent between 10 and 95),
  -- New photos stop here, so there is still room for bills and papers.
  stop_percent smallint not null default 95 check (stop_percent between 50 and 100),
  trash_days smallint not null default 30 check (trash_days between 7 and 180),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (warn_percent < stop_percent)
);
call app.standard_table('public.storage_settings');
insert into public.storage_settings (organization_id) select id from public.organizations;
create function app.new_storage_settings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.storage_settings (organization_id) values (new.id) on conflict do nothing;
  return null;
end $$;
create trigger e_storage after insert on public.organizations for each row execute function app.new_storage_settings();

create policy read on public.storage_settings for select to authenticated using (organization_id in (select app.my_orgs()));
create policy edit on public.storage_settings for update to authenticated
  using (organization_id in (select app.orgs_can('marketing.storage'))) with check (organization_id in (select app.orgs_can('marketing.storage')));
grant select, update (warn_percent, trash_days) on public.storage_settings to authenticated;

create index files_ready on public.files (organization_id) include (size_bytes) where status = 'ready';

-- Every file of the NGO counts, also bills and papers. Asked by members, and by the server before an upload.
create function public.storage_state(p_org uuid) returns table (used bigint, limit_bytes bigint, warn_percent int, stop_percent int, percent numeric)
language sql stable security definer set search_path = '' as $$
  select u.used, s.limit_bytes, s.warn_percent::int, s.stop_percent::int, round(u.used * 100.0 / s.limit_bytes, 1)
    from public.storage_settings s, lateral (select coalesce(sum(f.size_bytes), 0)::bigint as used from public.files f where f.organization_id = s.organization_id and f.status = 'ready') u
   where s.organization_id = p_org and (auth.uid() is null or p_org in (select app.my_orgs())) $$;

-- Photos by program, for the storage page.
create function public.storage_by_program(p_org uuid) returns table (program_id uuid, name text, bytes bigint, photos bigint)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name, sum(p.size_bytes)::bigint, count(*) from public.photos p join public.field_reports r on r.id = p.report_id join public.programs g on g.id = r.program_id
   where p.organization_id = p_org and p.file_id is not null and p_org in (select app.orgs_can('marketing.storage')) group by g.id, g.name order by 3 desc $$;

-- ---------- deleting for good: only the server may ask ----------
-- Files that can go: of rejected photos, of photos that were in the trash long enough, and uploads that were never sent.
create function public.photo_files_due(p_limit int default 200) returns table (file_id uuid, storage_key text)
language sql stable security definer set search_path = '' as $$
  -- The limit counts photos, so a photo and its small copy always go together.
  select f.id, f.storage_key from (
    select p.file_id, p.thumb_file_id from public.photos p join public.storage_settings s on s.organization_id = p.organization_id
     where p.file_id is not null and (p.status = 'rejected' or (p.status = 'trash' and p.trashed_at < now() - make_interval(days => s.trash_days)))
     order by p.id limit p_limit) p join public.files f on f.id in (p.file_id, p.thumb_file_id)
  union all
  select * from (select f.id, f.storage_key from public.files f where f.storage_key like '%/gallery/%' and f.created_at < now() - interval '2 days'
     and not exists (select 1 from public.photos p where p.file_id = f.id or p.thumb_file_id = f.id) order by f.id limit p_limit) lost $$;

-- "Delete now" for photos in the trash. Marks them so that photo_files_due gives their files next.
create function public.delete_trashed_photos(p_org uuid, p_ids uuid[]) returns table (file_id uuid, storage_key text)
language plpgsql security definer set search_path = '' as $$
begin
  if p_org not in (select app.orgs_can('marketing.storage')) then raise exception 'You cannot delete photos' using errcode = '42501'; end if;
  return query with gone as (
    update public.photos p set trashed_at = timestamptz '2000-01-01' where p.id = any (p_ids) and p.organization_id = p_org and p.status = 'trash' returning p.file_id as a, p.thumb_file_id as b)
  select f.id, f.storage_key from gone join public.files f on f.id in (gone.a, gone.b);
end $$;

-- Called after the bytes are gone from the storage, never before.
create function public.photo_files_gone(p_files uuid[]) returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int; v_files uuid[];
begin
  -- A photo keeps both files or neither, so a photo with only one of them in the list waits for the next time.
  with gone as (
    update public.photos p set file_id = null, thumb_file_id = null, size_bytes = 0, status = case when p.status = 'trash' then 'deleted' else p.status end,
        trashed_at = null, hash = p.hash
     where p.file_id = any (p_files) and p.thumb_file_id = any (p_files) and p.status in ('rejected', 'trash') returning p.id)
  select count(*) into v_count from gone;
  delete from public.files f where f.id = any (p_files) and not exists (select 1 from public.photos p where p.file_id = f.id or p.thumb_file_id = f.id);
  return v_count;
end $$;

revoke all on function app.new_storage_settings() from public;
revoke all on function public.storage_state(uuid), public.storage_by_program(uuid), public.photo_files_due(int), public.delete_trashed_photos(uuid, uuid[]), public.photo_files_gone(uuid[]) from public, anon, authenticated;
grant execute on function public.storage_state(uuid) to authenticated, service_role;
grant execute on function public.storage_by_program(uuid), public.delete_trashed_photos(uuid, uuid[]) to authenticated;
grant execute on function public.photo_files_due(int), public.photo_files_gone(uuid[]) to service_role;
