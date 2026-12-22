-- ImpactOS 0042: meetings, who was present, minutes and resolutions. Once the minutes are signed, nothing in the meeting can
-- change any more, for anybody: the database refuses it, also for the server. Only the follow-up of a resolution goes on.

create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  -- Behaves as board, general (all members of the association) or committee.
  type_id uuid not null,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  meets_on date not null,
  starts_at time not null,
  held_as text not null default 'in_person' check (held_as in ('in_person', 'online', 'both')),
  -- An address, or the link of an online meeting.
  venue text not null check (char_length(btrim(venue)) between 2 and 500),
  chair_id uuid,
  secretary_id uuid,
  agenda text[] not null check (cardinality(agenda) between 1 and 40),
  note text check (char_length(note) <= 2000),
  status text not null default 'scheduled' check (status in ('scheduled', 'held', 'cancelled')),
  minutes text check (char_length(minutes) <= 50000),
  notice_sent_at timestamptz,
  notice_count int,
  signed_at timestamptz,
  signed_by uuid,
  -- Names and numbers as they were at the moment of signing. The printed minutes are made from this.
  signed_facts jsonb,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, type_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, chair_id) references public.board_members (organization_id, id),
  foreign key (organization_id, secretary_id) references public.board_members (organization_id, id),
  check ((signed_at is null) = (signed_facts is null)),
  check (signed_at is null or status = 'held')
);
create index meetings_day on public.meetings (organization_id, meets_on desc);

create table public.meeting_attendees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  meeting_id uuid not null,
  board_member_id uuid,
  association_member_id uuid,
  unique nulls not distinct (meeting_id, board_member_id, association_member_id),
  foreign key (organization_id, meeting_id) references public.meetings (organization_id, id) on delete cascade,
  foreign key (organization_id, board_member_id) references public.board_members (organization_id, id),
  foreign key (organization_id, association_member_id) references public.association_members (organization_id, id),
  check (num_nonnulls(board_member_id, association_member_id) = 1)
);

create table public.resolutions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  number text not null,
  resolution_text text not null check (char_length(btrim(resolution_text)) between 5 and 5000),
  -- The day of the meeting, or the day of the decision when it was taken without one.
  decided_on date not null,
  meeting_id uuid,
  proposed_by uuid,
  seconded_by uuid,
  votes_for int not null default 0 check (votes_for >= 0),
  votes_against int not null default 0 check (votes_against >= 0),
  abstained int not null default 0 check (abstained >= 0),
  passed boolean not null generated always as (votes_for > votes_against) stored,
  follow_up_by uuid,
  follow_up_due date,
  follow_up_done_on date,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, number),
  foreign key (organization_id, meeting_id) references public.meetings (organization_id, id),
  foreign key (organization_id, proposed_by) references public.board_members (organization_id, id),
  foreign key (organization_id, seconded_by) references public.board_members (organization_id, id),
  foreign key (organization_id, follow_up_by) references public.organization_members (organization_id, id)
);
create index resolutions_day on public.resolutions (organization_id, decided_on desc);
create index resolutions_meeting on public.resolutions (meeting_id);
call app.standard_table('public.meetings');
call app.standard_table('public.meeting_attendees');
call app.standard_table('public.resolutions');

-- True while the NGO exists: when a whole NGO is removed, its signed minutes go with it.
create function app.is_signed(p_meeting uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.meetings m join public.organizations o on o.id = m.organization_id where m.id = p_meeting and m.signed_at is not null) $$;

