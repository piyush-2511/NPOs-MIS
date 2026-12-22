-- ImpactOS 0030: field reports and their photos.
--
-- The safety rule of this module: a photo may be used outside (in a post, a story or on Home) only when it is
--   approved, and the people in it agreed, and it shows no children.
-- That is the column "usable". It is worked out by the database, and every use of a photo is checked against it.

insert into public.permissions values
  ('marketing.photo.upload', 'marketing', 'Upload photos and see their own uploads', 10),
  ('marketing.photo.view', 'marketing', 'See the photo gallery', 11),
  ('marketing.photo.review', 'marketing', 'Approve and reject photos', 12),
  ('marketing.photo.edit', 'marketing', 'Change photo details and move photos to the trash', 13),
  ('marketing.photo.download', 'marketing', 'Download photos as folders', 14),
  ('marketing.home', 'marketing', 'Choose the photos on Home', 15),
  ('marketing.content.view', 'marketing', 'See the calendar, stories and campaigns', 20),
  ('marketing.content.edit', 'marketing', 'Plan posts and write stories', 21),
  ('marketing.storage', 'marketing', 'Manage storage and delete photos for good', 30);

create table public.field_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  -- Made on the phone, so sending the same report twice makes one.
  client_key uuid not null,
  program_id uuid not null,
  place_id uuid,
  -- For an NGO without a list of places, or a spot inside a village.
  place_name text check (char_length(btrim(place_name)) between 1 and 160),
  activity_type_id uuid not null,
  event_on date not null,
  taken_by text check (char_length(taken_by) <= 120),
  what_happened text not null check (char_length(btrim(what_happened)) between 5 and 2000),
  problem text check (char_length(problem) <= 2000),
  who_affected text check (char_length(who_affected) <= 2000),
  result text check (char_length(result) <= 2000),
  beneficiaries_count int check (beneficiaries_count between 0 and 10000000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (num_nonnulls(place_id, place_name) >= 1),
  unique (organization_id, id),
  unique (organization_id, client_key),
  foreign key (organization_id, program_id) references public.programs (organization_id, id),
  foreign key (organization_id, place_id) references public.places (organization_id, id),
  foreign key (organization_id, activity_type_id) references public.lookup_values (organization_id, id)
);
create index field_reports_program on public.field_reports (program_id, event_on desc);
create index field_reports_date on public.field_reports (organization_id, event_on desc);

create table public.field_report_themes (
  report_id uuid not null,
  theme_id uuid not null,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  primary key (report_id, theme_id),
  foreign key (organization_id, report_id) references public.field_reports (organization_id, id) on delete cascade,
  foreign key (organization_id, theme_id) references public.lookup_values (organization_id, id)
);

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  client_key uuid not null,
  report_id uuid not null,
  -- The photo and its small copy. Both are empty once the files are deleted for good.
  file_id uuid,
  thumb_file_id uuid,
  -- Of the original on the phone, to notice a photo that is already here.
  hash text check (hash ~ '^[0-9a-f]{64}$'),
  size_bytes bigint not null default 0,
  consent text not null check (consent in ('yes', 'no', 'unknown')),
  children boolean not null,
  rating smallint check (rating between 1 and 5),
  note text check (char_length(note) <= 500),
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'rejected', 'trash', 'deleted')),
  usable boolean not null generated always as (status = 'approved' and consent = 'yes' and not children) stored,
  reviewed_by uuid,
  reviewed_at timestamptz,
  reject_reason text check (char_length(reject_reason) <= 500),
  trashed_at timestamptz,
  home_title text check (char_length(btrim(home_title)) between 2 and 120),
  home_since timestamptz,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check ((file_id is null) = (thumb_file_id is null)),
  check (file_id is not null or status in ('rejected', 'deleted')),
  check ((status = 'trash') = (trashed_at is not null)),
  check ((home_title is null) = (home_since is null)),
  -- The rule again, for Home.
  check (home_since is null or (status = 'approved' and consent = 'yes' and not children)),
  unique (organization_id, id),
  unique (organization_id, client_key),
  foreign key (organization_id, report_id) references public.field_reports (organization_id, id),
  foreign key (organization_id, file_id) references public.files (organization_id, id),
  foreign key (organization_id, thumb_file_id) references public.files (organization_id, id)
);
create index photos_status on public.photos (organization_id, status, created_at desc);
create index photos_report on public.photos (report_id);
create unique index photos_file on public.photos (file_id) where file_id is not null;
create unique index photos_thumb on public.photos (thumb_file_id) where thumb_file_id is not null;
create unique index photos_hash on public.photos (organization_id, hash) where status in ('waiting', 'approved', 'trash');
create index photos_home on public.photos (organization_id, home_since) where home_since is not null;

