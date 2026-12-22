-- ImpactOS 0045: the papers that CSR, government and foreign funders often ask for, and the numbers of the overview.
-- The list belongs to the NGO: it can add its own papers and hide others. What the app can see is answered by itself.

create table public.readiness_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  section text not null check (section in ('about', 'registrations', 'board', 'money', 'team', 'work')),
  label text not null check (char_length(btrim(label)) between 2 and 160),
  label_hi text check (char_length(label_hi) <= 160),
  must_have boolean not null default false,
  -- Which check of the app answers it. Empty for papers the app knows nothing about.
  auto_key text,
  -- Empty: use the check of the app, or "no" when there is none.
  answer text check (answer in ('yes', 'partly', 'no', 'not_needed')),
  note text check (char_length(note) <= 500),
  active boolean not null default true,
  sort int not null default 1000,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id)
);
create unique index readiness_items_label on public.readiness_items (organization_id, lower(label));
call app.standard_table('public.readiness_items');
create policy read on public.readiness_items for select to authenticated using (organization_id in (select app.orgs_can('governance.view')));
create policy add on public.readiness_items for insert to authenticated with check (organization_id in (select app.orgs_can('governance.compliance.edit')));
create policy edit on public.readiness_items for update to authenticated using (organization_id in (select app.orgs_can('governance.compliance.edit'))) with check (organization_id in (select app.orgs_can('governance.compliance.edit')));
grant select, insert (organization_id, section, label, label_hi, must_have, note), update (section, label, label_hi, must_have, answer, note, active) on public.readiness_items to authenticated;

-- The checks. Yes or no only, so a person in Governance learns nothing about staff, photos or money.
create function app.readiness_seen(p_org uuid) returns setof text
language sql stable security definer set search_path = '' as $$
  select v.key from public.registrations r join public.lookup_values v on v.id = r.type_id where r.organization_id = p_org and coalesce(r.valid_to, 'infinity') >= app.today()
  union select 'board' from public.board_members b where b.organization_id = p_org and b.starts_on <= app.today() and coalesce(b.ends_on, 'infinity') >= app.today() having count(*) >= 3
  union select 'minutes' from public.meetings m where m.organization_id = p_org and m.signed_at is not null and m.meets_on > app.today() - 365
  union select x.key from public.policies p join (values ('posh', '(harass|उत्पीड़न)'), ('child', '(child|safeguard|बाल|बच्च)'), ('procurement', '(procure|purchase|ख़रीद|खरीद)'), ('conflict', '(conflict|हित)')) x (key, words) on p.title ~* x.words where p.organization_id = p_org and p.active
  union select 'address' from public.organization_details d where d.organization_id = p_org and d.address_1 is not null and d.pin_code is not null
  union select 'budgets' from public.program_budget_heads b where b.organization_id = p_org
  union select 'staff' from public.employees e where e.organization_id = p_org and app.behaviour(e.status_id) = 'active'
  union select 'photos' from public.photos p where p.organization_id = p_org and p.usable
  union select 'numbers' from public.beneficiaries b where b.organization_id = p_org $$;

create function public.readiness(p_org uuid) returns table (id uuid, section text, label text, label_hi text, must_have boolean, auto boolean, answer text, result text, note text, active boolean)
language sql stable security definer set search_path = '' as $$
  with seen as materialized (select k from app.readiness_seen(p_org) k)
  select i.id, i.section, i.label, i.label_hi, i.must_have, i.auto_key in (select k from seen), i.answer, coalesce(i.answer, case when i.auto_key in (select k from seen) then 'yes' else 'no' end), i.note, i.active
    from public.readiness_items i where i.organization_id = p_org and app.can(p_org, 'governance.view')
   order by array_position(array['about', 'registrations', 'board', 'money', 'team', 'work'], i.section), i.sort, i.label $$;

create function public.governance_numbers(p_org uuid) returns table (key text, n bigint)
language sql stable security invoker set search_path = '' as $$
  select 'board', count(*) from public.board_members where organization_id = p_org and starts_on <= app.today() and coalesce(ends_on, 'infinity') >= app.today()
  union all select 'resolutions', count(*) from public.resolutions where organization_id = p_org and decided_on >= app.year_start(p_org, app.today())
  union all select 'policies', count(*) from public.policies where organization_id = p_org and active and review_on < app.today()
  union all select 'overdue', count(*) from public.compliance_filings where organization_id = p_org and status <> 'filed' and due_on < app.today()
  union all select 'fees', count(*) from public.members_with_fees(p_org) where fee_status = 'due' $$;

