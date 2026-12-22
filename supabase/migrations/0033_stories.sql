-- ImpactOS 0033: impact stories, case studies and campaigns, and the counts of the Marketing dashboard.

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  -- Behaves as a story, or as a campaign, which also has a plan.
  kind_id uuid not null,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  language_id uuid not null,
  -- Behaves as draft, ready or published.
  status_id uuid not null,
  program_id uuid,
  summary text check (char_length(summary) <= 1000),
  story_text text check (char_length(story_text) <= 20000),
  published_link text check (published_link ~ '^https?://' and char_length(published_link) <= 500),
  goal text check (char_length(goal) <= 300),
  audience text check (char_length(audience) <= 1000),
  key_messages text check (char_length(key_messages) <= 2000),
  channels uuid[] not null default '{}' check (cardinality(channels) <= 20),
  timeline text check (char_length(timeline) <= 300),
  hashtags text check (char_length(hashtags) <= 500),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, kind_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, language_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, status_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, program_id) references public.programs (organization_id, id)
);
create index stories_changed on public.stories (organization_id, updated_at desc);

create table public.story_themes (
  story_id uuid not null,
  theme_id uuid not null,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  primary key (story_id, theme_id),
  foreign key (organization_id, story_id) references public.stories (organization_id, id) on delete cascade,
  foreign key (organization_id, theme_id) references public.lookup_values (organization_id, id)
);
create table public.story_photos (
  story_id uuid not null,
  photo_id uuid not null,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  sort smallint not null default 1,
  primary key (story_id, photo_id),
  foreign key (organization_id, story_id) references public.stories (organization_id, id) on delete cascade,
  foreign key (organization_id, photo_id) references public.photos (organization_id, id)
);
create index story_photos_photo on public.story_photos (photo_id);
call app.standard_table('public.stories');
call app.standard_table('public.story_themes', 'none');
call app.standard_table('public.story_photos', 'none');

create function app.check_story() returns trigger
language plpgsql security definer set search_path = '' as $$
declare j jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end; c record;
begin
  for c in select * from (values ('kind_id', 'story_kind'), ('language_id', 'story_language'), ('status_id', 'story_status')) x (col, list) loop
    if not app.in_list(new.organization_id, (j ->> c.col)::uuid, c.list, j -> c.col is distinct from o -> c.col) then
      raise exception 'Choose from the list' using hint = 'listChoice', detail = c.col;
    end if;
  end loop;
  if exists (select 1 from unnest(new.channels) x where not app.in_list(new.organization_id, x, 'platform', false)) then
    raise exception 'Choose from the list' using hint = 'listChoice', detail = 'channels';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.stories for each row execute function app.check_story();
create function app.check_story_theme() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not app.in_list(new.organization_id, new.theme_id, 'problem_theme', false) then raise exception 'Choose from the list' using hint = 'listChoice', detail = 'themes'; end if;
  return new;
end $$;
create trigger c_check before insert on public.story_themes for each row execute function app.check_story_theme();
create trigger c_check before insert or update on public.story_photos for each row execute function app.check_photo_use();

create or replace function app.photo_unusable() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- What is already published stays on record, and the pages show a warning there.
  delete from public.content_post_photos x using public.content_posts c where x.photo_id = new.id and c.id = x.post_id and app.behaviour(c.status_id) <> 'published';
  delete from public.story_photos x using public.stories c where x.photo_id = new.id and c.id = x.story_id and app.behaviour(c.status_id) <> 'published';
  return null;
end $$;