-- Beneficiaries who can be recognised. If one withdraws the consent to use photos, their photos can no longer be used.
create table public.photo_people (
  photo_id uuid not null,
  beneficiary_id uuid not null,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  primary key (photo_id, beneficiary_id),
  foreign key (organization_id, photo_id) references public.photos (organization_id, id) on delete cascade,
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade
);
create index photo_people_beneficiary on public.photo_people (beneficiary_id);

call app.standard_table('public.field_reports');
call app.standard_table('public.field_report_themes', 'none');
call app.standard_table('public.photos');
call app.standard_table('public.photo_people');
create trigger b_lock before update on public.field_reports for each row execute function app.lock_columns('client_key');
create trigger b_lock before update on public.photos for each row execute function app.lock_columns('client_key', 'report_id', 'hash');

create function app.check_field_report() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.field_reports;
begin
  if tg_op = 'UPDATE' then o := old; end if;
  if not app.in_list(new.organization_id, new.activity_type_id, 'photo_activity', new.activity_type_id is distinct from o.activity_type_id) then
    raise exception 'Choose from the list' using hint = 'listChoice', detail = 'activity_type_id';
  end if;
  if new.event_on is distinct from o.event_on and new.event_on > app.today() then
    raise exception 'The date is in the future' using hint = 'dateFuture', detail = 'event_on';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.field_reports for each row execute function app.check_field_report();

create function app.check_report_theme() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not app.in_list(new.organization_id, new.theme_id, 'problem_theme') then raise exception 'Choose from the list' using hint = 'listChoice', detail = 'themes'; end if;
  perform 1 from public.field_reports where id = new.report_id for update;
  if (select count(*) from public.field_report_themes where report_id = new.report_id) >= 3 then
    raise exception 'At most three themes' using hint = 'themesMany', detail = 'themes';
  end if;
  return new;
end $$;
create trigger c_check before insert on public.field_report_themes for each row execute function app.check_report_theme();

create function app.check_photo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      if not exists (select 1 from public.field_reports r where r.id = new.report_id and r.created_by = auth.uid()) then
        raise exception 'Add photos to your own report' using errcode = '42501';
      end if;
      if not app.is_my_file(new.organization_id, new.file_id) or not app.is_my_file(new.organization_id, new.thumb_file_id) then
        raise exception 'Upload the photo again' using hint = 'fileMissing';
      end if;
    end if;
    if (select count(*) from public.files f where f.id in (new.file_id, new.thumb_file_id) and f.mime like 'image/%') <> 2 then
      raise exception 'That is not a photo' using hint = 'fileMissing';
    end if;
    new.status := 'waiting';
    new.size_bytes := (select sum(f.size_bytes) from public.files f where f.id in (new.file_id, new.thumb_file_id));
  end if;
  -- A photo that may no longer be used leaves Home by itself.
  if not (new.status = 'approved' and new.consent = 'yes' and not new.children) then new.home_since := null; new.home_title := null; end if;
  return new;
end $$;
create trigger c_check before insert or update on public.photos for each row execute function app.check_photo();

-- ---------- consent of beneficiaries ----------
create function app.said_no(p_beneficiary uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.beneficiary_consents c where c.beneficiary_id = p_beneficiary and c.purpose = 'use_photos' and c.withdrawn_on is not null)
     and not exists (select 1 from public.beneficiary_consents c where c.beneficiary_id = p_beneficiary and c.purpose = 'use_photos' and c.withdrawn_on is null) $$;

