-- ImpactOS 0039: volunteers on the admin's own form (0005), their activities, and assessments of volunteers.

insert into public.entities values ('volunteer', 'hr', 'Volunteer', null);
create table public.volunteers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  file_no text not null,
  type_id uuid not null,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  registered_on date not null default current_date,
  status_id uuid not null,
  -- The preferred location.
  branch_id uuid not null,
  phone text,
  email text,
  data jsonb not null default '{}' check (pg_column_size(data) < 65536),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  unique (organization_id, file_no),
  foreign key (organization_id, type_id) references public.record_types (organization_id, id),
  foreign key (organization_id, status_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, branch_id) references public.branches (organization_id, id)
);
create index volunteers_name on public.volunteers using gin (name extensions.gin_trgm_ops);
call app.standard_table('public.volunteers');
create function app.check_volunteer() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_old jsonb;
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null and not (app.can(new.organization_id, 'hr.volunteer.edit') and new.branch_id in (select app.my_branches())) then raise exception 'You cannot add a volunteer here' using errcode = '42501'; end if;
    new.file_no := app.next_number(new.organization_id, 'volunteer', new.branch_id);
  else new.file_no := old.file_no; v_old := to_jsonb(old); end if;
  if new.type_id is distinct from (case when tg_op = 'UPDATE' then old.type_id end) and not exists (
      select 1 from public.record_types t where t.id = new.type_id and t.organization_id = new.organization_id and t.entity = 'volunteer' and t.active) then
    raise exception 'Choose from the list' using hint = 'listChoice', detail = 'type_id';
  end if;
  perform app.check_form(new.organization_id, 'volunteer', new.type_id, null, new.data, to_jsonb(new), v_old -> 'data', v_old, tg_op = 'INSERT' or new.data is distinct from old.data or new.type_id <> old.type_id);
  return new;
end $$;
create trigger c_check before insert or update on public.volunteers for each row execute function app.check_volunteer();

create table public.volunteer_activities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name_id uuid not null,
  needed int not null check (needed between 1 and 100000),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  department_id uuid,
  branch_id uuid not null,
  -- The person to ask (SPOC).
  contact_id uuid not null,
  stage_id uuid not null,
  description text check (char_length(description) <= 4000),
  deliverables text check (char_length(deliverables) <= 4000),
  file_id uuid,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id),
  foreign key (organization_id, name_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, stage_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id),
  foreign key (organization_id, branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, contact_id) references public.organization_members (organization_id, id),
  foreign key (organization_id, file_id) references public.files (organization_id, id)
);
create index volunteer_activities_date on public.volunteer_activities (organization_id, starts_on desc);
create table public.volunteer_activity_skills (
  activity_id uuid not null,
  skill_id uuid not null,
  level_id uuid,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  primary key (activity_id, skill_id),
  foreign key (organization_id, activity_id) references public.volunteer_activities (organization_id, id) on delete cascade,
  foreign key (organization_id, skill_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, level_id) references public.lookup_values (organization_id, id)
);
create table public.volunteer_assignments (
  activity_id uuid not null,
  volunteer_id uuid not null,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  hours numeric(7, 1) check (hours >= 0),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  primary key (activity_id, volunteer_id),
  foreign key (organization_id, activity_id) references public.volunteer_activities (organization_id, id) on delete cascade,
  foreign key (organization_id, volunteer_id) references public.volunteers (organization_id, id) on delete cascade
);
create index volunteer_assignments_volunteer on public.volunteer_assignments (volunteer_id);
call app.standard_table('public.volunteer_activities');
call app.standard_table('public.volunteer_activity_skills', 'none');
call app.standard_table('public.volunteer_assignments');
create function app.check_volunteer_activity() returns trigger
language plpgsql security definer set search_path = '' as $$
declare j jsonb := to_jsonb(new); o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end; c record;
begin
  for c in select * from (values ('name_id', 'volunteer_activity'), ('stage_id', 'activity_stage')) x (col, list) loop
    if not app.in_list(new.organization_id, (j ->> c.col)::uuid, c.list, j -> c.col is distinct from o -> c.col) then raise exception 'Choose from the list' using hint = 'listChoice', detail = c.col; end if;
  end loop;
  if new.file_id is not null and j -> 'file_id' is distinct from o -> 'file_id' and not app.is_my_file(new.organization_id, new.file_id) then raise exception 'Upload it again' using hint = 'fileMissing', detail = 'file_id'; end if;
  return new;
end $$;
create trigger c_check before insert or update on public.volunteer_activities for each row execute function app.check_volunteer_activity();

