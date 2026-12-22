-- ImpactOS 0032: the content calendar. Posts are only planned and prepared here; nothing is published from the app.

create table public.content_posts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  publish_on date,
  platform_id uuid not null,
  format_id uuid not null,
  pillar_id uuid,
  goal_id uuid,
  -- Behaves as draft, scheduled or published.
  status_id uuid not null,
  stage_id uuid not null,
  program_id uuid,
  assigned_to uuid,
  day_name text check (char_length(day_name) <= 160),
  brief text check (char_length(brief) <= 4000),
  caption text check (char_length(caption) <= 4000),
  hashtags text check (char_length(hashtags) <= 500),
  call_to_action text check (char_length(call_to_action) <= 300),
  link text check (link ~ '^https?://' and char_length(link) <= 500),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, platform_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, format_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, pillar_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, goal_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, status_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, stage_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, program_id) references public.programs (organization_id, id),
  foreign key (organization_id, assigned_to) references public.organization_members (organization_id, id)
);
create index content_posts_date on public.content_posts (organization_id, publish_on);

create table public.content_post_photos (
  post_id uuid not null,
  photo_id uuid not null,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  sort smallint not null default 1,
  primary key (post_id, photo_id),
  foreign key (organization_id, post_id) references public.content_posts (organization_id, id) on delete cascade,
  foreign key (organization_id, photo_id) references public.photos (organization_id, id)
);
create index content_post_photos_photo on public.content_post_photos (photo_id);

-- Days worth planning around. A day without a year comes back every year. Festivals that move get a row with the year.
create table public.special_days (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  month smallint not null check (month between 1 and 12),
  day smallint not null check (day between 1 and 31),
  year smallint check (year between 2020 and 2100),
  name text not null check (char_length(btrim(name)) between 2 and 160),
  name_hi text check (char_length(name_hi) <= 160),
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (make_date(coalesce(year, 2024)::int, month::int, day::int) is not null)
);
create unique index special_days_name on public.special_days (organization_id, month, day, coalesce(year, 0), lower(btrim(name)));

call app.standard_table('public.content_posts');
call app.standard_table('public.content_post_photos', 'none');
call app.standard_table('public.special_days', 'none');

create function app.check_content_post() returns trigger
language plpgsql security definer set search_path = '' as $$
declare j jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end; c record;
begin
  for c in select * from (values ('platform_id', 'platform'), ('format_id', 'content_format'), ('pillar_id', 'content_pillar'), ('goal_id', 'content_goal'), ('status_id', 'post_status'), ('stage_id', 'production_stage')) x (col, list) loop
    if j ->> c.col is not null and not app.in_list(new.organization_id, (j ->> c.col)::uuid, c.list, j -> c.col is distinct from o -> c.col) then
      raise exception 'Choose from the list' using hint = 'listChoice', detail = c.col;
    end if;
  end loop;
  if new.publish_on is null and app.behaviour(new.status_id) <> 'draft' then raise exception 'Choose a publish date' using hint = 'publishDate', detail = 'publish_on'; end if;
  if new.assigned_to is not null and j -> 'assigned_to' is distinct from o -> 'assigned_to'
     and not exists (select 1 from public.organization_members m where m.id = new.assigned_to and m.status = 'active') then
    raise exception 'Choose an active user' using hint = 'memberInactive', detail = 'assigned_to';
  end if;
  return new;
end $$;
create trigger c_check before insert or update on public.content_posts for each row execute function app.check_content_post();

-- The safety rule, at the only two doors: when a photo is added to a post or story, and when a photo changes.
create function app.check_photo_use() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Locked, so the photo cannot lose its consent at the same moment.
  perform 1 from public.photos where id = new.photo_id and organization_id = new.organization_id and usable for share;
  if not found then raise exception 'This photo may not be used' using hint = 'photoNotUsable'; end if;
  return new;
end $$;
create trigger c_check before insert or update on public.content_post_photos for each row execute function app.check_photo_use();

create function app.photo_unusable() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- What is already published stays on record, and the pages show a warning there.
  delete from public.content_post_photos x using public.content_posts c where x.photo_id = new.id and c.id = x.post_id and app.behaviour(c.status_id) <> 'published';
  return null;
end $$;
create trigger d_unusable after update on public.photos for each row when (old.usable and not new.usable) execute function app.photo_unusable();

