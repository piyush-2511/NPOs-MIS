-- Marketing (migrations 0030 to 0033): photos, the safety rule, review, trash and storage, posts and stories.
-- Run with: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select plan(69);

insert into auth.users (id, email, email_confirmed_at) values
  ('00000000-0000-0000-0000-0000000000a1', 'admin@m.example', now()), ('00000000-0000-0000-0000-0000000000a2', 'field@m.example', now()),
  ('00000000-0000-0000-0000-0000000000a3', 'comms@m.example', now()), ('00000000-0000-0000-0000-0000000000a4', 'accounts@m.example', now()),
  ('00000000-0000-0000-0000-0000000000b1', 'admin@n.example', now());
update public.profiles set full_name = initcap(split_part((select email from auth.users u where u.id = profiles.id), '@', 1)) where id::text like '00000000-0000-0000-0000-0000000000%';
create function pg_temp.org() returns uuid language sql stable as $$ select current_setting('t.m')::uuid $$;
create function pg_temp.g(p text) returns uuid language sql stable as $$ select current_setting('t.' || p)::uuid $$;
create function pg_temp.who(p text) returns void language sql as $$ select set_config('request.jwt.claims', case when p = '' then '' else format('{"sub":"00000000-0000-0000-0000-0000000000%s"}', p) end, true) $$;
create function pg_temp.val(p_list text, p_key text) returns uuid language sql stable security definer as $$
  select v.id from public.lookup_values v join public.lookup_lists l on l.id = v.list_id where l.organization_id = current_setting('t.m')::uuid and l.key = p_list and v.key = p_key $$;
-- An uploaded photo with its small copy, as the server makes them. Files 1a and 1b belong to photo 1, and so on.
create function pg_temp.fid(p int, p_thumb boolean) returns uuid language sql immutable as $$ select format('10000000-0000-4000-8000-0000000000%s%s', p, case when p_thumb then 'b' else 'a' end)::uuid $$;
create function pg_temp.upload(p int, p_user text, p_mime text default 'image/jpeg') returns void language sql security definer as $$
  insert into public.files (id, organization_id, storage_key, name, mime, size_bytes, status, uploaded_by)
    select pg_temp.fid(p, t), current_setting('t.m')::uuid, format('o/gallery/%s-%s.jpg', p, t), 'p.jpg', p_mime, case when t then 1000 else 400000 end, 'ready', format('00000000-0000-0000-0000-0000000000%s', p_user)::uuid from (values (true), (false)) x (t) $$;
grant execute on all functions in schema pg_temp to authenticated, service_role;

set local role authenticated;
select pg_temp.who('b1');
select set_config('t.n', public.create_organization('Org N', 'N', 'org-n-test')::text, true);
select pg_temp.who('a1');
select set_config('t.m', public.create_organization('Org M', 'M', 'org-m-test')::text, true);
select set_config('t.ho', (select id::text from public.branches where organization_id = pg_temp.org()), true);
insert into public.programs (organization_id, name, theme_id, branch_id, manager_id, status_id, starts_on)
  values (pg_temp.org(), 'Clean ponds', pg_temp.val('program_theme', 'education'), pg_temp.g('ho'), app.my_member_id(pg_temp.org()), pg_temp.val('program_status', 'active'), '2026-04-01');
select set_config('t.prog', (select id::text from public.programs), true);
insert into public.invitations (organization_id, email, role_id, modules, main_branch_id, token_hash)
  select pg_temp.org(), x.email, (select id from public.roles where organization_id = pg_temp.org() and key = x.role), x.modules, pg_temp.g('ho'), encode(sha256(convert_to(x.token, 'UTF8')), 'hex')
    from (values ('field@m.example', 'field_worker', array['program', 'marketing'], 'm-2'), ('comms@m.example', 'communications', array['marketing'], 'm-3'), ('accounts@m.example', 'accountant', array['finance'], 'm-4')) x (email, role, modules, token);