create function app.consent_withdrawn() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if app.said_no(new.beneficiary_id) then
    update public.photos p set consent = 'no' from public.photo_people x where x.beneficiary_id = new.beneficiary_id and p.id = x.photo_id and p.consent <> 'no';
  end if;
  return null;
end $$;
create trigger d_photos after update of withdrawn_on on public.beneficiary_consents for each row
  when (new.purpose = 'use_photos' and new.withdrawn_on is not null) execute function app.consent_withdrawn();

create function app.photo_person_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if app.said_no(new.beneficiary_id) then update public.photos set consent = 'no' where id = new.photo_id and consent <> 'no'; end if;
  return null;
end $$;
create trigger d_consent after insert on public.photo_people for each row execute function app.photo_person_added();

-- Consent cannot be put back to "yes" while a person in the photo has said no.
create function app.guard_photo_consent() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.consent = 'yes' and old.consent <> 'yes' and exists (select 1 from public.photo_people x where x.photo_id = new.id and app.said_no(x.beneficiary_id)) then
    raise exception 'A person in this photo withdrew the consent' using hint = 'consentWithdrawn', detail = 'consent';
  end if;
  return new;
end $$;
create trigger c_consent before update of consent on public.photos for each row execute function app.guard_photo_consent();

-- ---------- review and trash ----------
-- All chosen photos or none. A rejected photo keeps its reason; the server then deletes its files.
create function public.review_photos(p_org uuid, p_ids uuid[], p_approve boolean, p_reason text default null) returns int
language plpgsql security definer set search_path = '' as $$
declare v_ids uuid[]; v_count int; v_reason text := nullif(btrim(p_reason), '');
begin
  if p_org not in (select app.orgs_can('marketing.photo.review')) then raise exception 'You cannot review photos' using errcode = '42501'; end if;
  if not p_approve and coalesce(char_length(v_reason), 0) < 3 then raise exception 'Say why' using hint = 'reasonNeeded'; end if;
  select array_agg(distinct x) into v_ids from unnest(p_ids) x;
  perform 1 from public.photos where id = any (v_ids) order by id for update;
  select count(*) into v_count from public.photos where id = any (v_ids) and organization_id = p_org and status = 'waiting';
  if v_count = 0 or v_count <> cardinality(v_ids) then raise exception 'A photo was reviewed already' using hint = 'photosChanged'; end if;
  update public.photos set status = case when p_approve then 'approved' else 'rejected' end, reviewed_by = auth.uid(), reviewed_at = now(),
    reject_reason = case when p_approve then null else left(v_reason, 500) end where id = any (v_ids);
  return v_count;
end $$;

create function public.trash_photos(p_org uuid, p_ids uuid[], p_trash boolean) returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int;
begin
  if p_org not in (select app.orgs_can('marketing.photo.edit')) then raise exception 'You cannot change photos' using errcode = '42501'; end if;
  update public.photos set status = case when p_trash then 'trash' else 'approved' end, trashed_at = case when p_trash then now() end
   where id = any (p_ids) and organization_id = p_org and status = case when p_trash then 'approved' else 'trash' end;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- An empty title takes the photo off Home.
