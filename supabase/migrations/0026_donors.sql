-- ImpactOS 0026: donors, the second record built on the flexible set-up in 0005. It works like beneficiaries (0007):
-- the columns are what the app itself needs, every other field is in "data" and is defined by the NGO's admin.
-- PAN and other ID numbers are encrypted by the server and kept in their own table.

insert into public.permissions values
  ('fundraising.donor.view', 'fundraising', 'See donors', 10),
  ('fundraising.donor.add', 'fundraising', 'Add donors', 11),
  ('fundraising.donor.edit', 'fundraising', 'Edit donors and link them to beneficiaries', 12),
  ('fundraising.donor.private', 'fundraising', 'See and edit PAN and private tabs of donors', 13),
  ('fundraising.donation.view', 'fundraising', 'See donations and receipts', 20),
  ('fundraising.donation.add', 'fundraising', 'Record and edit donations', 21),
  ('fundraising.donation.status', 'fundraising', 'Change the status of donations', 22),
  ('fundraising.receipt', 'fundraising', 'Give, email and cancel receipts', 23),
  ('fundraising.engagement', 'fundraising', 'Record calls, letters and proposals', 30),
  ('fundraising.report.view', 'fundraising', 'See the donation summary and donor reports', 40),
  ('fundraising.setup', 'fundraising', 'Change receipt wording and Finance accounts for donations', 50);
insert into public.entities values ('donor', 'fundraising', 'Donor', 'fundraising.donor.private');

create table public.donors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  file_no text not null,
  type_id uuid not null,
  name text not null check (char_length(btrim(name)) between 2 and 160),
  registered_on date not null default current_date,
  status_id uuid not null,
  -- Behaves as local or foreign. Foreign gifts get their own receipt numbers and Finance account (FCRA).
  tax_status_id uuid not null,
  phone text,
  email text,
  data jsonb not null default '{}' check (pg_column_size(data) < 65536),
  trashed_at timestamptz,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, file_no),
  foreign key (organization_id, type_id) references public.record_types (organization_id, id),
  foreign key (organization_id, status_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, tax_status_id) references public.lookup_values (organization_id, id)
);
create index donors_registered on public.donors (organization_id, registered_on desc);
create index donors_type on public.donors (type_id);
create index donors_name on public.donors using gin (name extensions.gin_trgm_ops);

create table public.donor_private (
  donor_id uuid primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  pan_encrypted text,
  pan_last4 text check (pan_last4 ~ '^[0-9]{3}[A-Z]$'),
  -- A keyed hash, so the same PAN is found again without opening the encrypted ones.
  pan_hash text,
  other_id_type text check (other_id_type in ('passport', 'voter_id', 'driving_licence', 'tax_id', 'ration_card')),
  other_id_encrypted text,
  other_id_last4 text check (char_length(other_id_last4) <= 4),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check ((pan_encrypted is null) = (pan_last4 is null) and (pan_encrypted is null) = (pan_hash is null)),
  check ((other_id_type is null) = (other_id_encrypted is null) and (other_id_type is null) = (other_id_last4 is null)),
  unique (organization_id, pan_hash),
  foreign key (organization_id, donor_id) references public.donors (organization_id, id) on delete cascade
);

create table public.donor_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  donor_id uuid not null,
  section_id uuid not null,
  is_list boolean not null default false,
  data jsonb not null default '{}' check (pg_column_size(data) < 65536),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, donor_id) references public.donors (organization_id, id) on delete cascade,
  foreign key (organization_id, section_id) references public.form_sections (organization_id, id)
);
create unique index donor_entries_single on public.donor_entries (donor_id, section_id) where not is_list;
create index donor_entries_list on public.donor_entries (donor_id, section_id);
create index donor_entries_data on public.donor_entries using gin (data jsonb_path_ops);

call app.standard_table('public.donors');
call app.standard_table('public.donor_private', 'names_only');
call app.standard_table('public.donor_entries', 'by_section');
create trigger b_lock before update on public.donor_private for each row execute function app.lock_columns('donor_id');

