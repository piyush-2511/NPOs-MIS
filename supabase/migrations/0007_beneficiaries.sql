-- ImpactOS 0007: beneficiaries. The first record built on the flexible set-up in 0005.
-- Columns here are only what the app itself must work with. Every other field is in "data" and is defined by the NGO's
-- admin in form_fields. The tabs of the beneficiary file (education, family, needs ...) are rows in beneficiary_entries.

insert into public.permissions values
  ('program.beneficiary.view', 'program', 'See beneficiaries', 10),
  ('program.beneficiary.add', 'program', 'Register beneficiaries', 11),
  ('program.beneficiary.edit', 'program', 'Edit beneficiaries', 12),
  ('program.beneficiary.move', 'program', 'Change the branch of a beneficiary', 13),
  ('program.beneficiary.private', 'program', 'See and edit private details (health, disability, bank)', 14);
insert into public.entities values ('beneficiary', 'program', 'Beneficiary', 'program.beneficiary.private');

create table public.beneficiaries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  file_no text not null,
  type_id uuid not null,
  name text not null check (char_length(btrim(name)) between 1 and 160),
  registered_on date not null default current_date,
  branch_id uuid not null,
  status_id uuid not null,
  manager_id uuid,
  phone text,
  photo_file_id uuid,
  data jsonb not null default '{}' check (pg_column_size(data) < 65536),
  trashed_at timestamptz,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, file_no),
  foreign key (organization_id, type_id) references public.record_types (organization_id, id),
  foreign key (organization_id, branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, status_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, manager_id) references public.organization_members (organization_id, id),
  foreign key (organization_id, photo_file_id) references public.files (organization_id, id)
);
create index beneficiaries_branch on public.beneficiaries (organization_id, branch_id, registered_on desc);
create index beneficiaries_type on public.beneficiaries (type_id);
create index beneficiaries_status on public.beneficiaries (status_id);
create index beneficiaries_manager on public.beneficiaries (manager_id);
create index beneficiaries_name on public.beneficiaries using gin (name extensions.gin_trgm_ops);
create index beneficiaries_data on public.beneficiaries using gin (data jsonb_path_ops);

-- One row for a tab that is filled in once, many rows for a tab that is a list.
create table public.beneficiary_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  beneficiary_id uuid not null,
  section_id uuid not null,
  is_list boolean not null default false,
  data jsonb not null default '{}' check (pg_column_size(data) < 65536),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade,
  foreign key (organization_id, section_id) references public.form_sections (organization_id, id)
);
create unique index beneficiary_entries_single on public.beneficiary_entries (beneficiary_id, section_id) where not is_list;
create index beneficiary_entries_list on public.beneficiary_entries (beneficiary_id, section_id);

create table public.beneficiary_consents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  beneficiary_id uuid not null,
  purpose text not null check (purpose in ('keep_details', 'use_photos')),
  given_on date not null default current_date check (given_on <= current_date + 1),
  given_by text not null check (char_length(btrim(given_by)) between 1 and 160),
  relationship text,
  method text not null check (method in ('signed', 'thumbprint', 'verbal', 'online')),
  file_id uuid,
  withdrawn_on date,
  withdrawn_reason text,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (withdrawn_on >= given_on),
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade,
  foreign key (organization_id, file_id) references public.files (organization_id, id)
);
create unique index beneficiary_consents_current on public.beneficiary_consents (beneficiary_id, purpose) where withdrawn_on is null;

-- Kept apart because the account number is encrypted by the server before it is saved.
create table public.beneficiary_bank (
  beneficiary_id uuid primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  account_holder text not null,
  joint_holder text,
  account_number_encrypted text not null,
  account_last4 text not null check (account_last4 ~ '^[0-9]{4}$'),
  bank_name text not null,
  branch_name text,
  ifsc text check (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  account_type text check (account_type in ('savings', 'current')),
  remarks text,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade
);

create table public.beneficiary_branch_changes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  beneficiary_id uuid not null,
  from_branch_id uuid not null,
  to_branch_id uuid not null,
  changed_on date not null,
  reason text,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade,
  foreign key (organization_id, from_branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, to_branch_id) references public.branches (organization_id, id)
);
create index beneficiary_branch_changes_ben on public.beneficiary_branch_changes (beneficiary_id);

call app.standard_table('public.beneficiaries');
call app.standard_table('public.beneficiary_entries', 'by_section');
call app.standard_table('public.beneficiary_consents');
call app.standard_table('public.beneficiary_bank', 'names_only');
call app.standard_table('public.beneficiary_branch_changes', 'none');

-- Gives the file number and checks everything against the admin's form.
create function app.check_beneficiary() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_new jsonb; v_old jsonb;
begin
  if tg_op = 'INSERT' then
    -- Checked here as well as in the rules below, so that a refused person learns nothing about the form.
    if auth.uid() is not null and not (app.can(new.organization_id, 'program.beneficiary.add') and new.branch_id in (select app.my_branches())) then
      raise exception 'You cannot register a beneficiary here' using errcode = '42501';
    end if;
    if new.status_id is null then
      select v.id into new.status_id from public.lookup_values v join public.lookup_lists l on l.id = v.list_id
       where l.organization_id = new.organization_id and l.key = 'beneficiary_status' and v.active and v.behaviour = 'open'
       order by v.sort, v.label limit 1;
    end if;
    new.file_no := app.next_number(new.organization_id, 'beneficiary', new.branch_id);
  else
    new.file_no := old.file_no;
    v_old := to_jsonb(old);
  end if;
  if new.type_id is distinct from (case when tg_op = 'UPDATE' then old.type_id end) and not exists (
      select 1 from public.record_types t where t.id = new.type_id and t.organization_id = new.organization_id and t.entity = 'beneficiary' and t.active) then
    raise exception 'Choose a type of beneficiary from the list' using errcode = '22023', detail = 'type_id';
  end if;
  v_new := to_jsonb(new);
  perform app.check_form(new.organization_id, 'beneficiary', new.type_id, null, new.data, v_new,
    v_old -> 'data', v_old, tg_op = 'INSERT' or new.data is distinct from old.data or new.type_id <> old.type_id);
  return new;