create function public.photo_on_home(p_photo uuid, p_title text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.photos; v_title text := nullif(btrim(p_title), '');
begin
  select * into p from public.photos where id = p_photo for update;
  if not found or not app.can(p.organization_id, 'marketing.home') then raise exception 'You cannot change Home' using errcode = '42501'; end if;
  if v_title is not null and not p.usable then raise exception 'This photo may not be used' using hint = 'photoNotUsable'; end if;
  if v_title is not null and p.home_since is null and (select count(*) from public.photos where organization_id = p.organization_id and home_since is not null) >= 10 then
    raise exception 'Home has 10 photos' using hint = 'homeFull';
  end if;
  update public.photos set home_title = v_title, home_since = case when v_title is null then null else coalesce(home_since, now()) end where id = p.id;
end $$;

-- Is this exact photo already here? Answers only yes or no, also about photos the person may not see.
create function public.known_photos(p_org uuid, p_hashes text[]) returns setof text
language sql stable security definer set search_path = '' as $$
  select distinct p.hash from public.photos p where p.organization_id = p_org and p.hash = any (p_hashes) and p.status in ('waiting', 'approved', 'trash')
     and p_org in (select app.orgs_can('marketing.photo.upload')) $$;

-- ---------- rules ----------
-- Everyone in the NGO sees the photos on Home. Program staff also see approved photos, on the page of a program.
create policy read on public.photos for select to authenticated using (
  (created_by = (select auth.uid()) and organization_id in (select app.my_orgs()))
  or (home_since is not null and organization_id in (select app.my_orgs()))
  or (status = 'approved' and (organization_id in (select app.orgs_can('marketing.photo.view')) or organization_id in (select app.orgs_can('program.program.view'))))
  or (status in ('waiting', 'approved', 'rejected') and organization_id in (select app.orgs_can('marketing.photo.review')))
  or (status in ('approved', 'trash') and (organization_id in (select app.orgs_can('marketing.photo.edit')) or organization_id in (select app.orgs_can('marketing.storage')))));
create policy add on public.photos for insert to authenticated with check (organization_id in (select app.orgs_can('marketing.photo.upload')));
-- The person who sent a photo may still correct it until it is reviewed.
create policy edit on public.photos for update to authenticated
  using ((status in ('waiting', 'approved') and organization_id in (select app.orgs_can('marketing.photo.edit')))
         or (status = 'waiting' and created_by = (select auth.uid()) and organization_id in (select app.orgs_can('marketing.photo.upload'))))
  with check (organization_id in (select app.orgs_can('marketing.photo.edit')) or organization_id in (select app.orgs_can('marketing.photo.upload')));
grant select, insert (organization_id, client_key, report_id, file_id, thumb_file_id, hash, consent, children, rating, note),
  update (consent, children, rating, note) on public.photos to authenticated;

create policy read on public.field_reports for select to authenticated using (
  (created_by = (select auth.uid()) and organization_id in (select app.my_orgs())) or exists (select 1 from public.photos p where p.report_id = field_reports.id));
create policy add on public.field_reports for insert to authenticated with check (organization_id in (select app.orgs_can('marketing.photo.upload')));
create policy edit on public.field_reports for update to authenticated
  using (organization_id in (select app.orgs_can('marketing.photo.edit'))
         or (created_by = (select auth.uid()) and organization_id in (select app.orgs_can('marketing.photo.upload'))
             -- The words of an approved photo may be on Home or in a post, so the uploader can no longer change them.
             and not exists (select 1 from public.photos p where p.report_id = field_reports.id and p.status in ('approved', 'trash'))))
  with check (organization_id in (select app.orgs_can('marketing.photo.edit')) or organization_id in (select app.orgs_can('marketing.photo.upload')));
grant select, insert (organization_id, client_key, program_id, place_id, place_name, activity_type_id, event_on, taken_by, what_happened, problem, who_affected, result, beneficiaries_count),
  update (program_id, place_id, place_name, activity_type_id, event_on, taken_by, what_happened, problem, who_affected, result, beneficiaries_count) on public.field_reports to authenticated;

create policy read on public.field_report_themes for select to authenticated using (exists (select 1 from public.field_reports r where r.id = report_id));
create policy add on public.field_report_themes for insert to authenticated with check (exists (select 1 from public.field_reports r where r.id = report_id
  and (r.organization_id in (select app.orgs_can('marketing.photo.edit')) or (r.created_by = (select auth.uid()) and r.organization_id in (select app.orgs_can('marketing.photo.upload'))))));
create policy remove on public.field_report_themes for delete to authenticated using (exists (select 1 from public.field_reports r where r.id = report_id
  and (r.organization_id in (select app.orgs_can('marketing.photo.edit')) or (r.created_by = (select auth.uid()) and r.organization_id in (select app.orgs_can('marketing.photo.upload'))))));
grant select, insert, delete on public.field_report_themes to authenticated;

create policy read on public.photo_people for select to authenticated
  using (exists (select 1 from public.photos p where p.id = photo_id) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy add on public.photo_people for insert to authenticated with check (organization_id in (select app.orgs_can('marketing.photo.edit'))
  and exists (select 1 from public.photos p where p.id = photo_id) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy remove on public.photo_people for delete to authenticated using (organization_id in (select app.orgs_can('marketing.photo.edit')));
grant select, insert (organization_id, photo_id, beneficiary_id), delete on public.photo_people to authenticated;

create or replace function public.can_open_file(p_file uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.files f where f.id = p_file)
      or exists (select 1 from public.photos p where p.file_id = p_file or p.thumb_file_id = p_file)
      or exists (select 1 from public.finance_entries e where e.file_id = p_file)
      or exists (select 1 from public.expense_claim_bills b where b.file_id = p_file)
      or exists (select 1 from public.beneficiaries b where b.photo_file_id = p_file)
      or exists (select 1 from public.beneficiary_entries e where e.data @? format('$.* ? (@ == "%s")', p_file)::jsonpath)
      or exists (select 1 from public.beneficiary_consents c where c.file_id = p_file)
      or exists (select 1 from public.camps c where c.file_id = p_file)
      or exists (select 1 from public.external_programs x where x.file_id = p_file)
      or exists (select 1 from public.donor_entries e where e.data @? format('$.* ? (@ == "%s")', p_file)::jsonpath) $$;

revoke all on function app.check_field_report(), app.check_report_theme(), app.check_photo(), app.said_no(uuid), app.consent_withdrawn(), app.photo_person_added(), app.guard_photo_consent() from public;
revoke all on function public.review_photos(uuid, uuid[], boolean, text), public.trash_photos(uuid, uuid[], boolean), public.photo_on_home(uuid, text), public.known_photos(uuid, text[]) from public, anon;
grant execute on function public.review_photos(uuid, uuid[], boolean, text), public.trash_photos(uuid, uuid[], boolean), public.photo_on_home(uuid, text), public.known_photos(uuid, text[]) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'photos', 150, $json${
  "lists": [
    {"key":"photo_activity","name":"Photo Activity Type","name_hi":"गतिविधि का प्रकार","values":[{"key":"field_visit","label":"Field visit","label_hi":"क्षेत्र भ्रमण"},{"key":"meeting","label":"Meeting or workshop","label_hi":"बैठक या कार्यशाला"},
      {"key":"training","label":"Training","label_hi":"प्रशिक्षण"},{"key":"awareness","label":"Awareness event","label_hi":"जागरूकता कार्यक्रम"},{"key":"distribution","label":"Distribution","label_hi":"वितरण"},{"key":"construction","label":"Construction work","label_hi":"निर्माण कार्य"}]},
    {"key":"problem_theme","name":"Problem Themes","name_hi":"समस्या के विषय","values":[{"key":"identity","label":"Documents and identity","label_hi":"दस्तावेज़ और पहचान"},{"key":"education","label":"Education","label_hi":"शिक्षा"},
      {"key":"livelihood","label":"Livelihood and self-help groups","label_hi":"आजीविका और स्वयं सहायता समूह"},{"key":"health","label":"Health","label_hi":"स्वास्थ्य"},{"key":"violence","label":"Discrimination and violence","label_hi":"भेदभाव और हिंसा"},
      {"key":"land_housing","label":"Land and housing","label_hi":"ज़मीन और आवास"},{"key":"social_security","label":"Social security schemes","label_hi":"सामाजिक सुरक्षा योजनाएँ"},{"key":"civic","label":"Voting and civic participation","label_hi":"मतदान और नागरिक भागीदारी"},
      {"key":"water_sanitation","label":"Water and sanitation","label_hi":"जल और स्वच्छता"}]}
  ],
  "roles": [
    {"key":"field_worker","name":"Field Worker","permissions":["marketing.photo.upload"]},
    {"key":"program_manager","name":"Program Manager","permissions":["marketing.photo.upload","marketing.photo.view"]},
    {"key":"communications","name":"Communications","description":"Photos, content calendar, stories and campaigns",
     "permissions":["marketing.photo.upload","marketing.photo.view","marketing.photo.review","marketing.photo.edit","marketing.photo.download","marketing.home","marketing.content.view","marketing.content.edit"]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'photos';