-- Gives the donor number and checks everything against the admin's form.
create function app.check_donor() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_new jsonb; v_old jsonb;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and not app.can(new.organization_id, 'fundraising.donor.add') then
      raise exception 'You cannot add a donor here' using errcode = '42501';
    end if;
    new.file_no := app.next_number(new.organization_id, 'donor');
  else
    new.file_no := old.file_no;
    v_old := to_jsonb(old);
  end if;
  if new.type_id is distinct from (case when tg_op = 'UPDATE' then old.type_id end) and not exists (
      select 1 from public.record_types t where t.id = new.type_id and t.organization_id = new.organization_id and t.entity = 'donor' and t.active) then
    raise exception 'Choose a type of donor from the list' using errcode = '22023', detail = 'type_id';
  end if;
  v_new := to_jsonb(new);
  perform app.check_form(new.organization_id, 'donor', new.type_id, null, new.data, v_new,
    v_old -> 'data', v_old, tg_op = 'INSERT' or new.data is distinct from old.data or new.type_id <> old.type_id);
  return new;
end $$;
create trigger c_check before insert or update on public.donors for each row execute function app.check_donor();

create function app.check_donor_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.form_sections; v_type uuid;
begin
  if auth.uid() is not null and not app.can(new.organization_id, 'fundraising.donor.edit') then
    raise exception 'You cannot edit this donor' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and (new.section_id <> old.section_id or new.donor_id <> old.donor_id) then
    raise exception 'This entry cannot move to another tab or donor' using errcode = '22023';
  end if;
  select * into s from public.form_sections where id = new.section_id and organization_id = new.organization_id;
  select type_id into v_type from public.donors where id = new.donor_id and organization_id = new.organization_id;
  if s.entity is distinct from 'donor' or s.storage = 'main' then
    raise exception 'That tab is not part of the donor file' using errcode = '22023';
  end if;
  if tg_op = 'INSERT' and (not s.active or (
      exists (select 1 from public.form_section_types x where x.section_id = s.id)
      and not exists (select 1 from public.form_section_types x where x.section_id = s.id and x.type_id = v_type))) then
    raise exception '"%" is not used for this type of donor', s.name using errcode = '22023';
  end if;
  new.is_list := s.storage = 'list';
  perform app.check_form(new.organization_id, 'donor', v_type, s.id, new.data, '{}',
    case when tg_op = 'UPDATE' then old.data end, null, true);
  return new;
end $$;
create trigger c_check before insert or update on public.donor_entries for each row execute function app.check_donor_entry();

-- ---------- rules ----------
create policy read on public.donors for select to authenticated using (organization_id in (select app.orgs_can('fundraising.donor.view')));
create policy add on public.donors for insert to authenticated with check (organization_id in (select app.orgs_can('fundraising.donor.add')));
create policy edit on public.donors for update to authenticated
  using (organization_id in (select app.orgs_can('fundraising.donor.edit'))) with check (organization_id in (select app.orgs_can('fundraising.donor.edit')));
grant select, insert (organization_id, type_id, name, registered_on, status_id, tax_status_id, phone, email, data),
  update (type_id, name, registered_on, status_id, tax_status_id, phone, email, data, trashed_at) on public.donors to authenticated;

create policy read on public.donor_private for select to authenticated
  using (organization_id in (select app.orgs_can('fundraising.donor.private')) and exists (select 1 from public.donors d where d.id = donor_id));
create policy add on public.donor_private for insert to authenticated
  with check (organization_id in (select app.orgs_can('fundraising.donor.private')) and organization_id in (select app.orgs_can('fundraising.donor.edit'))
              and exists (select 1 from public.donors d where d.id = donor_id));
create policy edit on public.donor_private for update to authenticated
  using (organization_id in (select app.orgs_can('fundraising.donor.private')) and organization_id in (select app.orgs_can('fundraising.donor.edit')))
  with check (organization_id in (select app.orgs_can('fundraising.donor.private')));
grant select, insert, update on public.donor_private to authenticated;

create policy read on public.donor_entries for select to authenticated using (
  exists (select 1 from public.donors d where d.id = donor_id)
  and exists (select 1 from public.form_sections s where s.id = section_id
               and (not s.is_private or s.organization_id in (select app.orgs_can('fundraising.donor.private')))));
create policy add on public.donor_entries for insert to authenticated with check (
  organization_id in (select app.orgs_can('fundraising.donor.edit'))
  and exists (select 1 from public.donors d where d.id = donor_id)
  and exists (select 1 from public.form_sections s where s.id = section_id
               and (not s.is_private or s.organization_id in (select app.orgs_can('fundraising.donor.private')))));
