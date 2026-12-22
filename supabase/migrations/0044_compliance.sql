-- ImpactOS 0044: registrations with their end dates, filings with their due dates, and a memory of the reminders that went out.
-- Dates and form numbers are typed by the NGO. The app does not know the law: a CA confirms them.

create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  type_id uuid not null,
  number text not null check (char_length(btrim(number)) between 1 and 80),
  valid_from date not null,
  -- Empty when it has no end.
  valid_to date,
  file_id uuid,
  remarks text check (char_length(remarks) <= 1000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, type_id, valid_from),
  foreign key (organization_id, type_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, file_id) references public.files (organization_id, id),
  check (valid_to >= valid_from)
);

create table public.compliance_filings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  type_id uuid not null,
  period text not null check (char_length(btrim(period)) between 2 and 60),
  due_on date not null,
  owner_id uuid not null,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'filed')),
  filed_on date,
  acknowledgement text check (char_length(acknowledgement) <= 120),
  file_id uuid,
  remarks text check (char_length(remarks) <= 1000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, type_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, owner_id) references public.organization_members (organization_id, id),
  foreign key (organization_id, file_id) references public.files (organization_id, id),
  check ((status = 'filed') = (filed_on is not null))
);
create unique index compliance_filings_once on public.compliance_filings (organization_id, type_id, lower(period));
create index compliance_filings_due on public.compliance_filings (due_on) where status <> 'filed';

-- Written only by the daily job. With the date, so a new due date is reminded of again.
create table public.compliance_reminders (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  kind text not null check (kind in ('filing', 'registration', 'policy')),
  record_id uuid not null,
  due_on date not null,
  stage text not null,
  sent_at timestamptz not null default now(),
  primary key (kind, record_id, due_on, stage)
);
call app.standard_table('public.registrations');
call app.standard_table('public.compliance_filings');
call app.standard_table('public.compliance_reminders', 'none');

create function app.check_registration() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.registrations;
begin
  if tg_op = 'UPDATE' then o := old; end if;
  if not app.in_list(new.organization_id, new.type_id, 'registration_type', new.type_id is distinct from o.type_id) then raise exception 'Choose from the list' using hint = 'listChoice', detail = 'type_id'; end if;
  if new.file_id is not null and new.file_id is distinct from o.file_id and not app.is_my_file(new.organization_id, new.file_id) then raise exception 'Upload it again' using hint = 'fileMissing', detail = 'file_id'; end if;
  return new;
end $$;
create trigger c_check before insert or update on public.registrations for each row execute function app.check_registration();

create function app.check_filing() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.compliance_filings;
begin
  if tg_op = 'UPDATE' then o := old; end if;
  if not app.in_list(new.organization_id, new.type_id, 'filing_type', new.type_id is distinct from o.type_id) then raise exception 'Choose from the list' using hint = 'listChoice', detail = 'type_id'; end if;
  if new.owner_id is distinct from o.owner_id and not exists (select 1 from public.organization_members m where m.id = new.owner_id and m.organization_id = new.organization_id and m.status = 'active') then raise exception 'Choose someone' using hint = 'listChoice', detail = 'owner_id'; end if;
  if new.file_id is not null and new.file_id is distinct from o.file_id and not app.is_my_file(new.organization_id, new.file_id) then raise exception 'Upload it again' using hint = 'fileMissing', detail = 'file_id'; end if;
  if new.status = 'filed' then
    if new.filed_on is null then raise exception 'Enter the date' using hint = 'required', detail = 'filed_on'; end if;
    if new.filed_on > app.today() then raise exception 'The date is in the future' using hint = 'dateFuture', detail = 'filed_on'; end if;
  else new.filed_on := null; new.acknowledgement := null; end if;
  return new;
end $$;
create trigger c_check before insert or update on public.compliance_filings for each row execute function app.check_filing();

do $$
declare t text;
begin
  foreach t in array array['registrations', 'compliance_filings'] loop
    execute format('create policy read on public.%I for select to authenticated using (organization_id in (select app.orgs_can(''governance.view'')))', t);
    execute format('create policy add on public.%I for insert to authenticated with check (organization_id in (select app.orgs_can(''governance.compliance.edit'')))', t);
    execute format('create policy edit on public.%I for update to authenticated using (organization_id in (select app.orgs_can(''governance.compliance.edit''))) with check (organization_id in (select app.orgs_can(''governance.compliance.edit'')))', t);
  end loop;
end $$;
create policy remove on public.registrations for delete to authenticated using (organization_id in (select app.orgs_can('governance.compliance.edit')));
-- What was filed stays on record.
create policy remove on public.compliance_filings for delete to authenticated using (organization_id in (select app.orgs_can('governance.compliance.edit')) and status <> 'filed');
grant select, delete, insert (organization_id, type_id, number, valid_from, valid_to, file_id, remarks), update (type_id, number, valid_from, valid_to, file_id, remarks) on public.registrations to authenticated;
grant select, delete, insert (organization_id, type_id, period, due_on, owner_id, status, filed_on, acknowledgement, file_id, remarks),
  update (type_id, period, due_on, owner_id, status, filed_on, acknowledgement, file_id, remarks) on public.compliance_filings to authenticated;