-- Replaces the photos and themes of a story. All or none.
create function public.set_story_parts(p_story uuid, p_photos uuid[], p_themes uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.stories where id = p_story;
  if not found then raise exception 'No such story' using errcode = 'P0002'; end if;
  if cardinality(p_photos) > 20 then raise exception 'At most 20 photos' using hint = 'photosMany'; end if;
  delete from public.story_photos where story_id = p_story and photo_id <> all (p_photos);
  insert into public.story_photos (organization_id, story_id, photo_id, sort) select v_org, p_story, x.id, min(x.n) from unnest(p_photos) with ordinality x (id, n)
     where not exists (select 1 from public.story_photos e where e.story_id = p_story and e.photo_id = x.id) group by x.id;
  delete from public.story_themes where story_id = p_story and theme_id <> all (p_themes);
  insert into public.story_themes (organization_id, story_id, theme_id) select distinct v_org, p_story, x from unnest(p_themes) x on conflict do nothing;
end $$;

create policy read on public.stories for select to authenticated using (organization_id in (select app.orgs_can('marketing.content.view')));
create policy add on public.stories for insert to authenticated with check (organization_id in (select app.orgs_can('marketing.content.edit')));
create policy edit on public.stories for update to authenticated
  using (organization_id in (select app.orgs_can('marketing.content.edit'))) with check (organization_id in (select app.orgs_can('marketing.content.edit')));
create policy remove on public.stories for delete to authenticated
  using (organization_id in (select app.orgs_can('marketing.content.edit')) and exists (select 1 from public.lookup_values v where v.id = status_id and v.behaviour <> 'published'));
grant select, delete, insert (organization_id, kind_id, title, language_id, status_id, program_id, summary, story_text, published_link, goal, audience, key_messages, channels, timeline, hashtags),
  update (kind_id, title, language_id, status_id, program_id, summary, story_text, published_link, goal, audience, key_messages, channels, timeline, hashtags) on public.stories to authenticated;
do $$
declare t text;
begin
  foreach t in array array['story_themes', 'story_photos'] loop
    execute format('create policy read on public.%I for select to authenticated using (exists (select 1 from public.stories s where s.id = story_id))', t);
    execute format('create policy add on public.%I for insert to authenticated with check (organization_id in (select app.orgs_can(''marketing.content.edit'')) and exists (select 1 from public.stories s where s.id = story_id))', t);
    execute format('create policy remove on public.%I for delete to authenticated using (organization_id in (select app.orgs_can(''marketing.content.edit'')))', t);
    execute format('grant select, insert, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Numbers of the dashboard. Each person gets the counts of what they may see.
create function public.marketing_numbers(p_org uuid) returns table (key text, n bigint)
language sql stable security invoker set search_path = '' as $$
  select 'waiting', count(*) from public.photos where organization_id = p_org and status = 'waiting'
  union all select 'approved', count(*) from public.photos where organization_id = p_org and status = 'approved'
  union all select 'month', count(*) from public.photos p join public.field_reports r on r.id = p.report_id
    where p.organization_id = p_org and p.status in ('waiting', 'approved') and r.event_on >= date_trunc('month', app.today())::date
  union all select 'notUsable', count(*) from public.photos where organization_id = p_org and status = 'approved' and not usable
  union all select 'posts', count(*) from public.content_posts where organization_id = p_org
    and publish_on >= date_trunc('month', app.today())::date and publish_on < (date_trunc('month', app.today()) + interval '1 month')::date
  union all select 'stories', count(*) from public.stories s join public.lookup_values v on v.id = s.status_id where s.organization_id = p_org and v.behaviour <> 'published' $$;

revoke all on function app.check_story(), app.check_story_theme() from public;
revoke all on function public.set_story_parts(uuid, uuid[], uuid[]), public.marketing_numbers(uuid) from public, anon;
grant execute on function public.set_story_parts(uuid, uuid[], uuid[]), public.marketing_numbers(uuid) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'stories', 170, $json${
  "lists": [
    {"key":"story_kind","name":"Story Kind","name_hi":"कहानी का प्रकार","behaviours":["story","campaign"],"values":[{"key":"impact_story","label":"Impact story","label_hi":"असर की कहानी","behaviour":"story"},{"key":"case_study","label":"Case study","label_hi":"केस स्टडी","behaviour":"story"},
      {"key":"campaign","label":"Campaign","label_hi":"अभियान","behaviour":"campaign"}]},
    {"key":"story_language","name":"Story Language","name_hi":"कहानी की भाषा","values":[{"key":"hindi","label":"Hindi","label_hi":"हिन्दी"},{"key":"english","label":"English","label_hi":"अंग्रेज़ी"}]},
    {"key":"story_status","name":"Story Status","name_hi":"कहानी की स्थिति","behaviours":["draft","ready","published"],"values":[{"key":"idea","label":"Idea","label_hi":"विचार","behaviour":"draft"},{"key":"draft","label":"Draft","label_hi":"मसौदा","behaviour":"draft"},
      {"key":"ready","label":"Ready","label_hi":"तैयार","behaviour":"ready"},{"key":"published","label":"Published","label_hi":"प्रकाशित","behaviour":"published"}]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'stories';