create policy edit on public.donor_entries for update to authenticated
  using (organization_id in (select app.orgs_can('fundraising.donor.edit'))) with check (organization_id in (select app.orgs_can('fundraising.donor.edit')));
create policy remove on public.donor_entries for delete to authenticated using (organization_id in (select app.orgs_can('fundraising.donor.edit')));
grant select, insert (organization_id, donor_id, section_id, data), update (data), delete on public.donor_entries to authenticated;

-- ---------- the funder of a program and of a camp ----------
-- "funder" stays as text, because Program staff may not see the donor list. It is filled from the donor when one is chosen.
alter table public.programs add column donor_id uuid, add foreign key (organization_id, donor_id) references public.donors (organization_id, id);
alter table public.camps add column donor_id uuid, add foreign key (organization_id, donor_id) references public.donors (organization_id, id);
create index programs_donor on public.programs (donor_id) where donor_id is not null;
create index camps_donor on public.camps (donor_id) where donor_id is not null;
create function app.fill_funder() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.donor_id is not null and (tg_op = 'INSERT' or new.donor_id is distinct from old.donor_id) and auth.uid() is not null
     and not app.can(new.organization_id, 'fundraising.donor.view') then
    raise exception 'You cannot choose a donor' using errcode = '42501';
  end if;
  if new.donor_id is not null then
    new.funder := (select d.name from public.donors d where d.id = new.donor_id and d.organization_id = new.organization_id);
  end if;
  return new;
end $$;
create trigger b_funder before insert or update on public.programs for each row execute function app.fill_funder();
create trigger b_funder before insert or update on public.camps for each row execute function app.fill_funder();
grant insert (donor_id), update (donor_id) on public.programs to authenticated;
grant insert (donor_id), update (donor_id) on public.camps to authenticated;

create function app.donor_renamed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.programs set funder = new.name where donor_id = new.id;
  update public.camps set funder = new.name where donor_id = new.id;
  return null;
end $$;
create trigger d_renamed after update of name on public.donors for each row when (old.name is distinct from new.name) execute function app.donor_renamed();

-- Birthdays and other special days of the coming days. The year does not matter; 29 February counts as 28 February.
create function public.upcoming_occasions(p_org uuid, p_days int default 30) returns table (donor_id uuid, name text, phone text, email text, occasion text, relationship text, falls_on date)
language sql stable security invoker set search_path = '' as $$
  with days as (
    select d.id, d.name, d.phone, d.email, e.data ->> 'occasions__type' as occasion, e.data ->> 'occasions__relationship' as relationship, e.data ->> 'occasions__date' as day
      from public.donor_entries e join public.donors d on d.id = e.donor_id
     where d.organization_id = p_org and d.trashed_at is null and e.data ->> 'occasions__date' ~ '^\d{4}-\d{2}-\d{2}$'
    union all
    select d.id, d.name, d.phone, d.email, 'birthday', 'self', d.data ->> 'date_of_birth'
      from public.donors d where d.organization_id = p_org and d.trashed_at is null and d.data ->> 'date_of_birth' ~ '^\d{4}-\d{2}-\d{2}$'),
  next as (
    select x.*, (x.day::date + make_interval(years => extract(year from app.today())::int - extract(year from x.day::date)::int
                 + case when to_char(x.day::date, 'MMDD') < to_char(app.today(), 'MMDD') then 1 else 0 end))::date as falls_on from days x)
  select distinct id, name, phone, email, occasion, relationship, falls_on from next
   where falls_on between app.today() and app.today() + least(greatest(p_days, 1), 366) order by falls_on, name $$;

create or replace function public.can_open_file(p_file uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.files f where f.id = p_file)
      or exists (select 1 from public.finance_entries e where e.file_id = p_file)
      or exists (select 1 from public.expense_claim_bills b where b.file_id = p_file)
      or exists (select 1 from public.beneficiaries b where b.photo_file_id = p_file)
      or exists (select 1 from public.beneficiary_entries e where e.data @? format('$.* ? (@ == "%s")', p_file)::jsonpath)
      or exists (select 1 from public.beneficiary_consents c where c.file_id = p_file)
      or exists (select 1 from public.camps c where c.file_id = p_file)
      or exists (select 1 from public.external_programs x where x.file_id = p_file)
      or exists (select 1 from public.donor_entries e where e.data @? format('$.* ? (@ == "%s")', p_file)::jsonpath) $$;