select pg_temp.who('a2'); select public.accept_invitation('m-2');
select pg_temp.who('a3'); select public.accept_invitation('m-3');
select pg_temp.who('a4'); select public.accept_invitation('m-4');
select ok((select count(*) from public.special_days) = 0, 'someone without Marketing sees no special days');

-- ---------- a field worker sends photos ----------
select pg_temp.who('a2');
select pg_temp.upload(1, 'a2'), pg_temp.upload(2, 'a2'), pg_temp.upload(3, 'a2'), pg_temp.upload(4, 'a2'), pg_temp.upload(5, 'a3'), pg_temp.upload(6, 'a2', 'application/pdf');
select lives_ok($$ insert into public.field_reports (organization_id, client_key, program_id, place_name, activity_type_id, event_on, what_happened)
  values (pg_temp.org(), '20000000-0000-4000-8000-000000000001', pg_temp.g('prog'), 'Kusumtola', pg_temp.val('photo_activity', 'construction'), app.today(), 'Villagers cleaned the pond.') $$, 'a field report is saved');
select set_config('t.rep', (select id::text from public.field_reports), true);
select throws_ok($$ insert into public.field_reports (organization_id, client_key, program_id, place_name, activity_type_id, event_on, what_happened)
  values (pg_temp.org(), '20000000-0000-4000-8000-000000000001', pg_temp.g('prog'), 'Kusumtola', pg_temp.val('photo_activity', 'construction'), app.today(), 'Villagers cleaned the pond.') $$, '23505', null, 'sending it twice makes one');
select throws_ok($$ insert into public.field_reports (organization_id, client_key, program_id, place_name, activity_type_id, event_on, what_happened)
  values (pg_temp.org(), gen_random_uuid(), pg_temp.g('prog'), 'Kusumtola', pg_temp.val('photo_activity', 'construction'), app.today() + 1, 'Tomorrow.') $$, 'P0001', 'The date is in the future', 'not for tomorrow');
select throws_ok($$ insert into public.field_reports (organization_id, client_key, program_id, activity_type_id, event_on, what_happened)
  values (pg_temp.org(), gen_random_uuid(), pg_temp.g('prog'), pg_temp.val('photo_activity', 'construction'), app.today(), 'Nowhere at all.') $$, '23514', null, 'a place is needed');
insert into public.field_report_themes (organization_id, report_id, theme_id) select pg_temp.org(), pg_temp.g('rep'), pg_temp.val('problem_theme', k) from unnest(array['health', 'education', 'civic']) k;
select throws_ok($$ insert into public.field_report_themes (organization_id, report_id, theme_id) values (pg_temp.org(), pg_temp.g('rep'), pg_temp.val('problem_theme', 'violence')) $$, 'P0001', 'At most three themes', 'at most three themes');
create function pg_temp.send(p int, p_consent text, p_children boolean, p_hash text default null) returns uuid language sql as $$
  insert into public.photos (organization_id, client_key, report_id, file_id, thumb_file_id, hash, consent, children)
    values (pg_temp.org(), gen_random_uuid(), pg_temp.g('rep'), pg_temp.fid(p, false), pg_temp.fid(p, true), p_hash, p_consent, p_children) returning id $$;