create function app.check_meeting() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.meetings;
begin
  if tg_op = 'DELETE' then
    if old.signed_at is not null and exists (select 1 from public.organizations where id = old.organization_id) then raise exception 'The minutes are signed' using hint = 'minutesSigned'; end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then
    o := old;
    if o.signed_at is not null then raise exception 'The minutes are signed' using hint = 'minutesSigned'; end if;
    if app.behaviour(new.type_id) is distinct from app.behaviour(o.type_id) and exists (select 1 from public.meeting_attendees where meeting_id = o.id) then raise exception 'People are marked' using hint = 'meetingKind', detail = 'type_id'; end if;
  end if;
  if not app.in_list(new.organization_id, new.type_id, 'meeting_type', new.type_id is distinct from o.type_id) then raise exception 'Choose from the list' using hint = 'listChoice', detail = 'type_id'; end if;
  if new.chair_id = new.secretary_id then raise exception 'Two different people' using hint = 'chairSecretary', detail = 'secretary_id'; end if;
  if exists (select 1 from unnest(new.agenda) x where x is null or char_length(btrim(x)) not between 1 and 500) then raise exception 'Agenda' using hint = 'agendaLines', detail = 'agenda'; end if;
  new.minutes := nullif(btrim(new.minutes), '');
  if new.minutes is not null and new.minutes is distinct from o.minutes then
    if o.status = 'cancelled' then raise exception 'It was cancelled' using hint = 'meetingCancelled'; end if;
    new.status := 'held';
  end if;
  if new.status = 'held' and new.meets_on > app.today() then raise exception 'It has not happened yet' using hint = 'meetingFuture', detail = 'meets_on'; end if;
  if new.status = 'cancelled' and (new.minutes is not null or (tg_op = 'UPDATE' and exists (select 1 from public.meeting_attendees where meeting_id = o.id) or exists (select 1 from public.resolutions where meeting_id = o.id))) then
    raise exception 'It took place' using hint = 'meetingHeld'; end if;
  -- The decisions of a meeting carry its date.
  if tg_op = 'UPDATE' and new.meets_on <> o.meets_on then update public.resolutions set decided_on = new.meets_on where meeting_id = new.id; end if;
  return new;
end $$;
create trigger c_check before insert or update or delete on public.meetings for each row execute function app.check_meeting();

create function app.check_attendee() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; r public.meeting_attendees := case when tg_op = 'DELETE' then old else new end;
begin
  if app.is_signed(r.meeting_id) then raise exception 'The minutes are signed' using hint = 'minutesSigned'; end if;
  if tg_op = 'DELETE' then return old; end if;
  select * into m from public.meetings where id = new.meeting_id;
  if m.meets_on > app.today() then raise exception 'It has not happened yet' using hint = 'meetingFuture'; end if;
  if m.status = 'cancelled' then raise exception 'It was cancelled' using hint = 'meetingCancelled'; end if;
  if (app.behaviour(m.type_id) = 'general') <> (new.association_member_id is not null) then raise exception 'Not a person of this meeting' using errcode = '22023'; end if;
  if new.board_member_id is not null and not exists (select 1 from public.board_members b where b.id = new.board_member_id and b.starts_on <= m.meets_on and coalesce(b.ends_on, 'infinity') >= m.meets_on) then
    raise exception 'Not on the board that day' using errcode = '22023'; end if;
  return new;
end $$;
create trigger c_check before insert or update or delete on public.meeting_attendees for each row execute function app.check_attendee();

