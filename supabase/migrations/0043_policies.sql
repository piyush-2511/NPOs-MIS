-- ImpactOS 0043: policies of the NGO, and who has accepted which version. Staff read and accept them with their own login;
-- for board members, who often have none, the office records the signed paper.

create table public.policies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 160),
  category_id uuid not null,
  version text not null check (char_length(btrim(version)) between 1 and 20),
  approved_on date,
  approved_by uuid,
  review_on date not null,
  applies_to text not null default 'everyone' check (applies_to in ('everyone', 'staff', 'board', 'volunteers')),
  summary text check (char_length(summary) <= 5000),
  collect_declarations boolean not null default false,
  file_id uuid,
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, category_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, approved_by) references public.board_members (organization_id, id),
  foreign key (organization_id, file_id) references public.files (organization_id, id),
  -- Volunteers have no login and are not known here.
  check (not collect_declarations or applies_to <> 'volunteers')
);
create unique index policies_title on public.policies (organization_id, lower(title));

create table public.policy_acceptances (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  policy_id uuid not null,
  version text not null,
  board_member_id uuid,
  member_id uuid,
  accepted_on date not null default app.today(),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique nulls not distinct (policy_id, version, board_member_id, member_id),
  foreign key (organization_id, policy_id) references public.policies (organization_id, id) on delete cascade,
  foreign key (organization_id, board_member_id) references public.board_members (organization_id, id),
  foreign key (organization_id, member_id) references public.organization_members (organization_id, id) on delete cascade,
  check (num_nonnulls(board_member_id, member_id) = 1)
);
call app.standard_table('public.policies');
call app.standard_table('public.policy_acceptances');

create function app.check_policy() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.policies;
begin
  if tg_op = 'UPDATE' then o := old; end if;
  new.version := btrim(new.version);
  if not app.in_list(new.organization_id, new.category_id, 'policy_category', new.category_id is distinct from o.category_id) then raise exception 'Choose from the list' using hint = 'listChoice', detail = 'category_id'; end if;
  if new.approved_on > app.today() then raise exception 'The date is in the future' using hint = 'dateFuture', detail = 'approved_on'; end if;
  if new.review_on < new.approved_on then raise exception 'Too early' using hint = 'endBeforeStart', detail = 'review_on'; end if;
  if new.file_id is not null and new.file_id is distinct from o.file_id and not app.is_my_file(new.organization_id, new.file_id) then raise exception 'Upload it again' using hint = 'fileMissing', detail = 'file_id'; end if;
  -- People accepted a text. Another text needs another version, and then everyone accepts again.
  if tg_op = 'UPDATE' and new.version = o.version and new.file_id is distinct from o.file_id and exists (select 1 from public.policy_acceptances where policy_id = o.id and version = o.version) then
    raise exception 'A new text needs a new version' using hint = 'policyVersion', detail = 'version'; end if;
  return new;
end $$;
create trigger c_check before insert or update on public.policies for each row execute function app.check_policy();

create policy read on public.policies for select to authenticated
  using (organization_id in (select app.orgs_can('governance.view')) or (active and applies_to in ('everyone', 'staff') and organization_id in (select app.my_orgs())));
create policy add on public.policies for insert to authenticated with check (organization_id in (select app.orgs_can('governance.policy.edit')));
create policy edit on public.policies for update to authenticated using (organization_id in (select app.orgs_can('governance.policy.edit'))) with check (organization_id in (select app.orgs_can('governance.policy.edit')));
grant select, insert (organization_id, title, category_id, version, approved_on, approved_by, review_on, applies_to, summary, collect_declarations, file_id, active),
  update (title, category_id, version, approved_on, approved_by, review_on, applies_to, summary, collect_declarations, file_id, active) on public.policies to authenticated;
create policy read on public.policy_acceptances for select to authenticated using (organization_id in (select app.orgs_can('governance.view')) or member_id in (select app.my_member_ids()));
grant select on public.policy_acceptances to authenticated;

-- Everyone who should accept each policy, and since when they have.
create function public.policy_people(p_org uuid, p_policy uuid default null) returns table (policy_id uuid, board_member_id uuid, member_id uuid, name text, accepted_on date)
language sql stable security definer set search_path = '' as $$
  select p.id, b.id, null::uuid, b.name, a.accepted_on
    from public.policies p join public.board_members b on b.organization_id = p.organization_id and b.starts_on <= app.today() and coalesce(b.ends_on, 'infinity') >= app.today()
    left join public.policy_acceptances a on a.policy_id = p.id and a.version = p.version and a.board_member_id = b.id
   where p.organization_id = p_org and p.active and p.collect_declarations and p.applies_to in ('everyone', 'board') and (p_policy is null or p.id = p_policy) and app.can(p_org, 'governance.view')
  union all
  select p.id, null, m.id, f.full_name, a.accepted_on
    from public.policies p join public.organization_members m on m.organization_id = p.organization_id and m.status = 'active' join public.profiles f on f.id = m.user_id
    left join public.policy_acceptances a on a.policy_id = p.id and a.version = p.version and a.member_id = m.id
   where p.organization_id = p_org and p.active and p.collect_declarations and p.applies_to in ('everyone', 'staff') and (p_policy is null or p.id = p_policy) and app.can(p_org, 'governance.view') $$;