-- A registration that was renewed has a newer row of the same type, and needs no reminder.
create function app.renewed(r public.registrations) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.registrations n where n.organization_id = r.organization_id and n.type_id = r.type_id and n.id <> r.id and coalesce(n.valid_to, 'infinity') > coalesce(r.valid_to, 'infinity')) $$;

-- What needs a reminder today and has not had it: 30, 7 and 1 days before a filing, then every week for three months.
create function public.compliance_due(p_org uuid default null) returns table (organization_id uuid, kind text, record_id uuid, name text, period text, due_on date, days int, stage text, owner_user uuid)
language sql stable security definer set search_path = '' as $$
  select x.* from (
    select f.organization_id, 'filing', f.id, v.label, f.period, f.due_on, f.due_on - app.today(),
           case when f.due_on < app.today() then 'late' || least((app.today() - f.due_on - 1) / 7, 12) when f.due_on <= app.today() + 1 then 'd1' when f.due_on <= app.today() + 7 then 'd7' else 'd30' end, m.user_id
      from public.compliance_filings f join public.lookup_values v on v.id = f.type_id left join public.organization_members m on m.id = f.owner_id and m.status = 'active'
     where f.status <> 'filed' and f.due_on <= app.today() + 30
    union all
    select r.organization_id, 'registration', r.id, v.label, null, r.valid_to, r.valid_to - app.today(),
           case when r.valid_to < app.today() then 'late' when r.valid_to <= app.today() + 7 then 'd7' when r.valid_to <= app.today() + 30 then 'd30' when r.valid_to <= app.today() + 90 then 'd90' else 'd180' end, null
      from public.registrations r join public.lookup_values v on v.id = r.type_id where r.valid_to <= app.today() + 180 and not app.renewed(r)
    union all
    select p.organization_id, 'policy', p.id, p.title, null, p.review_on, p.review_on - app.today(), case when p.review_on < app.today() then 'late' else 'd30' end, null
      from public.policies p where p.active and p.review_on <= app.today() + 30
  ) x (organization_id, kind, record_id, name, period, due_on, days, stage, owner_user)
   where (p_org is null or x.organization_id = p_org) and app.org_has_module(x.organization_id, 'governance')
     and not exists (select 1 from public.compliance_reminders s where s.kind = x.kind and s.record_id = x.record_id and s.due_on = x.due_on and s.stage = x.stage)
   order by x.organization_id, x.due_on, x.name $$;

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
      or exists (select 1 from public.donor_entries e where e.data @? format('$.* ? (@ == "%s")', p_file)::jsonpath)
      or exists (select 1 from public.employees e where e.photo_file_id = p_file)
      or exists (select 1 from public.employee_entries e where e.data @? format('$.* ? (@ == "%s")', p_file)::jsonpath)
      or exists (select 1 from public.volunteer_activities a where a.file_id = p_file)
      or exists (select 1 from public.board_members b where b.photo_file_id = p_file)
      or exists (select 1 from public.policies p where p.file_id = p_file)
      or exists (select 1 from public.registrations r where r.file_id = p_file)
      or exists (select 1 from public.compliance_filings c where c.file_id = p_file) $$;

revoke all on function app.check_registration(), app.check_filing(), app.renewed(public.registrations) from public;
revoke all on function public.compliance_due(uuid) from public, anon, authenticated;
grant execute on function public.compliance_due(uuid) to service_role;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'compliance', 230, $json${
  "lists": [
    {"key":"registration_type","name":"Registration Type","name_hi":"पंजीकरण का प्रकार","values":[{"key":"12a","label":"12A"},{"key":"80g","label":"80G"},{"key":"csr1","label":"CSR-1"},{"key":"fcra","label":"FCRA"},{"key":"ngo_darpan","label":"NGO Darpan","label_hi":"एनजीओ दर्पण"},{"key":"pan","label":"PAN","label_hi":"पैन"},{"key":"tan","label":"TAN","label_hi":"टैन"},
      {"key":"gst","label":"GST","label_hi":"जीएसटी"},{"key":"deed","label":"Society or trust deed","label_hi":"सोसाइटी या ट्रस्ट विलेख"},{"key":"pf","label":"PF","label_hi":"पीएफ"},{"key":"esi","label":"ESI","label_hi":"ईएसआई"}]},
    {"key":"filing_type","name":"Filing Type","name_hi":"दाख़िले का प्रकार","values":[{"key":"itr7","label":"Income tax return (ITR-7)","label_hi":"आयकर रिटर्न (ITR-7)"},{"key":"audit","label":"Audit report (Form 10B/10BB)","label_hi":"ऑडिट रिपोर्ट (फ़ॉर्म 10B/10BB)"},{"key":"10bd","label":"Donation statement (Form 10BD)","label_hi":"दान विवरण (फ़ॉर्म 10BD)"},
      {"key":"fc4","label":"FCRA annual return (FC-4)","label_hi":"एफ़सीआरए वार्षिक रिटर्न (FC-4)"},{"key":"tds","label":"TDS return","label_hi":"टीडीएस रिटर्न"},{"key":"pf_esi","label":"PF and ESI return","label_hi":"पीएफ और ईएसआई रिटर्न"},{"key":"annual","label":"Society or trust annual filing","label_hi":"सोसाइटी या ट्रस्ट का वार्षिक दाख़िला"}]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'compliance';