create function app.check_resolution() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.resolutions; m public.meetings; v_most int; v_general boolean := false;
begin
  if tg_op = 'DELETE' then
    if app.is_signed(old.meeting_id) then raise exception 'The minutes are signed' using hint = 'minutesSigned'; end if;
    return old;
  end if;
  if tg_op = 'UPDATE' then
    o := old;
    new.number := o.number;
    if app.is_signed(o.meeting_id) and (new.resolution_text, new.decided_on, new.meeting_id, new.proposed_by, new.seconded_by, new.votes_for, new.votes_against, new.abstained)
       is distinct from (o.resolution_text, o.decided_on, o.meeting_id, o.proposed_by, o.seconded_by, o.votes_for, o.votes_against, o.abstained) then raise exception 'The minutes are signed' using hint = 'minutesSigned'; end if;
  end if;
  if new.meeting_id is not null and new.meeting_id is distinct from o.meeting_id then
    if app.is_signed(new.meeting_id) then raise exception 'The minutes are signed' using hint = 'minutesSigned', detail = 'meeting_id'; end if;
    select * into m from public.meetings where id = new.meeting_id;
    if m.status = 'cancelled' then raise exception 'It was cancelled' using hint = 'meetingCancelled', detail = 'meeting_id'; end if;
    if m.meets_on > app.today() then raise exception 'It has not happened yet' using hint = 'meetingFuture', detail = 'meeting_id'; end if;
  end if;
  if new.meeting_id is not null then
    select * into m from public.meetings where id = new.meeting_id;
    -- During a change of the meeting's date the new date comes in with this row.
    if tg_op = 'INSERT' or new.meeting_id is distinct from o.meeting_id then new.decided_on := m.meets_on; end if;
    v_general := app.behaviour(m.type_id) = 'general';
  end if;
  if new.follow_up_done_on > app.today() then raise exception 'The date is in the future' using hint = 'dateFuture', detail = 'follow_up_done_on'; end if;
  if new.follow_up_by is null and (new.follow_up_due is not null or new.follow_up_done_on is not null) then raise exception 'Choose who does it' using hint = 'followUpWho', detail = 'follow_up_by'; end if;
  if tg_op = 'UPDATE' and (new.proposed_by, new.seconded_by, new.votes_for, new.votes_against, new.abstained, new.meeting_id, new.decided_on) is not distinct from (o.proposed_by, o.seconded_by, o.votes_for, o.votes_against, o.abstained, o.meeting_id, o.decided_on) then return new; end if;
  if new.decided_on > app.today() then raise exception 'The date is in the future' using hint = 'dateFuture', detail = 'decided_on'; end if;
  -- In a general meeting any member may propose, not only the board.
  if not v_general and new.proposed_by is null then raise exception 'Needed' using hint = 'required', detail = 'proposed_by'; end if;
  if not v_general and new.seconded_by is null then raise exception 'Needed' using hint = 'required', detail = 'seconded_by'; end if;
  if new.proposed_by = new.seconded_by then raise exception 'Two different people' using hint = 'proposerSeconder', detail = 'seconded_by'; end if;
  if new.votes_for + new.votes_against = 0 then raise exception 'Enter the votes' using hint = 'votesNone', detail = 'votes_for'; end if;
  -- Not more votes than people: those marked present, or else the board of that day.
  if new.meeting_id is not null then select nullif(count(*), 0) into v_most from public.meeting_attendees where meeting_id = new.meeting_id; end if;
  if v_most is null and not v_general then select count(*) into v_most from public.board_members b where b.organization_id = new.organization_id and b.starts_on <= new.decided_on and coalesce(b.ends_on, 'infinity') >= new.decided_on; end if;
  if new.votes_for + new.votes_against + new.abstained > v_most then raise exception 'More votes than people' using hint = 'votesMany', detail = 'votes_for'; end if;
  if tg_op = 'INSERT' then new.number := app.next_number(new.organization_id, 'resolution'); end if;
  return new;
end $$;
create trigger c_check before insert or update or delete on public.resolutions for each row execute function app.check_resolution();

-- Who belongs to a meeting, and who was there: the board of that day, or all members for a general meeting.
create function public.meeting_people(p_meeting uuid) returns table (board_member_id uuid, association_member_id uuid, name text, role_id uuid, number text, email text, present boolean)
language sql stable security invoker set search_path = '' as $$
  select b.id, null::uuid, b.name, b.role_id, null::text, b.email, exists (select 1 from public.meeting_attendees a where a.meeting_id = m.id and a.board_member_id = b.id)
    from public.meetings m join public.lookup_values v on v.id = m.type_id and v.behaviour <> 'general'
    join public.board_members b on b.organization_id = m.organization_id and b.starts_on <= m.meets_on and coalesce(b.ends_on, 'infinity') >= m.meets_on
   where m.id = p_meeting
  union all
  select null, x.id, x.name, null, x.number, x.email, exists (select 1 from public.meeting_attendees a where a.meeting_id = m.id and a.association_member_id = x.id)
    from public.meetings m join public.lookup_values v on v.id = m.type_id and v.behaviour = 'general'
    join public.association_members x on x.organization_id = m.organization_id and x.joined_on <= m.meets_on
     and (x.active or exists (select 1 from public.meeting_attendees a where a.meeting_id = m.id and a.association_member_id = x.id))
   where m.id = p_meeting $$;