create function public.policy_counts(p_org uuid) returns table (policy_id uuid, accepted bigint, expected bigint)
language sql stable security invoker set search_path = '' as $$ select p.policy_id, count(p.accepted_on), count(*) from public.policy_people(p_org) p group by 1 $$;

-- The papers that board members have signed. Those who are not in the list are taken out again.
create function public.set_declarations(p_policy uuid, p_board uuid[], p_on date) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.policies;
begin
  select * into p from public.policies where id = p_policy for update;
  if not found or not app.can(p.organization_id, 'governance.policy.edit') then raise exception 'You cannot record declarations' using errcode = '42501'; end if;
  if not p.active or not p.collect_declarations or p.applies_to not in ('everyone', 'board') then raise exception 'Not for this policy' using errcode = '22023'; end if;
  if p_on is null or p_on > app.today() then raise exception 'The date is in the future' using hint = 'dateFuture', detail = 'on'; end if;
  if exists (select 1 from unnest(p_board) x where not exists (select 1 from public.board_members b where b.id = x and b.organization_id = p.organization_id)) then raise exception 'Not on the board' using errcode = '22023'; end if;
  delete from public.policy_acceptances where policy_id = p.id and version = p.version and board_member_id is not null and board_member_id <> all (coalesce(p_board, '{}'));
  insert into public.policy_acceptances (organization_id, policy_id, version, board_member_id, accepted_on) select p.organization_id, p.id, p.version, x, p_on from unnest(p_board) x on conflict do nothing;
end $$;

create function public.accept_policy(p_policy uuid, p_version text) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.policies; v_me uuid;
begin
  select * into p from public.policies where id = p_policy for share;
  v_me := app.my_member_id(p.organization_id);
  if v_me is null or not p.active or not p.collect_declarations or p.applies_to not in ('everyone', 'staff') then raise exception 'Not for you' using errcode = '42501'; end if;
  -- The person accepts what was on the screen, not a text that replaced it meanwhile.
  if p.version is distinct from p_version then raise exception 'There is a new version' using hint = 'policyNewer'; end if;
  insert into public.policy_acceptances (organization_id, policy_id, version, member_id) values (p.organization_id, p.id, p.version, v_me) on conflict do nothing;
end $$;

create function public.my_policies(p_org uuid) returns table (id uuid, title text, version text, summary text, file_id uuid, approved_on date, collect_declarations boolean, accepted_on date)
language sql stable security definer set search_path = '' as $$
  select p.id, p.title, p.version, p.summary, p.file_id, p.approved_on, p.collect_declarations, a.accepted_on
    from public.policies p left join public.policy_acceptances a on a.policy_id = p.id and a.version = p.version and a.member_id = app.my_member_id(p_org)
   where p.organization_id = p_org and p_org in (select app.my_orgs()) and app.org_has_module(p_org, 'governance') and p.active and p.applies_to in ('everyone', 'staff')
   order by (p.collect_declarations and a.accepted_on is null) desc, p.title $$;

revoke all on function app.check_policy() from public;
revoke all on function public.policy_people(uuid, uuid), public.policy_counts(uuid), public.set_declarations(uuid, uuid[], date), public.accept_policy(uuid, text), public.my_policies(uuid) from public, anon;
grant execute on function public.policy_people(uuid, uuid), public.policy_counts(uuid), public.set_declarations(uuid, uuid[], date), public.accept_policy(uuid, text), public.my_policies(uuid) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'policies', 220, $json${
  "lists": [
    {"key":"policy_category","name":"Policy Category","name_hi":"नीति की श्रेणी","values":[{"key":"people","label":"People","label_hi":"लोग"},{"key":"finance","label":"Finance","label_hi":"वित्त"},{"key":"safeguarding","label":"Safeguarding","label_hi":"सुरक्षा और संरक्षण"},{"key":"governance","label":"Governance","label_hi":"शासन"},{"key":"data_it","label":"Data and IT","label_hi":"डेटा और आईटी"}]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'policies';