grant execute on all functions in schema pg_temp to authenticated;
select set_config('t.good', pg_temp.send(1, 'yes', false, repeat('a', 64))::text, true);
select set_config('t.child', pg_temp.send(2, 'yes', true)::text, true);
select set_config('t.unsure', pg_temp.send(3, 'unknown', false)::text, true);
select is((select size_bytes::int from public.photos where id = pg_temp.g('good')), 401000, 'the size is worked out from the files');
select throws_ok($$ select pg_temp.send(5, 'yes', false) $$, 'P0001', 'Upload the photo again', 'only their own uploads');
select throws_ok($$ select pg_temp.send(6, 'yes', false) $$, 'P0001', 'That is not a photo', 'and only photos');
select throws_ok($$ select pg_temp.send(4, 'yes', false, repeat('a', 64)) $$, '23505', null, 'the same photo cannot come twice');
select is((select array_agg(x) from public.known_photos(pg_temp.org(), array[repeat('a', 64), repeat('b', 64)]) x), array[repeat('a', 64)], 'which the phone can ask before');
select is((select count(*)::int from public.photos where status = 'waiting' and not usable), 3, 'all wait for review');
select throws_ok($$ update public.photos set status = 'approved' $$, '42501', null, 'nobody approves by hand');
select throws_ok($$ select public.review_photos(pg_temp.org(), array[pg_temp.g('good')], true) $$, '42501', null, 'a field worker cannot review');
select lives_ok($$ update public.photos set note = 'Before noon' where id = pg_temp.g('good') $$, 'but may correct a waiting photo');

-- ---------- review ----------
select pg_temp.who('a3');
select is((select count(*)::int from public.photos), 3, 'Communications sees what waits');
select throws_ok($$ select public.review_photos(pg_temp.org(), array[pg_temp.g('good')], false, '') $$, 'P0001', 'Say why', 'a rejection needs a reason');
select is(public.review_photos(pg_temp.org(), array[pg_temp.g('good'), pg_temp.g('child'), pg_temp.g('unsure')], true), 3, 'three are approved at once');
select throws_ok($$ select public.review_photos(pg_temp.org(), array[pg_temp.g('good')], true) $$, 'P0001', 'A photo was reviewed already', 'not twice');
select is((select array_agg(id) from public.photos where usable), array[pg_temp.g('good')], 'only the photo with consent and without children can be used');
select pg_temp.who('a2');
update public.field_reports set what_happened = 'Something else.' where id = pg_temp.g('rep');
select is((select what_happened from public.field_reports), 'Villagers cleaned the pond.', 'the uploader no longer changes an approved report');
update public.photos set consent = 'yes' where id = pg_temp.g('unsure');
select is((select consent from public.photos where id = pg_temp.g('unsure')), 'unknown', 'nor its consent');
select pg_temp.who('a4');
select is((select count(*)::int from public.photos), 0, 'an accountant sees no photos');
select is(public.can_open_file(pg_temp.fid(1, false)), false, 'and cannot open the file');

-- ---------- posts ----------
select pg_temp.who('a3');
create function pg_temp.post(p_title text, p_status text, p_on date) returns uuid language sql as $$
  insert into public.content_posts (organization_id, title, publish_on, platform_id, format_id, status_id, stage_id)
    values (pg_temp.org(), p_title, p_on, pg_temp.val('platform', 'facebook'), pg_temp.val('content_format', 'carousel'), pg_temp.val('post_status', p_status), pg_temp.val('production_stage', 'design')) returning id $$;
grant execute on all functions in schema pg_temp to authenticated;
select is((select count(*)::int from public.special_days), 51, 'a new NGO starts with 51 special days');
select throws_ok($$ select pg_temp.post('No date', 'scheduled', null) $$, 'P0001', 'Choose a publish date', 'a scheduled post needs a date');
select set_config('t.plan', pg_temp.post('The pond is clean', 'planned', app.today() + 3)::text, true);
select set_config('t.done', pg_temp.post('Already out', 'published', app.today() - 3)::text, true);
select throws_ok($$ select public.set_post_photos(pg_temp.g('plan'), array[pg_temp.g('child')]) $$, 'P0001', 'This photo may not be used', 'a photo with children is refused');
select throws_ok($$ select public.set_post_photos(pg_temp.g('plan'), array[pg_temp.g('good'), pg_temp.g('unsure')]) $$, 'P0001', 'This photo may not be used', 'so is one without consent');
select is((select count(*)::int from public.content_post_photos), 0, 'and then nothing is added');
select throws_ok($$ insert into public.content_post_photos (organization_id, post_id, photo_id) values (pg_temp.org(), pg_temp.g('plan'), pg_temp.g('child')) $$, 'P0001', 'This photo may not be used', 'also directly');
select lives_ok($$ select public.set_post_photos(pg_temp.g('plan'), array[pg_temp.g('good')]) $$, 'a photo that may be used is added');
select lives_ok($$ select public.set_post_photos(pg_temp.g('done'), array[pg_temp.g('good')]) $$, 'also to a published post');