end $$;
create trigger c_check before insert or update on public.beneficiaries for each row execute function app.check_beneficiary();

create function app.check_beneficiary_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.form_sections; v_type uuid;
begin
  if auth.uid() is not null and not app.can(new.organization_id, 'program.beneficiary.edit') then
    raise exception 'You cannot edit this beneficiary' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' and (new.section_id <> old.section_id or new.beneficiary_id <> old.beneficiary_id) then
    raise exception 'This entry cannot move to another tab or beneficiary' using errcode = '22023';
  end if;
  select * into s from public.form_sections where id = new.section_id and organization_id = new.organization_id;
  select type_id into v_type from public.beneficiaries where id = new.beneficiary_id and organization_id = new.organization_id;
  if s.entity is distinct from 'beneficiary' or s.storage = 'main' then
    raise exception 'That tab is not part of the beneficiary file' using errcode = '22023';
  end if;
  if tg_op = 'INSERT' and (not s.active or (
      exists (select 1 from public.form_section_types x where x.section_id = s.id)
      and not exists (select 1 from public.form_section_types x where x.section_id = s.id and x.type_id = v_type))) then
    raise exception '"%" is not used for this type of beneficiary', s.name using errcode = '22023';
  end if;
  new.is_list := s.storage = 'list';
  perform app.check_form(new.organization_id, 'beneficiary', v_type, s.id, new.data, '{}',
    case when tg_op = 'UPDATE' then old.data end, null, true);
  return new;
end $$;
create trigger c_check before insert or update on public.beneficiary_entries for each row execute function app.check_beneficiary_entry();

-- "Change Location" in the menu. The only way to move a beneficiary, so the history is always kept.
create function public.move_beneficiary(p_beneficiary uuid, p_branch uuid, p_on date default current_date, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.beneficiaries;
begin
  select * into b from public.beneficiaries where id = p_beneficiary for update;
  if not found or not app.can(b.organization_id, 'program.beneficiary.move') or b.branch_id not in (select app.my_branches()) then
    raise exception 'You cannot move this beneficiary' using errcode = '42501';
  end if;
  if p_branch = b.branch_id then raise exception 'It is already in that branch' using errcode = '22023'; end if;
  if not exists (select 1 from public.branches x where x.id = p_branch and x.organization_id = b.organization_id and x.active) then
    raise exception 'Choose an active branch' using errcode = '22023';
  end if;
  insert into public.beneficiary_branch_changes (organization_id, beneficiary_id, from_branch_id, to_branch_id, changed_on, reason)
    values (b.organization_id, b.id, b.branch_id, p_branch, p_on, p_reason);
  update public.beneficiaries set branch_id = p_branch where id = b.id;
end $$;
revoke all on function public.move_beneficiary(uuid, uuid, date, text) from public, anon;
grant execute on function public.move_beneficiary(uuid, uuid, date, text) to authenticated;

-- ---------- rules ----------
create policy read on public.beneficiaries for select to authenticated
  using (organization_id in (select app.orgs_can('program.beneficiary.view')) and branch_id in (select app.my_branches()));
create policy add on public.beneficiaries for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.beneficiary.add')) and branch_id in (select app.my_branches()));
create policy edit on public.beneficiaries for update to authenticated
  using (organization_id in (select app.orgs_can('program.beneficiary.edit')) and branch_id in (select app.my_branches()))
  with check (organization_id in (select app.orgs_can('program.beneficiary.edit')) and branch_id in (select app.my_branches()));
grant select,
  insert (organization_id, type_id, name, registered_on, branch_id, status_id, manager_id, phone, photo_file_id, data),
  update (type_id, name, registered_on, status_id, manager_id, phone, photo_file_id, data, trashed_at) on public.beneficiaries to authenticated;

-- A tab is visible if the beneficiary is visible, and private tabs also need the private permission.
create policy read on public.beneficiary_entries for select to authenticated using (
  exists (select 1 from public.beneficiaries b where b.id = beneficiary_id)
  and exists (select 1 from public.form_sections s where s.id = section_id
               and (not s.is_private or s.organization_id in (select app.orgs_can('program.beneficiary.private')))));
create policy add on public.beneficiary_entries for insert to authenticated with check (
  organization_id in (select app.orgs_can('program.beneficiary.edit'))
  and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id)
  and exists (select 1 from public.form_sections s where s.id = section_id
               and (not s.is_private or s.organization_id in (select app.orgs_can('program.beneficiary.private')))));
create policy edit on public.beneficiary_entries for update to authenticated
  using (organization_id in (select app.orgs_can('program.beneficiary.edit')))
  with check (organization_id in (select app.orgs_can('program.beneficiary.edit')));
create policy remove on public.beneficiary_entries for delete to authenticated
  using (organization_id in (select app.orgs_can('program.beneficiary.edit')));
grant select, insert (organization_id, beneficiary_id, section_id, data), update (data), delete on public.beneficiary_entries to authenticated;