-- Replaces the photos of a post, in this order. All or none.
create function public.set_post_photos(p_post uuid, p_ids uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
declare v_org uuid;
begin
  select organization_id into v_org from public.content_posts where id = p_post;
  if not found then raise exception 'No such post' using errcode = 'P0002'; end if;
  if cardinality(p_ids) > 20 then raise exception 'At most 20 photos' using hint = 'photosMany'; end if;
  delete from public.content_post_photos where post_id = p_post and photo_id <> all (p_ids);
  insert into public.content_post_photos (organization_id, post_id, photo_id, sort) select v_org, p_post, x.id, min(x.n) from unnest(p_ids) with ordinality x (id, n)
     where not exists (select 1 from public.content_post_photos e where e.post_id = p_post and e.photo_id = x.id) group by x.id;
end $$;

create policy read on public.content_posts for select to authenticated using (organization_id in (select app.orgs_can('marketing.content.view')));
create policy add on public.content_posts for insert to authenticated with check (organization_id in (select app.orgs_can('marketing.content.edit')));
create policy edit on public.content_posts for update to authenticated
  using (organization_id in (select app.orgs_can('marketing.content.edit'))) with check (organization_id in (select app.orgs_can('marketing.content.edit')));
create policy remove on public.content_posts for delete to authenticated
  using (organization_id in (select app.orgs_can('marketing.content.edit')) and exists (select 1 from public.lookup_values v where v.id = status_id and v.behaviour <> 'published'));
grant select, delete, insert (organization_id, title, publish_on, platform_id, format_id, pillar_id, goal_id, status_id, stage_id, program_id, assigned_to, day_name, brief, caption, hashtags, call_to_action, link),
  update (title, publish_on, platform_id, format_id, pillar_id, goal_id, status_id, stage_id, program_id, assigned_to, day_name, brief, caption, hashtags, call_to_action, link) on public.content_posts to authenticated;

create policy read on public.content_post_photos for select to authenticated using (exists (select 1 from public.content_posts c where c.id = post_id));
create policy add on public.content_post_photos for insert to authenticated with check (organization_id in (select app.orgs_can('marketing.content.edit')) and exists (select 1 from public.content_posts c where c.id = post_id));
create policy remove on public.content_post_photos for delete to authenticated using (organization_id in (select app.orgs_can('marketing.content.edit')));
grant select, insert, delete on public.content_post_photos to authenticated;

create policy read on public.special_days for select to authenticated using (organization_id in (select app.orgs_can('marketing.content.view')));
create policy add on public.special_days for insert to authenticated with check (organization_id in (select app.orgs_can('marketing.content.edit')));
create policy edit on public.special_days for update to authenticated
  using (organization_id in (select app.orgs_can('marketing.content.edit'))) with check (organization_id in (select app.orgs_can('marketing.content.edit')));
grant select, insert (organization_id, month, day, year, name, name_hi), update (month, day, year, name, name_hi, active) on public.special_days to authenticated;

-- Fixed days, checked for Storage-Manager in October 2026. Moving festivals are added by each NGO.
create function app.add_marketing_defaults(p_org uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.special_days (organization_id, month, day, name, name_hi) select p_org, m, d, n, h from (values
    (1, 3, 'Savitribai Phule Jayanti', 'सावित्रीबाई फुले जयंती'),
    (1, 12, 'National Youth Day', 'राष्ट्रीय युवा दिवस'),
    (1, 24, 'National Girl Child Day', 'राष्ट्रीय बालिका दिवस'),
    (1, 25, 'National Voters'' Day', 'राष्ट्रीय मतदाता दिवस'),
    (1, 26, 'Republic Day', 'गणतंत्र दिवस'),
    (1, 30, 'Martyrs'' Day (Shaheed Diwas)', 'शहीद दिवस'),
    (2, 20, 'World Day of Social Justice', 'सामाजिक न्याय का विश्व दिवस'),
    (2, 21, 'International Mother Language Day', 'अंतरराष्ट्रीय मातृभाषा दिवस'),
    (3, 8, 'International Women''s Day', 'अंतरराष्ट्रीय महिला दिवस'),
    (3, 15, 'World Consumer Rights Day', 'विश्व उपभोक्ता अधिकार दिवस'),
    (3, 21, 'International Day for the Elimination of Racial Discrimination', 'नस्लीय भेदभाव उन्मूलन अंतरराष्ट्रीय दिवस'),
    (3, 22, 'World Water Day', 'विश्व जल दिवस'),
    (4, 7, 'World Health Day', 'विश्व स्वास्थ्य दिवस'),
    (4, 14, 'Ambedkar Jayanti', 'अंबेडकर जयंती'),
    (4, 22, 'International Mother Earth Day', 'अंतरराष्ट्रीय पृथ्वी दिवस'),
    (4, 24, 'National Panchayati Raj Day', 'राष्ट्रीय पंचायती राज दिवस'),
    (5, 1, 'International Workers'' Day', 'अंतरराष्ट्रीय श्रमिक दिवस'),
    (5, 15, 'International Day of Families', 'अंतरराष्ट्रीय परिवार दिवस'),
    (6, 5, 'World Environment Day', 'विश्व पर्यावरण दिवस'),
    (6, 12, 'World Day Against Child Labour', 'बाल श्रम विरोधी विश्व दिवस'),
    (7, 11, 'World Population Day', 'विश्व जनसंख्या दिवस'),
    (7, 15, 'World Youth Skills Day', 'विश्व युवा कौशल दिवस'),
    (8, 9, 'International Day of the World''s Indigenous Peoples', 'विश्व आदिवासी दिवस'),
    (8, 12, 'International Youth Day', 'अंतरराष्ट्रीय युवा दिवस'),
    (8, 15, 'Independence Day', 'स्वतंत्रता दिवस'),
    (9, 5, 'Teachers'' Day', 'शिक्षक दिवस'),
    (9, 8, 'International Literacy Day', 'अंतरराष्ट्रीय साक्षरता दिवस'),
    (9, 15, 'International Day of Democracy', 'अंतरराष्ट्रीय लोकतंत्र दिवस'),
    (9, 21, 'International Day of Peace', 'अंतरराष्ट्रीय शांति दिवस'),
    (10, 2, 'Gandhi Jayanti / International Day of Non-Violence', 'गांधी जयंती'),
    (10, 5, 'World Teachers'' Day', 'विश्व शिक्षक दिवस'),
    (10, 10, 'World Mental Health Day', 'विश्व मानसिक स्वास्थ्य दिवस'),
    (10, 11, 'International Day of the Girl Child', 'अंतरराष्ट्रीय बालिका दिवस'),
    (10, 13, 'International Day for Disaster Risk Reduction', 'आपदा जोखिम न्यूनीकरण अंतरराष्ट्रीय दिवस'),
    (10, 15, 'International Day of Rural Women', 'अंतरराष्ट्रीय ग्रामीण महिला दिवस'),
    (10, 16, 'World Food Day', 'विश्व खाद्य दिवस'),
    (10, 17, 'International Day for the Eradication of Poverty', 'गरीबी उन्मूलन अंतरराष्ट्रीय दिवस'),
    (10, 31, 'National Unity Day', 'राष्ट्रीय एकता दिवस'),
    (11, 14, 'Children''s Day', 'बाल दिवस'),
    (11, 15, 'Jharkhand Foundation Day', 'झारखंड स्थापना दिवस'),
    (11, 15, 'Janjatiya Gaurav Divas (Birsa Munda Jayanti)', 'जनजातीय गौरव दिवस (बिरसा मुंडा जयंती)'),
    (11, 19, 'World Toilet Day', 'विश्व शौचालय दिवस'),
    (11, 20, 'Universal Children''s Day', 'विश्व बाल दिवस'),
    (11, 25, 'International Day for the Elimination of Violence against Women', 'महिलाओं के विरुद्ध हिंसा उन्मूलन अंतरराष्ट्रीय दिवस'),
    (11, 26, 'Constitution Day (Samvidhan Divas)', 'संविधान दिवस'),
    (12, 3, 'International Day of Persons with Disabilities', 'अंतरराष्ट्रीय दिव्यांगजन दिवस'),
    (12, 6, 'Mahaparinirvan Diwas', 'महापरिनिर्वाण दिवस'),
    (12, 9, 'International Anti-Corruption Day', 'अंतरराष्ट्रीय भ्रष्टाचार विरोधी दिवस'),
    (12, 10, 'Human Rights Day', 'मानवाधिकार दिवस'),
    (12, 18, 'International Migrants Day', 'अंतरराष्ट्रीय प्रवासी दिवस'),
    (12, 23, 'Kisan Diwas (National Farmers'' Day)', 'किसान दिवस')
  ) x (m, d, n, h) where not exists (select 1 from public.special_days where organization_id = p_org) $$;
create function app.marketing_switched_on() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.add_marketing_defaults(new.organization_id);
  return null;
end $$;
create trigger f_marketing after insert on public.organization_modules for each row when (new.module = 'marketing') execute function app.marketing_switched_on();
select app.add_marketing_defaults(organization_id) from public.organization_modules where module = 'marketing';

revoke all on function app.check_content_post(), app.check_photo_use(), app.photo_unusable(), app.add_marketing_defaults(uuid), app.marketing_switched_on() from public;
revoke all on function public.set_post_photos(uuid, uuid[]) from public, anon;
grant execute on function public.set_post_photos(uuid, uuid[]) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'content', 160, $json${
  "lists": [
    {"key":"platform","name":"Platform","name_hi":"प्लेटफ़ॉर्म","values":[{"key":"instagram","label":"Instagram"},{"key":"facebook","label":"Facebook"},{"key":"whatsapp","label":"WhatsApp"},{"key":"youtube","label":"YouTube"},{"key":"linkedin","label":"LinkedIn"},{"key":"x","label":"X"}]},
    {"key":"content_format","name":"Content Format","name_hi":"सामग्री का रूप","values":[{"key":"static_post","label":"Static post","label_hi":"एक चित्र"},{"key":"carousel","label":"Carousel","label_hi":"कई चित्र"},{"key":"reel","label":"Reel","label_hi":"रील"},{"key":"story","label":"Story","label_hi":"स्टोरी"},
      {"key":"short_video","label":"Short video","label_hi":"छोटा वीडियो"},{"key":"article","label":"Article","label_hi":"लेख"}]},
    {"key":"content_pillar","name":"Content Pillar","name_hi":"सामग्री का विषय","values":[{"key":"impact","label":"Program impact","label_hi":"कार्यक्रम का असर"},{"key":"beneficiary_story","label":"Beneficiary story","label_hi":"लाभार्थी की कहानी"},{"key":"awareness","label":"Awareness","label_hi":"जागरूकता"},
      {"key":"events","label":"Events","label_hi":"कार्यक्रम"},{"key":"behind_scenes","label":"Behind the scenes","label_hi":"परदे के पीछे"},{"key":"rights","label":"Policy/rights","label_hi":"नीति/अधिकार"}]},
    {"key":"content_goal","name":"Content Goal","name_hi":"सामग्री का लक्ष्य","values":[{"key":"awareness","label":"Awareness","label_hi":"जागरूकता"},{"key":"engagement","label":"Engagement","label_hi":"जुड़ाव"},{"key":"donations","label":"Donations","label_hi":"दान"},{"key":"volunteers","label":"Volunteers","label_hi":"स्वयंसेवक"},{"key":"advocacy","label":"Advocacy","label_hi":"पैरवी"}]},
    {"key":"post_status","name":"Post Status","name_hi":"पोस्ट की स्थिति","behaviours":["draft","scheduled","published"],"values":[{"key":"idea","label":"Idea","label_hi":"विचार","behaviour":"draft"},{"key":"planned","label":"Planned","label_hi":"योजना","behaviour":"draft"},
      {"key":"in_progress","label":"In progress","label_hi":"चालू","behaviour":"draft"},{"key":"scheduled","label":"Scheduled","label_hi":"निर्धारित","behaviour":"scheduled"},{"key":"published","label":"Published","label_hi":"प्रकाशित","behaviour":"published"}]},
    {"key":"production_stage","name":"Production Stage","name_hi":"तैयारी का चरण","values":[{"key":"not_started","label":"Not started","label_hi":"शुरू नहीं"},{"key":"collecting","label":"Collecting assets","label_hi":"सामग्री जुटाना"},{"key":"design","label":"Design / Edit","label_hi":"डिज़ाइन"},
      {"key":"review","label":"Review","label_hi":"जाँच"},{"key":"approved","label":"Approved","label_hi":"स्वीकृत"},{"key":"ready","label":"Ready to post","label_hi":"तैयार"}]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'content';