-- ---------- stories and Home ----------
insert into public.stories (organization_id, kind_id, title, language_id, status_id, channels) values
  (pg_temp.org(), pg_temp.val('story_kind', 'impact_story'), 'A pond for all', pg_temp.val('story_language', 'hindi'), pg_temp.val('story_status', 'draft'), array[pg_temp.val('platform', 'facebook')]);
select set_config('t.story', (select id::text from public.stories), true);
select throws_ok($$ select public.set_story_parts(pg_temp.g('story'), array[pg_temp.g('child')], '{}') $$, 'P0001', 'This photo may not be used', 'a story refuses it as well');
select lives_ok($$ select public.set_story_parts(pg_temp.g('story'), array[pg_temp.g('good')], array[pg_temp.val('problem_theme', 'health')]) $$, 'and takes the good one, with a theme');
select throws_ok($$ select public.set_story_parts(pg_temp.g('story'), '{}', array[pg_temp.val('platform', 'x')]) $$, 'P0001', 'Choose from the list', 'a platform is not a theme');
select throws_ok($$ select public.photo_on_home(pg_temp.g('child'), 'Children') $$, 'P0001', 'This photo may not be used', 'Home refuses it too');
select lives_ok($$ select public.photo_on_home(pg_temp.g('good'), 'Kusumtola has its pond back') $$, 'the good photo goes to Home');
select pg_temp.who('a4');
select is((select array_agg(home_title) from public.photos), array['Kusumtola has its pond back'], 'where every colleague sees it');
select is(public.can_open_file(pg_temp.fid(1, false)), true, 'and can open it');
select is((select what_happened from public.field_reports), 'Villagers cleaned the pond.', 'with the words of the report');

-- ---------- the consent changes ----------
select pg_temp.who('a3');
select lives_ok($$ update public.photos set consent = 'no' where id = pg_temp.g('good') $$, 'the consent is taken back');
select is((select usable from public.photos where id = pg_temp.g('good')), false, 'the photo can no longer be used');
select is((select count(*)::int from public.content_post_photos where post_id = pg_temp.g('plan')), 0, 'it leaves the planned post');
select is((select count(*)::int from public.story_photos), 0, 'and the story');
select is((select home_since from public.photos where id = pg_temp.g('good')), null, 'and Home');
select is((select count(*)::int from public.content_post_photos where post_id = pg_temp.g('done')), 1, 'what was published stays on record');
select throws_ok($$ select public.photo_on_home(pg_temp.g('good'), 'Again') $$, 'P0001', 'This photo may not be used', 'it cannot come back');
update public.photos set consent = 'yes' where id = pg_temp.g('good');

-- a beneficiary in the photo withdraws the consent
select pg_temp.who('a1');
insert into public.beneficiaries (organization_id, type_id, name, branch_id, data) values (pg_temp.org(), (select id from public.record_types where entity = 'beneficiary' and key = 'individual' and organization_id = pg_temp.org()), 'Anjali', pg_temp.g('ho'),
  '{"country":"india","state":"jharkhand","district":"Hazaribagh","city_or_taluk":"Barhi","purpose_of_visit":"awareness","date_of_birth":"1990-03-04","gender":"female"}');