create policy read on public.beneficiary_consents for select to authenticated
  using (exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy add on public.beneficiary_consents for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.beneficiary.edit')) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy withdraw on public.beneficiary_consents for update to authenticated
  using (organization_id in (select app.orgs_can('program.beneficiary.edit')) and withdrawn_on is null)
  with check (organization_id in (select app.orgs_can('program.beneficiary.edit')));
grant select, insert (organization_id, beneficiary_id, purpose, given_on, given_by, relationship, method, file_id),
  update (withdrawn_on, withdrawn_reason) on public.beneficiary_consents to authenticated;

create policy read on public.beneficiary_bank for select to authenticated
  using (organization_id in (select app.orgs_can('program.beneficiary.private')) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy add on public.beneficiary_bank for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.beneficiary.private')) and organization_id in (select app.orgs_can('program.beneficiary.edit'))
              and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy edit on public.beneficiary_bank for update to authenticated
  using (organization_id in (select app.orgs_can('program.beneficiary.private')) and organization_id in (select app.orgs_can('program.beneficiary.edit')))
  with check (organization_id in (select app.orgs_can('program.beneficiary.private')) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
grant select, insert, update on public.beneficiary_bank to authenticated;

create policy read on public.beneficiary_branch_changes for select to authenticated
  using (exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
grant select on public.beneficiary_branch_changes to authenticated;

revoke all on function app.check_beneficiary(), app.check_beneficiary_entry() from public;

-- ---------- the starting set-up for a new NGO. The admin can change all of it afterwards ----------
-- To add it to an NGO that already exists, run: select app.apply_template('<organisation id>', content) from public.setup_templates where part = 'beneficiary';
insert into public.setup_templates (template, part, sort, content) values ('standard', 'beneficiary', 20, $json${
  "lists": [
    {"key":"beneficiary_status","name":"Status of Beneficiary","behaviours":["open","closed"],"values":[{"key":"active","label":"Active","behaviour":"open"},{"key":"completed","label":"Completed","behaviour":"closed"}]},
    {"key":"gender","name":"Gender","values":[{"key":"female","label":"Female"},{"key":"male","label":"Male"},{"key":"others","label":"Others"},{"key":"third_gender","label":"Third Gender"},{"key":"transgender","label":"Transgender"}]},
    {"key":"id_type","name":"ID Type","values":[{"key":"voter_id","label":"Voter ID"},{"key":"ration_card","label":"Ration card"},{"key":"job_card","label":"Job card"},{"key":"other","label":"Other"}]},
    {"key":"relationship","name":"Relationship","values":[{"key":"community_leader","label":"Community Leader"},{"key":"sarpanch","label":"Sarpanch"},{"key":"mukhiya","label":"Mukhiya"},{"key":"headmaster","label":"Headmaster"},{"key":"parent","label":"Parent"}]},
    {"key":"country","name":"Country","values":[{"key":"india","label":"India"}]},
    {"key":"state","name":"State","values":[{"key":"andhra_pradesh","label":"Andhra Pradesh"},{"key":"arunachal_pradesh","label":"Arunachal Pradesh"},{"key":"assam","label":"Assam"},{"key":"bihar","label":"Bihar"},{"key":"chhattisgarh","label":"Chhattisgarh"},{"key":"goa","label":"Goa"},{"key":"gujarat","label":"Gujarat"},{"key":"haryana","label":"Haryana"},{"key":"himachal_pradesh","label":"Himachal Pradesh"},{"key":"jharkhand","label":"Jharkhand"},{"key":"karnataka","label":"Karnataka"},{"key":"kerala","label":"Kerala"},{"key":"madhya_pradesh","label":"Madhya Pradesh"},{"key":"maharashtra","label":"Maharashtra"},{"key":"manipur","label":"Manipur"},{"key":"meghalaya","label":"Meghalaya"},{"key":"mizoram","label":"Mizoram"},{"key":"nagaland","label":"Nagaland"},{"key":"odisha","label":"Odisha"},{"key":"punjab","label":"Punjab"},{"key":"rajasthan","label":"Rajasthan"},{"key":"sikkim","label":"Sikkim"},{"key":"tamil_nadu","label":"Tamil Nadu"},{"key":"telangana","label":"Telangana"},{"key":"tripura","label":"Tripura"},{"key":"uttar_pradesh","label":"Uttar Pradesh"},{"key":"uttarakhand","label":"Uttarakhand"},{"key":"west_bengal","label":"West Bengal"},{"key":"andaman_and_nicobar_islands","label":"Andaman and Nicobar Islands"},{"key":"chandigarh","label":"Chandigarh"},{"key":"dadra_and_nagar_haveli_and_daman_and_diu","label":"Dadra and Nagar Haveli and Daman and Diu"},{"key":"delhi","label":"Delhi"},{"key":"jammu_and_kashmir","label":"Jammu and Kashmir"},{"key":"ladakh","label":"Ladakh"},{"key":"lakshadweep","label":"Lakshadweep"},{"key":"puducherry","label":"Puducherry"}]},
    {"key":"address_type","name":"Address Type","values":[{"key":"permanent","label":"Permanent"},{"key":"present","label":"Present"},{"key":"office","label":"Office"}]},
    {"key":"population","name":"Population","values":[{"key":"100_500","label":"100-500"},{"key":"501_1000","label":"501-1000"},{"key":"1001_1500","label":"1001-1500"},{"key":"1501_10000","label":"1501-10000"},{"key":"10000_20000","label":"10000-20000"},{"key":"20001_30000","label":"20001-30000"},{"key":"30001_40000","label":"30001-40000"},{"key":"above_41000","label":"Above 41000"}]},
    {"key":"purpose_of_visit","name":"Purpose of Visit","values":[{"key":"awareness","label":"Awareness"},{"key":"construction","label":"Construction"},{"key":"repairs","label":"Repairs"}]},
    {"key":"occupations","name":"Occupations","values":[{"key":"farmer","label":"Farmer"},{"key":"daily_wage_worker","label":"Daily wage worker"},{"key":"student","label":"Student"},{"key":"homemaker","label":"Homemaker"},{"key":"small_business","label":"Small business"},{"key":"salaried","label":"Salaried"},{"key":"unemployed","label":"Unemployed"}]},
    {"key":"household_class","name":"Household Class","values":[{"key":"a","label":"A"},{"key":"a1","label":"A1"},{"key":"a2","label":"A2"},{"key":"anthyodaya","label":"Anthyodaya"},{"key":"apl","label":"APL"},{"key":"b1","label":"B1"},{"key":"b2","label":"B2"},{"key":"bpl","label":"BPL"},{"key":"c","label":"C"},{"key":"d","label":"D"},{"key":"e1","label":"E1"},{"key":"e2","label":"E2"}]},
    {"key":"nationality","name":"Nationality","values":[{"key":"indian","label":"Indian"},{"key":"other","label":"Other"}]},
    {"key":"religion","name":"Religion","values":[{"key":"atheism","label":"Atheism"},{"key":"buddhist","label":"Buddhist"},{"key":"christian","label":"Christian"},{"key":"hindu","label":"Hindu"},{"key":"jain","label":"Jain"},{"key":"muslim","label":"Muslim"},{"key":"others","label":"Others"},{"key":"sarna","label":"Sarna"},{"key":"sikh","label":"Sikh"}]},
    {"key":"sc_st_bc","name":"SC/ST/BC","values":[{"key":"bc","label":"BC"},{"key":"dnt","label":"DNT"},{"key":"general","label":"General"},{"key":"mobc","label":"MOBC"},{"key":"nt","label":"NT"},{"key":"obc","label":"OBC"},{"key":"others","label":"Others"},{"key":"sc","label":"SC"},{"key":"st","label":"ST"}]},
    {"key":"caste","name":"Caste","values":[{"key":"general","label":"General"},{"key":"obc","label":"OBC"},{"key":"sc","label":"SC"},{"key":"st","label":"ST"}]},
    {"key":"mother_tongue","name":"Mother Tongue","values":[{"key":"hindi","label":"Hindi"},{"key":"khortha","label":"Khortha"},{"key":"santhali","label":"Santhali"},{"key":"mundari","label":"Mundari"},{"key":"kurukh","label":"Kurukh"},{"key":"bengali","label":"Bengali"},{"key":"urdu","label":"Urdu"},{"key":"other","label":"Other"}]},
    {"key":"marital_status","name":"Marital Status","values":[{"key":"divorced","label":"Divorced"},{"key":"married","label":"Married"},{"key":"separated","label":"Separated"},{"key":"single","label":"Single"},{"key":"unknown","label":"Unknown"},{"key":"widowed","label":"Widowed"}]},
    {"key":"legal_diagnosis","name":"Legal Diagnosis","values":[{"key":"autism_spectrum_disorder","label":"Autism Spectrum Disorder"},{"key":"blindness","label":"Blindness"},{"key":"cerebral_palsy","label":"Cerebral Palsy"},{"key":"hearing_impairment","label":"Hearing Impairment"},{"key":"intellectual_disability","label":"Intellectual Disability"},{"key":"locomotor_disability","label":"Locomotor Disability"},{"key":"low_vision","label":"Low-vision"},{"key":"multiple_disabilities","label":"Multiple Disabilities"},{"key":"speech_and_language_disability","label":"Speech and Language Disability"},{"key":"other","label":"Other"}]},
    {"key":"affected_part","name":"Affected Part","values":[{"key":"all_limbs","label":"All Limbs"},{"key":"both_arms","label":"Both Arms"},{"key":"both_legs","label":"Both Legs"},{"key":"left_arm","label":"Left Arm"},{"key":"right_arm","label":"Right Arm"},{"key":"left_leg","label":"Left Leg"},{"key":"right_leg","label":"Right Leg"},{"key":"other","label":"Other"}]},
    {"key":"severity","name":"Severity","values":[{"key":"mild","label":"Mild"},{"key":"moderate","label":"Moderate"},{"key":"severe","label":"Severe"},{"key":"profound","label":"Profound"}]},
    {"key":"with_or_without_aid","name":"With or Without Aid","values":[{"key":"with_aid","label":"With Aid"},{"key":"without_aid","label":"Without Aid"}]},
    {"key":"appliances_used","name":"Appliances Used","values":[{"key":"none","label":"None"},{"key":"wheelchair","label":"Wheelchair"},{"key":"crutches","label":"Crutches"},{"key":"hearing_aid","label":"Hearing Aid"},{"key":"spectacles","label":"Spectacles"},{"key":"calipers","label":"Calipers"},{"key":"other","label":"Other"}]},
    {"key":"mode_of_travel","name":"Mode of Travel","values":[{"key":"walk","label":"Walk"},{"key":"bus","label":"Bus"},{"key":"auto","label":"Auto"},{"key":"own_vehicle","label":"Own Vehicle"},{"key":"other","label":"Other"}]},
    {"key":"operates_independently","name":"Operates Independently","values":[{"key":"yes","label":"Yes"},{"key":"no","label":"No"},{"key":"partly","label":"Partly"}]},
    {"key":"referred_by","name":"Referred By","values":[{"key":"anganwadi","label":"Anganwadi"},{"key":"asha","label":"Asha"},{"key":"camp","label":"Camp"},{"key":"community","label":"Community"},{"key":"doctors","label":"Doctors"},{"key":"education_institution","label":"Education Institution"},{"key":"existing_donor","label":"Existing Donor"},{"key":"friends","label":"Friends"},{"key":"government","label":"Government"},{"key":"hospital","label":"Hospital"},{"key":"panchayat","label":"Panchayat"},{"key":"self","label":"Self"}]},
    {"key":"referral_status","name":"Referral Status","values":[{"key":"open","label":"Open"},{"key":"closed","label":"Closed"}]},
    {"key":"current_educational_status","name":"Current Educational Status","values":[{"key":"studying","label":"Studying"},{"key":"dropped_out","label":"Dropped out"},{"key":"completed","label":"Completed"},{"key":"never_enrolled","label":"Never enrolled"}]},
    {"key":"degree_exam","name":"Degree/Exam","values":[{"key":"class_5","label":"Class 5"},{"key":"class_8","label":"Class 8"},{"key":"class_10","label":"Class 10"},{"key":"class_12","label":"Class 12"},{"key":"iti","label":"ITI"},{"key":"diploma","label":"Diploma"},{"key":"graduate","label":"Graduate"},{"key":"post_graduate","label":"Post Graduate"}]},
    {"key":"study_medium","name":"Study Medium","values":[{"key":"hindi","label":"Hindi"},{"key":"english","label":"English"},{"key":"other","label":"Other"}]},
    {"key":"employment_status","name":"Employment Status","values":[{"key":"employed","label":"Employed"},{"key":"self_employed","label":"Self employed"},{"key":"unemployed","label":"Unemployed"},{"key":"student","label":"Student"}]},
    {"key":"type_of_family","name":"Type of family","values":[{"key":"extended","label":"Extended"},{"key":"joint","label":"Joint"},{"key":"nuclear","label":"Nuclear"},{"key":"others","label":"Others"},{"key":"single_parent","label":"Single parent"}]},
    {"key":"income_type","name":"Income Type","values":[{"key":"year","label":"Year"},{"key":"month","label":"Month"},{"key":"week","label":"Week"},{"key":"day","label":"Day"},{"key":"seasonal","label":"Seasonal"}]},
    {"key":"family_members_relationship","name":"Family Members: Relationship","values":[{"key":"father","label":"Father"},{"key":"mother","label":"Mother"},{"key":"spouse","label":"Spouse"},{"key":"son","label":"Son"},{"key":"daughter","label":"Daughter"},{"key":"brother","label":"Brother"},{"key":"sister","label":"Sister"},{"key":"grandparent","label":"Grandparent"},{"key":"other","label":"Other"}]},
    {"key":"benefit","name":"Benefit","values":[{"key":"ration_card","label":"Ration card"},{"key":"old_age_pension","label":"Old age pension"},{"key":"widow_pension","label":"Widow pension"},{"key":"disability_pension","label":"Disability pension"},{"key":"pm_awas","label":"PM Awas"},{"key":"ujjwala","label":"Ujjwala"},{"key":"scholarship","label":"Scholarship"},{"key":"ayushman_bharat","label":"Ayushman Bharat"},{"key":"other","label":"Other"}]},
    {"key":"benefit_source","name":"Benefit Source","values":[{"key":"central_govt","label":"Central Govt"},{"key":"state_govt","label":"State Govt"},{"key":"panchayat","label":"Panchayat"},{"key":"other","label":"Other"}]},
    {"key":"blood_group","name":"Blood Group","values":[{"key":"a_plus","label":"A+"},{"key":"a_minus","label":"A-"},{"key":"b_plus","label":"B+"},{"key":"b_minus","label":"B-"},{"key":"ab_plus","label":"AB+"},{"key":"ab_minus","label":"AB-"},{"key":"o_plus","label":"O+"},{"key":"o_minus","label":"O-"}]},
    {"key":"skill_type","name":"Skill Type","values":[{"key":"technical","label":"Technical"},{"key":"soft_skill","label":"Soft skill"},{"key":"language","label":"Language"},{"key":"computer","label":"Computer"}]},
    {"key":"skill_name","name":"Skill Name","values":[{"key":"teaching","label":"Teaching"},{"key":"first_aid","label":"First aid"},{"key":"photography","label":"Photography"},{"key":"data_entry","label":"Data entry"},{"key":"event_management","label":"Event management"},{"key":"driving","label":"Driving"},{"key":"communication","label":"Communication"}]},
    {"key":"skill_level","name":"Skill Level","values":[{"key":"basic","label":"Basic"},{"key":"intermediate","label":"Intermediate"},{"key":"advanced","label":"Advanced"}]},
    {"key":"priority","name":"Priority","values":[{"key":"high","label":"High"},{"key":"medium","label":"Medium"},{"key":"low","label":"Low"}]},
    {"key":"placement_status","name":"Placement Status","values":[{"key":"not_looking","label":"Not looking"},{"key":"looking","label":"Looking"},{"key":"placed","label":"Placed"}]},
    {"key":"job_sector","name":"Job Sector","values":[{"key":"retail","label":"Retail"},{"key":"hospitality","label":"Hospitality"},{"key":"construction","label":"Construction"},{"key":"healthcare","label":"Healthcare"},{"key":"it_and_ites","label":"IT and ITES"},{"key":"manufacturing","label":"Manufacturing"},{"key":"agriculture","label":"Agriculture"}]},
    {"key":"aspirations","name":"Aspirations","values":[{"key":"job","label":"Job"},{"key":"self_employment","label":"Self employment"},{"key":"higher_studies","label":"Higher studies"}]},
    {"key":"preferred_shift","name":"Preferred Shift","values":[{"key":"day","label":"Day"},{"key":"night","label":"Night"},{"key":"any","label":"Any"}]},
    {"key":"document_type","name":"Document Type","values":[{"key":"aadhaar_card","label":"Aadhaar card"},{"key":"ration_card","label":"Ration card"},{"key":"disability_certificate","label":"Disability certificate"},{"key":"income_certificate","label":"Income certificate"},{"key":"caste_certificate","label":"Caste certificate"},{"key":"school_certificate","label":"School certificate"},{"key":"bank_passbook","label":"Bank passbook"},{"key":"photo","label":"Photo"},{"key":"other","label":"Other"}]}
  ],
  "types": [
    {"entity":"beneficiary","key":"individual","name":"Individual","counts_as":"person"},
    {"entity":"beneficiary","key":"school","name":"School","counts_as":"place"},
    {"entity":"beneficiary","key":"village","name":"Village","counts_as":"place"}
  ],
  "sections": [
    {"entity":"beneficiary","key":"personal_details","name":"Personal Details","storage":"main","fields":[
      {"label":"Date of Birth is Approximate","type":"yes_no","key":"date_of_birth_is_approximate","types":["individual"]},
      {"key":"branch_id","label":"Branch","type":"branch","core":"branch_id","locked":true,"required":true,"show_in_list":true},
      {"label":"Name","type":"text","key":"name","core":"name","locked":true,"searchable":true,"show_in_list":true,"required":true},
      {"label":"Registration Date","type":"date","key":"registered_on","core":"registered_on","locked":true,"show_in_list":true,"required":true},
      {"label":"Date of Birth","type":"date","key":"date_of_birth","required":true,"types":["individual"]},
      {"label":"Gender","type":"choice","key":"gender","list":"gender","required":true,"types":["individual"]},
      {"label":"Aadhaar (last 4 digits)","type":"last4","key":"aadhaar_last_4_digits","types":["individual"]},
      {"label":"ID Type","type":"choice","key":"id_type","list":"id_type","types":["individual"]},
      {"label":"ID Number","type":"text","key":"id_number","types":["individual"]},
      {"label":"Parent/Guardian","type":"text","key":"parent_guardian","types":["individual"]},
      {"label":"Relationship","type":"choice","key":"relationship","list":"relationship","types":["individual"]},
      {"label":"Status of Beneficiary","type":"choice","key":"status_id","core":"status_id","locked":true,"list":"beneficiary_status","show_in_list":true,"required":true}
    ]},
    {"entity":"beneficiary","key":"address","name":"Address","storage":"main","fields":[
      {"label":"Address First Line","type":"text","key":"address_first_line"},
      {"label":"Address Second Line","type":"text","key":"address_second_line"},
      {"label":"Address Third Line","type":"text","key":"address_third_line"},
      {"label":"Country","type":"choice","key":"country","list":"country","required":true},
      {"label":"State","type":"choice","key":"state","list":"state","required":true},
      {"label":"District","type":"text","key":"district","required":true},
      {"label":"City or Taluk","type":"text","key":"city_or_taluk","required":true},
      {"label":"Pin Code","type":"text","key":"pin_code"},
      {"label":"Address Type","type":"choice","key":"address_type","list":"address_type"}
    ]},
    {"entity":"beneficiary","key":"contact_details","name":"Contact Details","storage":"main","fields":[
      {"label":"Phone(Mobile)","type":"phone","key":"phone","core":"phone","searchable":true,"show_in_list":true},
      {"label":"Phone(Office)","type":"phone","key":"phone_office"},
      {"label":"Phone(Residence)","type":"phone","key":"phone_residence"},
      {"label":"Phone(Others)","type":"phone","key":"phone_others"},
      {"label":"Contact Person Name","type":"text","key":"contact_person_name"},
      {"label":"Email","type":"email","key":"email"}
    ]},
    {"entity":"beneficiary","key":"other_details","name":"Other Details","storage":"main","fields":[
      {"label":"Population","type":"choice","key":"population","list":"population","required":true,"types":["school","village"]},
      {"label":"Purpose of Visit","type":"choice","key":"purpose_of_visit","list":"purpose_of_visit","required":true},
      {"label":"Relationship Manager","type":"staff","key":"manager_id","core":"manager_id","show_in_list":true},
      {"label":"Photo","type":"file","key":"photo_file_id","core":"photo_file_id","show_in_list":false}
    ]},
    {"entity":"beneficiary","types":["individual"],"key":"demographics","name":"Demographics","storage":"single","fields":[
      {"label":"Occupation","type":"choice","key":"demographics__occupation","list":"occupations"},
      {"label":"SEC","type":"choice","key":"demographics__sec","list":"household_class"},
      {"label":"Nationality","type":"choice","key":"demographics__nationality","list":"nationality"},
      {"label":"Religion","type":"choice","key":"demographics__religion","list":"religion"},
      {"label":"SC/ST/BC","type":"choice","key":"demographics__sc_st_bc","list":"sc_st_bc"},
      {"label":"Caste","type":"choice","key":"demographics__caste","list":"caste"},
      {"label":"Mother Tongue","type":"choice","key":"demographics__mother_tongue","list":"mother_tongue"},
      {"label":"Marital Status","type":"choice","key":"demographics__marital_status","list":"marital_status"},
      {"label":"Place of Birth","type":"text","key":"demographics__place_of_birth"},
      {"label":"Other Languages","type":"long_text","key":"demographics__other_languages"},
      {"label":"Adopted","type":"yes_no","key":"demographics__adopted"}
    ]},
    {"entity":"beneficiary","private":true,"types":["individual"],"key":"disability_details","name":"Disability Details","storage":"single","fields":[
      {"label":"Nature of Disability","type":"text","key":"disability_details__nature_of_disability"},
      {"label":"Legal Diagnosis","type":"choice","key":"disability_details__legal_diagnosis","list":"legal_diagnosis"},
      {"label":"Disability Percentage","type":"number","key":"disability_details__disability_percentage"},
      {"label":"Date of Issue of Disability Card","type":"date","key":"disability_details__date_of_issue_of_disability_card"},
      {"label":"Affected","type":"choice","key":"disability_details__affected","list":"affected_part"},
      {"label":"Severity","type":"choice","key":"disability_details__severity","list":"severity"},
      {"label":"Onset","type":"text","key":"disability_details__onset"},
      {"label":"Examined By","type":"text","key":"disability_details__examined_by"},
      {"label":"Organization","type":"text","key":"disability_details__organization"},
      {"label":"With or Without Aid","type":"choice","key":"disability_details__with_or_without_aid","list":"with_or_without_aid"},
      {"label":"Appliances Used","type":"choice","key":"disability_details__appliances_used","list":"appliances_used"},
      {"label":"Mode of Travel","type":"choice","key":"disability_details__mode_of_travel","list":"mode_of_travel"},
      {"label":"Operates Independently","type":"choice","key":"disability_details__operates_independently","list":"operates_independently"},
      {"label":"Comments","type":"long_text","key":"disability_details__comments"}
    ]},
    {"entity":"beneficiary","key":"referred_by","name":"Referred By","storage":"list","fields":[
      {"label":"Referred By","type":"choice","key":"referred_by__referred_by","list":"referred_by","required":true},
      {"label":"Organization","type":"text","key":"referred_by__organization"},
      {"label":"Purpose","type":"text","key":"referred_by__purpose"},
      {"label":"Contact Person","type":"text","key":"referred_by__contact_person"},
      {"label":"Service Availed","type":"text","key":"referred_by__service_availed"},
      {"label":"Status","type":"choice","key":"referred_by__status","list":"referral_status"},
      {"label":"Details","type":"long_text","key":"referred_by__details"}
    ]},
    {"entity":"beneficiary","types":["individual"],"key":"education","name":"Education","storage":"single","fields":[
      {"label":"Current Educational Status","type":"choice","key":"education__current_educational_status","list":"current_educational_status"},
      {"label":"Extra educational inputs","type":"text","key":"education__extra_educational_inputs"},
      {"label":"Dropped out after class/course","type":"text","key":"education__dropped_out_after_class_course"}
    ]},
    {"entity":"beneficiary","types":["individual"],"key":"education_history","name":"Education History","storage":"list","fields":[
      {"label":"Degree/Exam","type":"choice","key":"education_history__degree_exam","list":"degree_exam","required":true},
      {"label":"Year","type":"number","key":"education_history__year"},
      {"label":"Medium","type":"choice","key":"education_history__medium","list":"study_medium"},
      {"label":"Institution","type":"text","key":"education_history__institution"},
      {"label":"Stream","type":"text","key":"education_history__stream"},
      {"label":"Reg No","type":"text","key":"education_history__reg_no"},
      {"label":"Performance I","type":"text","key":"education_history__performance_i"},
      {"label":"Performance II","type":"text","key":"education_history__performance_ii"},
      {"label":"Performance III","type":"text","key":"education_history__performance_iii"},
      {"label":"Latest Education","type":"yes_no","key":"education_history__latest_education"}
    ]},
    {"entity":"beneficiary","types":["individual"],"key":"employment","name":"Employment","storage":"single","fields":[
      {"label":"Organization","type":"text","key":"employment__organization"},
      {"label":"Position","type":"text","key":"employment__position"},
      {"label":"DOJ","type":"date","key":"employment__doj"},
      {"label":"Duration","type":"text","key":"employment__duration"},
      {"label":"Reason for Leaving","type":"text","key":"employment__reason_for_leaving"},
      {"label":"Salary","type":"money","key":"employment__salary"},
      {"label":"Other Experiences","type":"long_text","key":"employment__other_experiences"},
      {"label":"Nature Of Job Preferred","type":"text","key":"employment__nature_of_job_preferred"},
      {"label":"Preferred Salary","type":"money","key":"employment__preferred_salary"},
      {"label":"Area Preferred","type":"text","key":"employment__area_preferred"},
      {"label":"Employment Status","type":"choice","key":"employment__employment_status","list":"employment_status"},
      {"label":"Total Experience","type":"text","key":"employment__total_experience"}
    ]},
    {"entity":"beneficiary","types":["individual"],"key":"family_details","name":"Family Details","storage":"single","fields":[
      {"label":"Type of family","type":"choice","key":"family_details__type_of_family","list":"type_of_family"},
      {"label":"No. of family members","type":"number","key":"family_details__no_of_family_members"},
      {"label":"No. of siblings","type":"number","key":"family_details__no_of_siblings"},
      {"label":"Family Income","type":"money","key":"family_details__family_income"},
      {"label":"Income Type","type":"choice","key":"family_details__income_type","list":"income_type"},
      {"label":"Financial Support","type":"long_text","key":"family_details__financial_support"},
      {"label":"Other Support","type":"long_text","key":"family_details__other_support"}
    ]},
    {"entity":"beneficiary","types":["individual"],"key":"family_members","name":"Family Members","storage":"list","fields":[
      {"label":"Name","type":"text","key":"family_members__name","required":true},
      {"label":"Relationship","type":"choice","key":"family_members__relationship","list":"family_members_relationship","required":true},
      {"label":"Age","type":"number","key":"family_members__age"},
      {"label":"Date of Birth","type":"date","key":"family_members__date_of_birth"},
      {"label":"Education","type":"text","key":"family_members__education"},
      {"label":"Marital Status","type":"choice","key":"family_members__marital_status","list":"marital_status"},
      {"label":"Occupation","type":"text","key":"family_members__occupation"},
      {"label":"Income","type":"money","key":"family_members__income"},
      {"label":"Phone(Mobile)","type":"phone","key":"family_members__phone_mobile"},
      {"label":"Remarks","type":"long_text","key":"family_members__remarks"}
    ]},
    {"entity":"beneficiary","types":["individual"],"key":"social_benefits","name":"Social Benefits","storage":"list","fields":[
      {"label":"Benefit","type":"choice","key":"social_benefits__benefit","list":"benefit","required":true},
      {"label":"Source","type":"choice","key":"social_benefits__source","list":"benefit_source"},
      {"label":"Benefit ID","type":"text","key":"social_benefits__benefit_id"},
      {"label":"Date","type":"date","key":"social_benefits__date"},
      {"label":"Remarks","type":"text","key":"social_benefits__remarks"}
    ]},
    {"entity":"beneficiary","private":true,"types":["individual"],"key":"medical_details","name":"Medical Details","storage":"single","fields":[
      {"label":"Height","type":"number","key":"medical_details__height"},
      {"label":"Weight","type":"number","key":"medical_details__weight"},
      {"label":"Blood Group","type":"choice","key":"medical_details__blood_group","list":"blood_group"},
      {"label":"General Appearance","type":"text","key":"medical_details__general_appearance"},
      {"label":"Complexion","type":"text","key":"medical_details__complexion"},
      {"label":"Identification Mark","type":"text","key":"medical_details__identification_mark"},
      {"label":"Head","type":"text","key":"medical_details__head"},
      {"label":"Eyes","type":"text","key":"medical_details__eyes"},
      {"label":"Ears, Nose and Throat","type":"text","key":"medical_details__ears_nose_and_throat"},
      {"label":"Chest, Heart and Lungs","type":"text","key":"medical_details__chest_heart_and_lungs"},
      {"label":"Abdomen","type":"text","key":"medical_details__abdomen"},
      {"label":"Extremities and Joints","type":"text","key":"medical_details__extremities_and_joints"},
      {"label":"Neurological","type":"text","key":"medical_details__neurological"},
      {"label":"Blood Report","type":"text","key":"medical_details__blood_report"},
      {"label":"Allergies","type":"long_text","key":"medical_details__allergies"},
      {"label":"Medical Insurance","type":"long_text","key":"medical_details__medical_insurance"},
      {"label":"Summary","type":"long_text","key":"medical_details__summary"}
    ]},
    {"entity":"beneficiary","private":true,"types":["individual"],"key":"medicines","name":"Medicines","storage":"list","fields":[
      {"label":"Medicine","type":"text","key":"medicines__medicine","required":true},
      {"label":"Dosage","type":"text","key":"medicines__dosage"}
    ]},
    {"entity":"beneficiary","types":["individual"],"key":"skills","name":"Skills","storage":"list","fields":[
      {"label":"Type of skill","type":"choice","key":"skills__type_of_skill","list":"skill_type","required":true},
      {"label":"Skill","type":"choice","key":"skills__skill","list":"skill_name","required":true},
      {"label":"Level","type":"choice","key":"skills__level","list":"skill_level"},
      {"label":"Date","type":"date","key":"skills__date"},
      {"label":"Recommendation","type":"long_text","key":"skills__recommendation"},
      {"label":"Remarks","type":"long_text","key":"skills__remarks"}
    ]},
    {"entity":"beneficiary","key":"needs","name":"Needs","storage":"list","fields":[
      {"label":"Area","type":"choice","key":"needs__area","list":"purpose_of_visit","required":true},
      {"label":"Date","type":"date","key":"needs__date"},
      {"label":"Priority","type":"choice","key":"needs__priority","list":"priority"},
      {"label":"Need Description","type":"long_text","key":"needs__need_description","required":true},
      {"label":"Remarks","type":"long_text","key":"needs__remarks"}
    ]},
    {"entity":"beneficiary","key":"other_addresses","name":"Other Addresses","storage":"list","fields":[
      {"label":"Address First Line","type":"text","key":"other_addresses__address_first_line","required":true},
      {"label":"Address Second Line","type":"text","key":"other_addresses__address_second_line"},
      {"label":"Address Third Line","type":"text","key":"other_addresses__address_third_line"},
      {"label":"Address Type","type":"choice","key":"other_addresses__address_type","list":"address_type"},
      {"label":"Country","type":"choice","key":"other_addresses__country","list":"country","required":true},
      {"label":"State","type":"choice","key":"other_addresses__state","list":"state","required":true},
      {"label":"District","type":"text","key":"other_addresses__district"},
      {"label":"City/Taluk","type":"text","key":"other_addresses__city_taluk","required":true},
      {"label":"Pin Code","type":"text","key":"other_addresses__pin_code"},
      {"label":"Phone(Residence)","type":"phone","key":"other_addresses__phone_residence"},
      {"label":"Phone(Mobile)","type":"phone","key":"other_addresses__phone_mobile"}
    ]},
    {"entity":"beneficiary","types":["individual"],"key":"placement_preferences","name":"Placement Preferences","storage":"single","fields":[
      {"label":"Placement Status","type":"choice","key":"placement_preferences__placement_status","list":"placement_status"},
      {"label":"Preferred Job Sector","type":"choice","key":"placement_preferences__preferred_job_sector","list":"job_sector"},
      {"label":"Aspirations","type":"choice","key":"placement_preferences__aspirations","list":"aspirations"},
      {"label":"Min Salary Expectation","type":"money","key":"placement_preferences__min_salary_expectation"},
      {"label":"Preferred Shift","type":"choice","key":"placement_preferences__preferred_shift","list":"preferred_shift"},
      {"label":"Maximum travel distance for Job","type":"text","key":"placement_preferences__maximum_travel_distance_for_job"},
      {"label":"Travel mode (For PWD)","type":"text","key":"placement_preferences__travel_mode_for_pwd"},
      {"label":"Beneficiary Seeking Training","type":"yes_no","key":"placement_preferences__beneficiary_seeking_training"},
      {"label":"Beneficiary Seeking Placement","type":"yes_no","key":"placement_preferences__beneficiary_seeking_placement"},
      {"label":"Willing to relocate","type":"yes_no","key":"placement_preferences__willing_to_relocate"},
      {"label":"Has Own Motorcycle","type":"yes_no","key":"placement_preferences__has_own_motorcycle"}
    ]},
    {"entity":"beneficiary","key":"documents","name":"Documents","storage":"list","fields":[
      {"label":"Document Type","type":"choice","key":"documents__document_type","list":"document_type","required":true},
      {"label":"Title","type":"text","key":"documents__title","required":true},
      {"label":"Description","type":"text","key":"documents__description"},
      {"label":"Date of Issue","type":"date","key":"documents__date_of_issue"},
      {"label":"Date of Expiry","type":"date","key":"documents__date_of_expiry"},
      {"label":"File","type":"file","key":"documents__file","required":true}
    ]},
    {"entity":"beneficiary","key":"remarks","name":"Remarks","storage":"single","fields":[
      {"label":"Remarks","type":"long_text","key":"remarks__remarks"}
    ]}
  ],
  "numbers": [
    {"key":"beneficiary","name":"Beneficiary file number","pattern":"{BRANCH}{FY}{N}","digits":5,"restart_yearly":true}
  ],
  "roles": [
    {"key":"program_manager","name":"Program Manager","description":"Beneficiaries, services and field work","permissions":["program.beneficiary.view","program.beneficiary.add","program.beneficiary.edit","program.beneficiary.move","program.beneficiary.private"]},
    {"key":"field_worker","name":"Field Worker","description":"Registers and updates beneficiaries","permissions":["program.beneficiary.view","program.beneficiary.add","program.beneficiary.edit"]}
  ]
}$json$);