create policy read on public.volunteers for select to authenticated using (organization_id in (select app.orgs_can('hr.volunteer.view')) and branch_id in (select app.my_branches()));
create policy add on public.volunteers for insert to authenticated with check (organization_id in (select app.orgs_can('hr.volunteer.edit')) and branch_id in (select app.my_branches()));
create policy edit on public.volunteers for update to authenticated using (organization_id in (select app.orgs_can('hr.volunteer.edit')) and branch_id in (select app.my_branches()))
  with check (organization_id in (select app.orgs_can('hr.volunteer.edit')) and branch_id in (select app.my_branches()));
grant select, insert (organization_id, type_id, name, registered_on, status_id, branch_id, phone, email, data), update (type_id, name, registered_on, status_id, branch_id, phone, email, data) on public.volunteers to authenticated;
create policy read on public.volunteer_activities for select to authenticated using (organization_id in (select app.orgs_can('hr.volunteer.view')) and branch_id in (select app.my_branches()));
create policy add on public.volunteer_activities for insert to authenticated with check (organization_id in (select app.orgs_can('hr.volunteer.edit')) and branch_id in (select app.my_branches()));
create policy edit on public.volunteer_activities for update to authenticated using (organization_id in (select app.orgs_can('hr.volunteer.edit')) and branch_id in (select app.my_branches()))
  with check (organization_id in (select app.orgs_can('hr.volunteer.edit')) and branch_id in (select app.my_branches()));
grant select, insert (organization_id, name_id, needed, starts_on, ends_on, department_id, branch_id, contact_id, stage_id, description, deliverables, file_id),
  update (name_id, needed, starts_on, ends_on, department_id, branch_id, contact_id, stage_id, description, deliverables, file_id) on public.volunteer_activities to authenticated;
do $$
declare t text;
begin
  foreach t in array array['volunteer_activity_skills', 'volunteer_assignments'] loop
    execute format('create policy read on public.%I for select to authenticated using (exists (select 1 from public.volunteer_activities a where a.id = activity_id))', t);
    execute format('create policy add on public.%I for insert to authenticated with check (organization_id in (select app.orgs_can(''hr.volunteer.edit'')) and exists (select 1 from public.volunteer_activities a where a.id = activity_id))', t);
    execute format('create policy edit on public.%I for update to authenticated using (organization_id in (select app.orgs_can(''hr.volunteer.edit''))) with check (organization_id in (select app.orgs_can(''hr.volunteer.edit'')))', t);
    execute format('create policy remove on public.%I for delete to authenticated using (organization_id in (select app.orgs_can(''hr.volunteer.edit'')))', t);
  end loop;
end $$;
grant select, insert, update, delete on public.volunteer_activity_skills to authenticated;
grant select, delete, insert (organization_id, activity_id, volunteer_id, hours), update (hours) on public.volunteer_assignments to authenticated;

-- ---------- assessments of volunteers ----------
alter table public.assessment_templates drop constraint assessment_templates_applies_to_check, add constraint assessment_templates_applies_to_check check (applies_to in ('beneficiary', 'batch', 'volunteer'));
alter table public.assessments drop constraint assessments_check, add column volunteer_id uuid,
  add constraint assessments_check check (num_nonnulls(beneficiary_id, batch_id, volunteer_id) = 1), add foreign key (organization_id, volunteer_id) references public.volunteers (organization_id, id) on delete cascade;
create index assessments_volunteer on public.assessments (volunteer_id) where volunteer_id is not null;
drop policy read on public.assessments;
create policy read on public.assessments for select to authenticated using (
  (organization_id in (select app.orgs_can('program.assessment.view')) and (exists (select 1 from public.beneficiaries b where b.id = beneficiary_id) or exists (select 1 from public.batches x where x.id = batch_id)))
  or exists (select 1 from public.volunteers v where v.id = volunteer_id));