select set_config('t.anjali', (select id::text from public.beneficiaries where name = 'Anjali'), true);
insert into public.beneficiary_consents (organization_id, beneficiary_id, purpose, given_by, method) values (pg_temp.org(), pg_temp.g('anjali'), 'use_photos', 'Anjali', 'signed');
insert into public.photo_people (organization_id, photo_id, beneficiary_id) values (pg_temp.org(), pg_temp.g('good'), pg_temp.g('anjali'));
select is((select usable from public.photos where id = pg_temp.g('good')), true, 'with her consent the photo can be used');
select public.set_post_photos(pg_temp.g('plan'), array[pg_temp.g('good')]);
update public.beneficiary_consents set withdrawn_on = app.today(), withdrawn_reason = 'Changed her mind' where beneficiary_id = pg_temp.g('anjali');
select is((select consent from public.photos where id = pg_temp.g('good')), 'no', 'when she withdraws it, her photo loses it as well');
select is((select count(*)::int from public.content_post_photos where post_id = pg_temp.g('plan')), 0, 'and leaves the planned post');
select throws_ok($$ update public.photos set consent = 'yes' where id = pg_temp.g('good') $$, 'P0001', 'A person in this photo withdrew the consent', 'nobody can switch it back');

-- ---------- trash and storage ----------
select pg_temp.who('a3');
select is(public.trash_photos(pg_temp.org(), array[pg_temp.g('child')], true), 1, 'a photo goes to the trash');
select is(public.trash_photos(pg_temp.org(), array[pg_temp.g('child')], false), 1, 'and comes back');
select public.trash_photos(pg_temp.org(), array[pg_temp.g('child')], true);
select throws_ok($$ select * from public.delete_trashed_photos(pg_temp.org(), array[pg_temp.g('child')]) $$, '42501', null, 'deleting for good needs its own right');
select pg_temp.who('a2');
select set_config('t.bad', pg_temp.send(4, 'yes', false)::text, true);
select pg_temp.who('a3');
select is(public.review_photos(pg_temp.org(), array[pg_temp.g('bad')], false, 'Too dark'), 1, 'a photo is rejected');
select pg_temp.who('a2');
select is((select reject_reason from public.photos where id = pg_temp.g('bad')), 'Too dark', 'the uploader reads why');
select throws_ok($$ select * from public.photo_files_due() $$, '42501', null, 'the list of files to delete is for the server only');
select is((select used::int from public.storage_state(pg_temp.org())), 6 * 401000, 'the space used counts every file');
select throws_ok($$ update public.storage_settings set limit_bytes = 1 $$, '42501', null, 'nobody changes their own limit');

set local role service_role; select pg_temp.who('');
select is((select count(*)::int from public.photo_files_due() where storage_key like '%/4-%'), 2, 'both files of the rejected photo can go');
select is((select count(*)::int from public.photo_files_due() where storage_key like '%/2-%'), 0, 'the trash waits its 30 days');
select is(public.photo_files_gone(array[pg_temp.fid(4, true), pg_temp.fid(4, false)]), 1, 'after deleting, the photo has no files');
select is((select format('%s %s %s', status, size_bytes, file_id is null) from public.photos where id = pg_temp.g('bad')), 'rejected 0 t', 'its row stays');
select is(public.photo_files_gone(array[pg_temp.fid(1, true), pg_temp.fid(1, false)]), 0, 'an approved photo is never touched');
set local role authenticated; select pg_temp.who('a1');
select is((select count(*)::int from public.delete_trashed_photos(pg_temp.org(), array[pg_temp.g('child'), pg_temp.g('good')])), 2, 'the admin deletes from the trash at once, and only from there');
set local role service_role; select pg_temp.who('');
select is((select count(*)::int from public.photo_files_due() where storage_key like '%/2-%'), 2, 'its files are next');

-- ---------- other people ----------
set local role authenticated; select pg_temp.who('b1');
select is((select count(*)::int from public.photos) + (select count(*)::int from public.field_reports) + (select count(*)::int from public.content_posts) + (select count(*)::int from public.stories), 0, 'another NGO sees nothing');
select is((select count(*)::int from public.storage_state(pg_temp.org())), 0, 'not even the space used');
select is((select count(*)::int from public.known_photos(pg_temp.org(), array[repeat('a', 64)])), 0, 'or whether a photo exists');

select * from finish();
rollback;