revoke all on function app.check_donor(), app.check_donor_entry(), app.fill_funder(), app.donor_renamed() from public;
revoke all on function public.upcoming_occasions(uuid, int) from public, anon;
grant execute on function public.upcoming_occasions(uuid, int) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'donors', 110, $json${
  "lists": [
    {"key":"donor_status","name":"Donor Status","name_hi":"दाता की स्थिति","behaviours":["open","closed"],"values":[
      {"key":"active","label":"Active","label_hi":"सक्रिय","behaviour":"open"},{"key":"prospect","label":"Prospect","label_hi":"संभावित","behaviour":"open"},
      {"key":"inactive","label":"Inactive","label_hi":"निष्क्रिय","behaviour":"closed"}]},
    {"key":"donor_tax_status","name":"Donor Tax Status","name_hi":"दाता की कर स्थिति","behaviours":["local","foreign"],"values":[
      {"key":"local","label":"Indian","label_hi":"भारतीय","behaviour":"local"},{"key":"nri","label":"NRI with an Indian passport","label_hi":"भारतीय पासपोर्ट वाले एनआरआई","behaviour":"local"},
      {"key":"foreign","label":"Foreign","label_hi":"विदेशी","behaviour":"foreign"}]},
    {"key":"donor_title","name":"Title","name_hi":"संबोधन","values":[{"key":"mr","label":"Mr"},{"key":"mrs","label":"Mrs"},{"key":"ms","label":"Ms"},{"key":"miss","label":"Miss"},{"key":"m_s","label":"M/S"}]},
    {"key":"donor_category","name":"Donor Category","name_hi":"दाता की श्रेणी","values":[{"key":"monthly","label":"Monthly"},{"key":"quarterly","label":"Quarterly"},{"key":"half_yearly","label":"Half Yearly"},
      {"key":"annually","label":"Annually"},{"key":"one_time","label":"One time"},{"key":"any_time","label":"Any time"}]},
    {"key":"donor_source","name":"Source","name_hi":"स्रोत","values":[{"key":"referral","label":"Referral"},{"key":"campaign","label":"Campaign"},{"key":"website","label":"Website"},{"key":"walk_in","label":"Walk in"},{"key":"newspaper","label":"Newspaper"}]},
    {"key":"donor_age_group","name":"Age Group","name_hi":"आयु वर्ग","values":[{"key":"18_25","label":"18 to 25"},{"key":"26_40","label":"26 to 40"},{"key":"41_60","label":"41 to 60"},{"key":"61_75","label":"61 to 75"},{"key":"above_75","label":"Above 75"}]},
    {"key":"donor_referral","name":"Referral Type","values":[{"key":"board_member","label":"Board member"},{"key":"staff","label":"Staff"},{"key":"donor","label":"Donor"},{"key":"volunteer","label":"Volunteer"},{"key":"other","label":"Other"}]},
    {"key":"donor_contact_by","name":"Preferred Engagement","values":[{"key":"email","label":"Email"},{"key":"letter","label":"Letter"},{"key":"phone_call","label":"Phone call"}]},
    {"key":"donor_country","name":"Donor Country","name_hi":"दाता का देश","values":[{"key":"india","label":"India"},{"key":"united_states","label":"United States"},{"key":"united_kingdom","label":"United Kingdom"},{"key":"canada","label":"Canada"},
      {"key":"australia","label":"Australia"},{"key":"singapore","label":"Singapore"},{"key":"united_arab_emirates","label":"United Arab Emirates"},{"key":"germany","label":"Germany"},{"key":"other","label":"Other"}]},
    {"key":"donor_address_type","name":"Address Type","values":[{"key":"home","label":"Home"},{"key":"office","label":"Office"}]},
    {"key":"donor_religion","name":"Donor Religion","values":[{"key":"buddhist","label":"Buddhist"},{"key":"christian","label":"Christian"},{"key":"hindu","label":"Hindu"},{"key":"jain","label":"Jain"},{"key":"muslim","label":"Muslim"},
      {"key":"sikh","label":"Sikh"},{"key":"no_religion","label":"No religion"},{"key":"others","label":"Others"}]},
    {"key":"donor_income","name":"Income Group","values":[{"key":"below_5","label":"Below 5 lakh"},{"key":"5_10","label":"5 to 10 lakh"},{"key":"10_25","label":"10 to 25 lakh"},{"key":"above_25","label":"Above 25 lakh"}]},
    {"key":"donor_document","name":"Donor Document Type","values":[{"key":"agreement","label":"Agreement"},{"key":"mou","label":"MoU"},{"key":"pan_card","label":"PAN card"},{"key":"utilisation_certificate","label":"Utilisation certificate"},{"key":"other","label":"Other"}]},
    {"key":"donor_occasion","name":"Occasion Type","values":[{"key":"birthday","label":"Birthday","label_hi":"जन्मदिन"},{"key":"anniversary","label":"Anniversary","label_hi":"सालगिरह"},{"key":"death_anniversary","label":"Death anniversary","label_hi":"पुण्यतिथि"},{"key":"other","label":"Other"}]},
    {"key":"donor_relationship","name":"Occasion Relationship","values":[{"key":"self","label":"Self"},{"key":"spouse","label":"Spouse"},{"key":"son","label":"Son"},{"key":"daughter","label":"Daughter"},{"key":"parent","label":"Parent"},{"key":"other","label":"Other"}]}
  ],
  "types": [
    {"entity":"donor","key":"individual","name":"Individual","name_hi":"व्यक्ति","counts_as":"person"},
    {"entity":"donor","key":"csr","name":"CSR","counts_as":"other"},{"entity":"donor","key":"corporate","name":"Corporate","counts_as":"other"},
    {"entity":"donor","key":"foundation","name":"Foundation","counts_as":"other"},{"entity":"donor","key":"government","name":"Government","name_hi":"सरकार","counts_as":"other"},
    {"entity":"donor","key":"institutional","name":"Institutional","counts_as":"other"},{"entity":"donor","key":"ngo","name":"NGO","counts_as":"other"},
    {"entity":"donor","key":"society","name":"Society","counts_as":"other"},{"entity":"donor","key":"trust","name":"Trust","counts_as":"other"}
  ],
  "sections": [
    {"entity":"donor","key":"personal_details","name":"Donor Details","name_hi":"दाता विवरण","storage":"main","fields":[
      {"key":"title","label":"Title","type":"choice","list":"donor_title"},
      {"key":"name","label":"Name","label_hi":"नाम","type":"text","core":"name","locked":true,"required":true,"searchable":true,"show_in_list":true},
      {"key":"organization_name","label":"Organization Name","type":"text","types":["individual"]},
      {"key":"registered_on","label":"Registration Date","label_hi":"पंजीकरण तिथि","type":"date","core":"registered_on","locked":true,"required":true,"show_in_list":true},
      {"key":"status_id","label":"Donor Status","label_hi":"दाता की स्थिति","type":"choice","core":"status_id","list":"donor_status","locked":true,"required":true,"show_in_list":true},
      {"key":"tax_status_id","label":"Donor Tax Status","label_hi":"दाता की कर स्थिति","type":"choice","core":"tax_status_id","list":"donor_tax_status","locked":true,"required":true,"help":"Foreign donors get FCRA receipts."},
      {"key":"gender","label":"Gender","type":"choice","list":"gender","types":["individual"]},
      {"key":"date_of_birth","label":"Date of Birth","type":"date","types":["individual"]},
      {"key":"age_group","label":"Age Group","type":"choice","list":"donor_age_group","types":["individual"]},
      {"key":"category","label":"Category","label_hi":"श्रेणी","type":"choice","list":"donor_category","searchable":true},
      {"key":"source","label":"Source","label_hi":"स्रोत","type":"choice","list":"donor_source","searchable":true},
      {"key":"referred_by","label":"Referred By","type":"text"},
      {"key":"referral_type","label":"Referral Type","type":"choice","list":"donor_referral"},
      {"key":"employee_id","label":"Employee Id","type":"text","types":["individual"]}
    ]},
    {"entity":"donor","key":"contact_details","name":"Contact Details","name_hi":"संपर्क विवरण","storage":"main","fields":[
      {"key":"phone","label":"Phone(Mobile)","label_hi":"मोबाइल","type":"phone","core":"phone","searchable":true,"show_in_list":true},
      {"key":"email","label":"Email","label_hi":"ईमेल","type":"email","core":"email","searchable":true,"help":"Receipts are sent here."},
      {"key":"phone_office","label":"Phone(Office)","type":"phone"},{"key":"phone_other","label":"Phone(Others)","type":"phone"},
      {"key":"contact_by","label":"Preferred Engagement","type":"choice","list":"donor_contact_by"}
    ]},
    {"entity":"donor","key":"address","name":"Address","name_hi":"पता","storage":"main","fields":[
      {"key":"address_first_line","label":"Address First Line","type":"text","help":"Needed on tax receipts."},{"key":"address_second_line","label":"Address Second Line","type":"text"},
      {"key":"country","label":"Country","type":"choice","list":"donor_country","required":true},{"key":"state","label":"State","type":"choice","list":"state","help":"Leave empty outside India."},
      {"key":"district","label":"District","type":"text"},{"key":"city_or_taluk","label":"City or Taluk","type":"text","show_in_list":true},{"key":"pin_code","label":"Pin/Zip Code","type":"text"},
      {"key":"address_type","label":"Address Type","type":"choice","list":"donor_address_type"}
    ]},
    {"entity":"donor","key":"contact_person","name":"Contact Person","name_hi":"संपर्क व्यक्ति","storage":"main","types":["csr","corporate","foundation","government","institutional","ngo","society","trust"],"fields":[
      {"key":"contact_person","label":"Contact Person","type":"text"},{"key":"contact_phone","label":"Mobile Number","type":"phone"},{"key":"contact_email","label":"Contact Email","type":"email"}
    ]},
    {"entity":"donor","key":"demographics","name":"Demographics","storage":"single","types":["individual"],"fields":[
      {"key":"demographics__religion","label":"Religion","type":"choice","list":"donor_religion"},{"key":"demographics__nationality","label":"Nationality","type":"text"},{"key":"demographics__profession","label":"Profession","type":"text"},
      {"key":"demographics__annual_donation","label":"Annual Donation","type":"money"},{"key":"demographics__income","label":"Income Group","type":"choice","list":"donor_income"}
    ]},
    {"entity":"donor","key":"other_addresses","name":"Other Addresses","storage":"list","fields":[
      {"key":"other_addresses__person","label":"Contact Person","type":"text"},{"key":"other_addresses__type","label":"Address Type","type":"choice","list":"donor_address_type"},
      {"key":"other_addresses__line_1","label":"Address First Line","type":"text","required":true},{"key":"other_addresses__line_2","label":"Address Second Line","type":"text"},
      {"key":"other_addresses__city","label":"City or Taluk","type":"text","required":true},{"key":"other_addresses__state","label":"State","type":"choice","list":"state"},
      {"key":"other_addresses__country","label":"Country","type":"choice","list":"donor_country","required":true},{"key":"other_addresses__pin","label":"Pin/Zip Code","type":"text"},
      {"key":"other_addresses__phone","label":"Contact Number","type":"phone"},{"key":"other_addresses__email","label":"Email","type":"email"}
    ]},
    {"entity":"donor","key":"documents","name":"Documents","storage":"list","private":true,"fields":[
      {"key":"documents__type","label":"Document Type","type":"choice","list":"donor_document","required":true},{"key":"documents__description","label":"Description","type":"text"},
      {"key":"documents__file","label":"File","type":"file","required":true}
    ]},
    {"entity":"donor","key":"occasions","name":"Special Occasions","storage":"list","fields":[
      {"key":"occasions__type","label":"Occasion Type","type":"choice","list":"donor_occasion","required":true},{"key":"occasions__relationship","label":"Relationship","type":"choice","list":"donor_relationship"},
      {"key":"occasions__date","label":"Date","type":"date","required":true},{"key":"occasions__remarks","label":"Remarks","type":"text"}
    ]},
    {"entity":"donor","key":"notes","name":"Notes","storage":"single","fields":[{"key":"notes__notes","label":"Notes","type":"long_text"}]}
  ],
  "numbers": [{"key":"donor","name":"Donor number","pattern":"D{FY}{N}","digits":4,"restart_yearly":true}],
  "roles": [
    {"key":"fundraiser","name":"Fundraiser","description":"Donors, donations, receipts and engagement",
     "permissions":["fundraising.donor.view","fundraising.donor.add","fundraising.donor.edit","fundraising.donor.private","fundraising.donation.view","fundraising.donation.add","fundraising.donation.status","fundraising.receipt","fundraising.engagement","fundraising.report.view"]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'donors';