create function app.add_readiness(p_org uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.readiness_items where organization_id = p_org) then return; end if;
  insert into public.readiness_items (organization_id, section, label, label_hi, must_have, auto_key, sort)
  select p_org, x.section, x.label, x.label_hi, x.must, x.auto, row_number() over () * 10 from (values
    ('about', 'Registration certificate', 'पंजीकरण प्रमाणपत्र', true, 'deed'), ('about', 'Short history and year started', 'संक्षिप्त इतिहास और स्थापना वर्ष', true, null), ('about', 'Office address proof', 'कार्यालय के पते का प्रमाण', true, null),
    ('about', 'Bank details or cancelled cheque', 'बैंक विवरण या रद्द चेक', true, null), ('about', 'Organisation chart', 'संगठन चार्ट', false, null),
    ('registrations', '12A registration', '12A पंजीकरण', true, '12a'), ('registrations', '80G approval', '80G स्वीकृति', true, '80g'), ('registrations', 'PAN card', 'पैन कार्ड', true, 'pan'), ('registrations', 'CSR-1 registration', 'CSR-1 पंजीकरण', false, 'csr1'),
    ('registrations', 'NGO Darpan ID', 'एनजीओ दर्पण आईडी', false, 'ngo_darpan'), ('registrations', 'FCRA registration', 'एफ़सीआरए पंजीकरण', false, 'fcra'),
    ('board', 'List of board members or trustees', 'बोर्ड सदस्यों या न्यासियों की सूची', true, 'board'), ('board', 'Minutes of the last year', 'पिछले साल के कार्यवृत्त', false, 'minutes'), ('board', 'Board members not related to each other', 'बोर्ड सदस्य आपस में रिश्तेदार नहीं', false, null),
    ('money', 'Audited accounts, last 3 years', 'पिछले 3 साल के ऑडिट किए खाते', true, null), ('money', 'Income tax returns, last 3 years', 'पिछले 3 साल के आयकर रिटर्न', true, null), ('money', 'Audit report in Form 10B or 10BB', 'फ़ॉर्म 10B या 10BB में ऑडिट रिपोर्ट', true, null),
    ('money', 'This year''s budget for the whole NGO', 'पूरी संस्था का इस साल का बजट', false, null), ('money', 'Budget for each project', 'हर परियोजना का बजट', false, 'budgets'), ('money', 'Past grants and who funded you', 'पिछले अनुदान और दाता', false, null),
    ('team', 'Sexual harassment policy', 'यौन उत्पीड़न नीति', true, 'posh'), ('team', 'Child protection policy', 'बाल संरक्षण नीति', false, 'child'), ('team', 'Finance and procurement policy', 'वित्त और ख़रीद नीति', false, 'procurement'), ('team', 'Conflict of interest policy', 'हितों के टकराव की नीति', false, 'conflict'),
    ('team', 'Staff list with roles', 'पदों सहित कर्मचारी सूची', false, 'staff'),
    ('work', 'Annual report, last 2 years', 'पिछले 2 साल की वार्षिक रिपोर्ट', true, null), ('work', 'Photos of your work with consent', 'सहमति के साथ काम की तस्वीरें', false, 'photos'), ('work', 'Impact numbers for each project', 'हर परियोजना के असर के आँकड़े', false, 'numbers'), ('work', 'Letters from communities or government', 'समुदाय या सरकार के पत्र', false, null)
  ) x (section, label, label_hi, must, auto);
end $$;
create function app.readiness_switched_on() returns trigger
language plpgsql security definer set search_path = '' as $$ begin perform app.add_readiness(new.organization_id); return null; end $$;
create trigger i_readiness after insert on public.organization_modules for each row when (new.module = 'governance') execute function app.readiness_switched_on();
select app.add_readiness(organization_id) from public.organization_modules where module = 'governance';

revoke all on function app.readiness_seen(uuid), app.add_readiness(uuid), app.readiness_switched_on() from public;
revoke all on function public.readiness(uuid), public.governance_numbers(uuid) from public, anon;
grant execute on function public.readiness(uuid), public.governance_numbers(uuid) to authenticated;