drop function public.save_assessment(uuid, uuid, uuid, uuid, date, text, jsonb);
create function public.save_assessment(p_id uuid, p_template uuid, p_beneficiary uuid, p_batch uuid, p_volunteer uuid, p_on date, p_note text, p_answers jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  t public.assessment_templates; a public.assessments; q public.assessment_questions; v jsonb; v_problem text; v_id uuid := p_id;
begin
  if p_id is not null then
    select * into a from public.assessments where id = p_id for update;
    if not found then raise exception 'Not found' using errcode = 'P0002'; end if;
    p_template := a.template_id; p_beneficiary := a.beneficiary_id; p_batch := a.batch_id; p_volunteer := a.volunteer_id;
  end if;
  select * into t from public.assessment_templates where id = p_template;
  if not found or not app.can(t.organization_id, case when t.applies_to = 'volunteer' then 'hr.volunteer.edit' else 'program.assessment.add' end) then
    raise exception 'You cannot fill in this assessment' using errcode = '42501';
  end if;
  if num_nonnulls(p_beneficiary, p_batch, p_volunteer) <> 1 or t.applies_to <> (case when p_beneficiary is not null then 'beneficiary' when p_batch is not null then 'batch' else 'volunteer' end) then
    raise exception 'This form is for a %', t.applies_to using errcode = 'P0001', hint = 'templateWrongKind';
  end if;
  if p_id is null and not t.active then
    raise exception 'This form is switched off' using errcode = 'P0001', hint = 'templateInactive';
  end if;
  -- The same rules as reading: the person must be able to see the beneficiary or the batch.
  if not exists (select 1 from public.beneficiaries b where b.id = p_beneficiary and b.organization_id = t.organization_id and b.trashed_at is null
                   and app.can(t.organization_id, 'program.beneficiary.view') and b.branch_id in (select app.my_branches()))
     and not exists (select 1 from public.batches b where b.id = p_batch and b.organization_id = t.organization_id
                   and app.can(t.organization_id, 'program.batch.view') and b.branch_id in (select app.my_branches()))
     and not exists (select 1 from public.volunteers v where v.id = p_volunteer and v.organization_id = t.organization_id and v.branch_id in (select app.my_branches())) then
    raise exception 'You cannot see this record' using errcode = '42501';
  end if;
  if jsonb_typeof(p_answers) is distinct from 'object' then
    raise exception 'The answers are not valid' using errcode = 'P0001', hint = 'answerInvalid';
  end if;
  if exists (select 1 from jsonb_object_keys(p_answers) k
              where not exists (select 1 from public.assessment_questions x where x.id::text = k and x.template_id = t.id)) then
    raise exception 'An answer is for a question of another form' using errcode = 'P0001', hint = 'answerInvalid';
  end if;
  for q in select * from public.assessment_questions where template_id = t.id order by sort, label loop
    v := p_answers -> q.id::text;
    if v is null or v = 'null'::jsonb or (jsonb_typeof(v) = 'string' and btrim(v #>> '{}') = '') then
      if q.required and q.active then
        raise exception '% is needed', q.label using errcode = 'P0001', hint = 'answerNeeded', detail = q.id::text;
      end if;
      continue;
    end if;
    v_problem := app.answer_problem(q, v);
    if v_problem is not null then
      raise exception '% is not valid', q.label using errcode = 'P0001', hint = v_problem, detail = q.id::text;
    end if;
  end loop;
  if p_on is null or p_on > current_date + 1 then
    raise exception 'The date is not valid' using errcode = 'P0001', hint = 'dateInvalid';
  end if;

  if p_id is null then
    insert into public.assessments (organization_id, template_id, beneficiary_id, batch_id, volunteer_id, assessed_on, note)
      values (t.organization_id, t.id, p_beneficiary, p_batch, p_volunteer, p_on, nullif(btrim(p_note), '')) returning id into v_id;
  else
    update public.assessments set assessed_on = p_on, note = nullif(btrim(p_note), '') where id = p_id;
    delete from public.assessment_answers where assessment_id = p_id and not (p_answers ? question_id::text and p_answers -> question_id::text <> 'null'::jsonb);
  end if;
  insert into public.assessment_answers (organization_id, assessment_id, question_id, value)
    select t.organization_id, v_id, k::uuid, x from jsonb_each(p_answers) e (k, x)
     where x <> 'null'::jsonb and not (jsonb_typeof(x) = 'string' and btrim(x #>> '{}') = '')
  on conflict (assessment_id, question_id) do update set value = excluded.value;
  return v_id;
end $$;
revoke all on function public.save_assessment(uuid, uuid, uuid, uuid, uuid, date, text, jsonb) from public, anon;
grant execute on function public.save_assessment(uuid, uuid, uuid, uuid, uuid, date, text, jsonb) to authenticated;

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
      or exists (select 1 from public.volunteer_activities a where a.file_id = p_file) $$;
revoke all on function app.check_volunteer(), app.check_volunteer_activity() from public;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'volunteers', 190, $json${
  "lists": [
    {"key":"volunteer_status","name":"Volunteer Status","name_hi":"स्वयंसेवक की स्थिति","behaviours":["open","closed"],"values":[{"key":"active","label":"Active","label_hi":"सक्रिय","behaviour":"open"},{"key":"on_hold","label":"On hold","label_hi":"रुका हुआ","behaviour":"closed"},{"key":"inactive","label":"Inactive","label_hi":"निष्क्रिय","behaviour":"closed"}]},
    {"key":"volunteer_company","name":"Volunteer Company","name_hi":"स्वयंसेवक की कंपनी","values":[{"key":"none","label":"None","label_hi":"कोई नहीं"}]},
    {"key":"volunteer_activity","name":"Volunteer Activity","name_hi":"स्वयंसेवा गतिविधि","values":[{"key":"tree_plantation","label":"Tree plantation drive","label_hi":"वृक्षारोपण"},{"key":"teaching","label":"Teaching support","label_hi":"शिक्षण सहयोग"},{"key":"health_camp","label":"Health camp support","label_hi":"स्वास्थ्य शिविर सहयोग"},{"key":"fundraising","label":"Fundraising event","label_hi":"दान संग्रह कार्यक्रम"},{"key":"data_entry","label":"Data entry","label_hi":"डेटा प्रविष्टि"}]},
    {"key":"activity_stage","name":"Activity Stage","name_hi":"गतिविधि का चरण","behaviours":["open","closed"],"values":[{"key":"planned","label":"Planned","label_hi":"नियोजित","behaviour":"open"},{"key":"ongoing","label":"Ongoing","label_hi":"चालू","behaviour":"open"},{"key":"completed","label":"Completed","label_hi":"पूरी","behaviour":"closed"},{"key":"cancelled","label":"Cancelled","label_hi":"रद्द","behaviour":"closed"}]}
  ],
  "types": [{"entity":"volunteer","key":"individual","name":"Individual","name_hi":"व्यक्ति","counts_as":"person"},{"entity":"volunteer","key":"student","name":"Student","name_hi":"विद्यार्थी","counts_as":"person"},{"entity":"volunteer","key":"corporate","name":"Corporate","name_hi":"कंपनी से","counts_as":"person"},{"entity":"volunteer","key":"online","name":"Online","name_hi":"ऑनलाइन","counts_as":"person"}],
  "sections": [
    {"entity":"volunteer","key":"personal_details","name":"Volunteer details","name_hi":"स्वयंसेवक विवरण","storage":"main","fields":[
      {"key":"name","label":"Name","label_hi":"नाम","type":"text","core":"name","locked":true,"required":true,"searchable":true,"show_in_list":true},{"key":"registered_on","label":"Registration Date","label_hi":"पंजीकरण तिथि","type":"date","core":"registered_on","locked":true,"required":true},
      {"key":"status_id","label":"Volunteer Status","label_hi":"स्थिति","type":"choice","core":"status_id","list":"volunteer_status","locked":true,"required":true},{"key":"branch_id","label":"Preferred Location","label_hi":"पसंद का स्थान","type":"branch","core":"branch_id","locked":true,"required":true},
      {"key":"gender","label":"Gender","label_hi":"लिंग","type":"choice","list":"gender","required":true},{"key":"date_of_birth","label":"Date of Birth","label_hi":"जन्म तिथि","type":"date"},{"key":"work_from_home","label":"Works From Home","label_hi":"घर से काम","type":"yes_no"},{"key":"skills","label":"Skills","label_hi":"कौशल","type":"multi_choice","list":"skill_name"}
    ]},
    {"entity":"volunteer","key":"contact_details","name":"Contact","name_hi":"संपर्क","storage":"main","fields":[
      {"key":"phone","label":"Mobile Number","label_hi":"मोबाइल","type":"phone","core":"phone","required":true,"searchable":true,"show_in_list":true},{"key":"alternate_phone","label":"Alternate Number","label_hi":"दूसरा नंबर","type":"phone"},{"key":"email","label":"Email","label_hi":"ईमेल","type":"email","core":"email"},
      {"key":"address","label":"Address","label_hi":"पता","type":"long_text"},{"key":"city_or_taluk","label":"City or Taluk","label_hi":"शहर या तालुका","type":"text"},{"key":"state","label":"State","label_hi":"राज्य","type":"choice","list":"state"},{"key":"pin_code","label":"Pin/Zip Code","label_hi":"पिन कोड","type":"text"},
      {"key":"company","label":"Company Name","label_hi":"कंपनी","type":"choice","list":"volunteer_company"},{"key":"designation","label":"Designation","label_hi":"पदनाम","type":"text"},{"key":"qualification","label":"Qualification","label_hi":"योग्यता","type":"choice","list":"degree_exam"}
    ]}
  ],
  "numbers": [{"key":"volunteer","name":"Volunteer number","pattern":"V{FY}{N}","digits":3,"restart_yearly":true}]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'volunteers';