-- How many must be there. A committee is only a part of the board, so for it only the smallest number counts.
create function public.meeting_quorum(p_meeting uuid) returns table (needed int, present int, expected int)
language sql stable security invoker set search_path = '' as $$
  select greatest(s.min_present, case v.behaviour when 'board' then ceil(p.n * s.board_quorum_percent / 100.0) when 'general' then ceil(p.n * s.general_quorum_percent / 100.0) else 0 end)::int, p.here::int, p.n::int
    from public.meetings m join public.lookup_values v on v.id = m.type_id join public.governance_settings s on s.organization_id = m.organization_id
    cross join lateral (select count(*) as n, count(*) filter (where q.present) as here from public.meeting_people(m.id) q) p
   where m.id = p_meeting $$;

create function public.set_attendance(p_meeting uuid, p_board uuid[], p_members uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
declare m public.meetings;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if not found then raise exception 'No such meeting' using errcode = 'P0002'; end if;
  if m.signed_at is not null then raise exception 'The minutes are signed' using hint = 'minutesSigned'; end if;
  delete from public.meeting_attendees where meeting_id = p_meeting and not (board_member_id = any (coalesce(p_board, '{}')) or association_member_id = any (coalesce(p_members, '{}'))) is true;
  insert into public.meeting_attendees (organization_id, meeting_id, board_member_id) select m.organization_id, p_meeting, x from unnest(p_board) x on conflict do nothing;
  insert into public.meeting_attendees (organization_id, meeting_id, association_member_id) select m.organization_id, p_meeting, x from unnest(p_members) x on conflict do nothing;
  if m.status = 'scheduled' and exists (select 1 from public.meeting_attendees where meeting_id = p_meeting) then update public.meetings set status = 'held' where id = p_meeting; end if;
end $$;

create function public.sign_minutes(p_meeting uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.meetings; q record;
begin
  select * into m from public.meetings where id = p_meeting for update;
  if not found or not app.can(m.organization_id, 'governance.meeting.sign') then raise exception 'You cannot sign' using errcode = '42501'; end if;
  if m.signed_at is not null then raise exception 'The minutes are signed' using hint = 'minutesSigned'; end if;
  if m.minutes is null then raise exception 'Write the minutes first' using hint = 'minutesMissing'; end if;
  select * into q from public.meeting_quorum(m.id);
  if q.present < q.needed then raise exception 'Too few people' using hint = 'quorumMissing'; end if;
  update public.meetings set signed_at = now(), signed_by = auth.uid(), signed_facts = jsonb_build_object(
    'type', (select v.label from public.lookup_values v where v.id = m.type_id), 'chair', (select b.name from public.board_members b where b.id = m.chair_id), 'secretary', (select b.name from public.board_members b where b.id = m.secretary_id),
    'signed_by', (select p.full_name from public.profiles p where p.id = auth.uid()), 'needed', q.needed, 'expected', q.expected,
    'present', (select coalesce(jsonb_agg(p.name order by p.name), '[]') from public.meeting_people(m.id) p where p.present),
    'absent', case when q.expected <= 60 then (select coalesce(jsonb_agg(p.name order by p.name), '[]') from public.meeting_people(m.id) p where not p.present) else '[]' end,
    'resolutions', (select coalesce(jsonb_agg(jsonb_build_object('number', r.number, 'text', r.resolution_text, 'proposed', a.name, 'seconded', b.name, 'for', r.votes_for, 'against', r.votes_against, 'abstained', r.abstained, 'passed', r.passed) order by r.number), '[]')
      from public.resolutions r left join public.board_members a on a.id = r.proposed_by left join public.board_members b on b.id = r.seconded_by where r.meeting_id = m.id))
   where id = m.id;
end $$;

create function public.notice_sent(p_meeting uuid, p_count int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.meetings set notice_sent_at = now(), notice_count = p_count where id = p_meeting and signed_at is null and app.can(organization_id, 'governance.meeting.edit');
  if not found then raise exception 'Not possible' using errcode = '42501'; end if;
end $$;

create policy read on public.meetings for select to authenticated using (organization_id in (select app.orgs_can('governance.view')));
create policy add on public.meetings for insert to authenticated with check (organization_id in (select app.orgs_can('governance.meeting.edit')));
create policy edit on public.meetings for update to authenticated using (organization_id in (select app.orgs_can('governance.meeting.edit'))) with check (organization_id in (select app.orgs_can('governance.meeting.edit')));
grant select, insert (organization_id, type_id, title, meets_on, starts_at, held_as, venue, chair_id, secretary_id, agenda, note),
  update (type_id, title, meets_on, starts_at, held_as, venue, chair_id, secretary_id, agenda, note, status, minutes) on public.meetings to authenticated;
create policy read on public.meeting_attendees for select to authenticated using (organization_id in (select app.orgs_can('governance.view')));
create policy add on public.meeting_attendees for insert to authenticated with check (organization_id in (select app.orgs_can('governance.meeting.edit')));
create policy remove on public.meeting_attendees for delete to authenticated using (organization_id in (select app.orgs_can('governance.meeting.edit')));
grant select, delete, insert (organization_id, meeting_id, board_member_id, association_member_id) on public.meeting_attendees to authenticated;
create policy read on public.resolutions for select to authenticated using (organization_id in (select app.orgs_can('governance.view')));
create policy add on public.resolutions for insert to authenticated with check (organization_id in (select app.orgs_can('governance.meeting.edit')));
create policy edit on public.resolutions for update to authenticated using (organization_id in (select app.orgs_can('governance.meeting.edit'))) with check (organization_id in (select app.orgs_can('governance.meeting.edit')));
-- A draft in unsigned minutes may go. A decision taken without a meeting stays on record.
create policy remove on public.resolutions for delete to authenticated using (organization_id in (select app.orgs_can('governance.meeting.edit')) and meeting_id is not null);
grant select, delete, insert (organization_id, resolution_text, decided_on, meeting_id, proposed_by, seconded_by, votes_for, votes_against, abstained, follow_up_by, follow_up_due),
  update (resolution_text, decided_on, meeting_id, proposed_by, seconded_by, votes_for, votes_against, abstained, follow_up_by, follow_up_due, follow_up_done_on) on public.resolutions to authenticated;

revoke all on function app.is_signed(uuid), app.check_meeting(), app.check_attendee(), app.check_resolution() from public;
revoke all on function public.meeting_people(uuid), public.meeting_quorum(uuid), public.set_attendance(uuid, uuid[], uuid[]), public.sign_minutes(uuid), public.notice_sent(uuid, int) from public, anon;
grant execute on function public.meeting_people(uuid), public.meeting_quorum(uuid), public.set_attendance(uuid, uuid[], uuid[]), public.sign_minutes(uuid), public.notice_sent(uuid, int) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'meetings', 210, $json${
  "lists": [
    {"key":"meeting_type","name":"Meeting Type","name_hi":"बैठक का प्रकार","behaviours":["board","general","committee"],"values":[{"key":"board","label":"Board meeting","label_hi":"बोर्ड बैठक","behaviour":"board"},{"key":"annual_general","label":"Annual general meeting","label_hi":"वार्षिक आम सभा","behaviour":"general"},
      {"key":"extraordinary_general","label":"Extraordinary general meeting","label_hi":"असाधारण आम सभा","behaviour":"general"},{"key":"committee","label":"Committee meeting","label_hi":"समिति बैठक","behaviour":"committee"}]}
  ],
  "numbers": [{"key":"resolution","name":"Resolution number","pattern":"R/{FY}/{N}","digits":2,"restart_yearly":true}]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'meetings';
