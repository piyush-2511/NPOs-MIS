-- ImpactOS 0034: employees. Personal details, contact, papers and so on are the admin's own form (0005), like beneficiaries.
-- What the app works with (job, dates, status, login) are columns. ID and bank numbers, and salary, have their own tables
-- and permissions. A person who is still being inducted has no code and no status, and counts nowhere yet.

insert into public.permissions values
  ('hr.employee.view', 'hr', 'See employees', 10),
  ('hr.employee.edit', 'hr', 'Add, induct and edit employees', 11),
  ('hr.employee.private', 'hr', 'See and edit ID numbers, bank details and private tabs', 12),
  ('hr.pay.view', 'hr', 'See salaries', 13),
  ('hr.pay.edit', 'hr', 'Set salaries', 14),
  ('hr.attendance', 'hr', 'Mark and see attendance', 20),
  ('hr.leave.view', 'hr', 'See the leave of everyone', 21),
  ('hr.leave.approve', 'hr', 'Approve leave, and enter leave for others', 22),
  ('hr.payroll', 'hr', 'Prepare and see payroll', 30),
  ('hr.payroll.approve', 'hr', 'Approve payroll', 31),
  ('hr.payroll.pay', 'hr', 'Record salary payments and download the bank list', 32),
  ('hr.setup', 'hr', 'Holidays, leave types, weekly off and payroll rates', 40),
  ('hr.volunteer.view', 'hr', 'See volunteers and their activities', 50),
  ('hr.volunteer.edit', 'hr', 'Add volunteers, activities and volunteer assessments', 51);
insert into public.entities values ('employee', 'hr', 'Employee', 'hr.employee.private');

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  code text,
  type_id uuid not null,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  phone text,
  email text,
  photo_file_id uuid,
  designation_id uuid,
  department_id uuid,
  branch_id uuid not null,
  reports_to uuid check (reports_to <> id),
  joined_on date not null,
  probation_ends_on date check (probation_ends_on >= joined_on),
  -- The last working day. It may lie ahead while the person serves notice.
  left_on date check (left_on >= joined_on),
  left_reason text check (char_length(left_reason) <= 500),
  pay_basis text not null default 'payroll' check (pay_basis in ('payroll', 'honorary', 'unpaid')),
  fcra_funded boolean not null default false,
  status_id uuid,
  -- The app login of this person, if any.
  member_id uuid,
  data jsonb not null default '{}' check (pg_column_size(data) < 65536),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check ((code is null) = (status_id is null)),
  check (code is null or (designation_id is not null and department_id is not null)),
  unique (organization_id, id),
  unique (organization_id, code),
  unique (organization_id, member_id),
  foreign key (organization_id, type_id) references public.record_types (organization_id, id),
  foreign key (organization_id, photo_file_id) references public.files (organization_id, id),
  foreign key (organization_id, designation_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, department_id) references public.departments (organization_id, id),
  foreign key (organization_id, branch_id) references public.branches (organization_id, id),
  foreign key (organization_id, reports_to) references public.employees (organization_id, id),
  foreign key (organization_id, status_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, member_id) references public.organization_members (organization_id, id)
);
create index employees_branch on public.employees (organization_id, branch_id);
create index employees_name on public.employees using gin (name extensions.gin_trgm_ops);

create table public.employee_private (
  employee_id uuid primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  pan_encrypted text,
  pan_last4 text check (pan_last4 ~ '^[0-9]{3}[A-Z]$'),
  pan_hash text,
  aadhaar_last4 text check (aadhaar_last4 ~ '^[0-9]{4}$'),
  uan text check (uan ~ '^[0-9]{12}$'),
  esi_number text check (esi_number ~ '^[0-9]{10,17}$'),
  bank_name text check (char_length(bank_name) <= 120),
  account_holder text check (char_length(account_holder) <= 120),
  account_encrypted text,
  account_last4 text check (account_last4 ~ '^[0-9]{4}$'),
  ifsc text check (ifsc ~ '^[A-Z]{4}0[A-Z0-9]{6}$'),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check ((pan_encrypted is null) = (pan_last4 is null) and (pan_encrypted is null) = (pan_hash is null)),
  check (num_nonnulls(bank_name, account_holder, account_encrypted, account_last4, ifsc) in (0, 5)),
  unique (organization_id, pan_hash),
  foreign key (organization_id, employee_id) references public.employees (organization_id, id) on delete cascade
);

-- One row for each change of salary. A payslip uses the row that was valid in its month.
create table public.employee_pay (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  starts_on date not null check (extract(day from starts_on) = 1),
  basic numeric(12, 2) not null check (basic > 0),
  hra numeric(12, 2) not null default 0 check (hra >= 0),
  other_allowance numeric(12, 2) not null default 0 check (other_allowance >= 0),
  pf_member boolean not null default false,
  -- PF on the whole wage, also above the ceiling. Only when both sides agreed.
  pf_above_ceiling boolean not null default false,
  esi_member boolean not null default false,
  professional_tax numeric(10, 2) not null default 0 check (professional_tax >= 0),
  tds numeric(12, 2) not null default 0 check (tds >= 0),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (employee_id, starts_on),
  foreign key (organization_id, employee_id) references public.employees (organization_id, id) on delete cascade
);

create table public.employee_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  employee_id uuid not null,
  section_id uuid not null,
  is_list boolean not null default false,
  data jsonb not null default '{}' check (pg_column_size(data) < 65536),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, employee_id) references public.employees (organization_id, id) on delete cascade,
  foreign key (organization_id, section_id) references public.form_sections (organization_id, id)
);
create unique index employee_entries_single on public.employee_entries (employee_id, section_id) where not is_list;
create index employee_entries_list on public.employee_entries (employee_id, section_id);
create index employee_entries_data on public.employee_entries using gin (data jsonb_path_ops);

call app.standard_table('public.employees');
call app.standard_table('public.employee_private', 'names_only');
call app.standard_table('public.employee_pay', 'names_only');
call app.standard_table('public.employee_entries', 'by_section');
create trigger b_lock before update on public.employee_private for each row execute function app.lock_columns('employee_id');
create trigger b_lock before update on public.employee_pay for each row execute function app.lock_columns('employee_id');

create function app.my_employee_ids() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select e.id from public.employees e where e.member_id in (select app.my_member_ids()) $$;

-- Runs with the rights of the caller, so it can tell a person from the app's own functions.
create function app.guard_employee() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user <> 'authenticated' then return new; end if;
  if tg_op = 'UPDATE' then
    if old.code is null and new.status_id is not null then raise exception 'Finish the induction' using hint = 'finishInduction'; end if;
    if old.code is not null and new.status_id is null then raise exception 'Choose a status' using hint = 'statusChoice', detail = 'status_id'; end if;
  end if;
  -- Linking a login shows that person the payslips of this employee.
  if new.member_id is not null and (tg_op = 'INSERT' or new.member_id is distinct from old.member_id)
     and new.member_id in (select app.my_member_ids()) and not app.can(new.organization_id, 'hr.pay.view') then
    raise exception 'Ask someone else to link your own login' using hint = 'linkOwn', detail = 'member_id';
  end if;
  return new;
end $$;
create trigger b_guard before insert or update on public.employees for each row execute function app.guard_employee();

create function app.check_employee() returns trigger
language plpgsql security definer set search_path = '' as $$
declare j jsonb; o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) else '{}' end; c record; v_status text; v_up uuid; i int := 0;
begin
  if tg_op = 'INSERT' and auth.uid() is not null and not (app.can(new.organization_id, 'hr.employee.edit') and new.branch_id in (select app.my_branches())) then
    raise exception 'You cannot add an employee here' using errcode = '42501';
  end if;
  new.code := case when tg_op = 'UPDATE' then old.code end;
  j := to_jsonb(new);
  if j -> 'type_id' is distinct from o -> 'type_id' and not exists (
      select 1 from public.record_types t where t.id = new.type_id and t.organization_id = new.organization_id and t.entity = 'employee' and t.active) then
    raise exception 'Choose from the list' using hint = 'listChoice', detail = 'type_id';
  end if;
  for c in select * from (values ('designation_id', 'designation'), ('status_id', 'employee_status')) x (col, list) loop
    if j ->> c.col is not null and not app.in_list(new.organization_id, (j ->> c.col)::uuid, c.list, j -> c.col is distinct from o -> c.col) then
      raise exception 'Choose from the list' using hint = 'listChoice', detail = c.col;
    end if;
  end loop;
  if new.department_id is not null and j -> 'department_id' is distinct from o -> 'department_id'
     and not exists (select 1 from public.departments d where d.id = new.department_id and d.active) then
    raise exception 'This department is switched off' using hint = 'departmentInactive', detail = 'department_id';
  end if;
  if j -> 'branch_id' is distinct from o -> 'branch_id' and not exists (select 1 from public.branches b where b.id = new.branch_id and b.active) then
    raise exception 'This branch is switched off' using hint = 'branchInactive', detail = 'branch_id';
  end if;
  if new.status_id is not null then
    v_status := (select v.behaviour from public.lookup_values v where v.id = new.status_id);
    if v_status = 'left' and new.left_on is null then raise exception 'Enter the last working day' using hint = 'leftDate', detail = 'left_on'; end if;
    if new.designation_id is null or new.department_id is null then
      raise exception 'Fill in the job' using hint = 'required', detail = case when new.designation_id is null then 'designation_id' else 'department_id' end;
    end if;
  end if;
  if new.data ->> 'date_of_birth' ~ '^\d{4}-\d{2}-\d{2}$' and (new.data ->> 'date_of_birth')::date > new.joined_on - interval '18 years' then
    raise exception 'Staff must be at least 18' using hint = 'staffAge', detail = 'date_of_birth';
  end if;
  -- Nobody reports to someone below them.
  v_up := new.reports_to;
  while v_up is not null and i < 50 loop
    if v_up = new.id then raise exception 'That person reports to this one' using hint = 'reportsLoop', detail = 'reports_to'; end if;
    v_up := (select e.reports_to from public.employees e where e.id = v_up);
    i := i + 1;
  end loop;
  -- During the induction the form is filled in step by step, so nothing is missing yet.
  perform app.check_form(new.organization_id, 'employee', new.type_id, null, new.data, j, o -> 'data', case when tg_op = 'UPDATE' then o end,
    new.status_id is not null and (tg_op = 'INSERT' or old.status_id is null or new.data is distinct from old.data));
  -- The code is given when the person really starts: at the end of the induction, or at once with Quick Add.
  if new.code is null and new.status_id is not null then new.code := app.next_number(new.organization_id, 'employee', new.branch_id); end if;
  return new;
end $$;
create trigger c_check before insert or update on public.employees for each row execute function app.check_employee();

create function app.check_employee_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
declare s public.form_sections; v_type uuid;
begin
  if tg_op = 'UPDATE' and (new.section_id <> old.section_id or new.employee_id <> old.employee_id) then
    raise exception 'This entry cannot move to another tab or person' using errcode = '22023';
  end if;
  select * into s from public.form_sections where id = new.section_id and organization_id = new.organization_id;
  select type_id into v_type from public.employees where id = new.employee_id and organization_id = new.organization_id;
  if s.entity is distinct from 'employee' or s.storage = 'main' then raise exception 'That tab is not part of the staff file' using errcode = '22023'; end if;
  if tg_op = 'INSERT' and (not s.active or (exists (select 1 from public.form_section_types x where x.section_id = s.id)
      and not exists (select 1 from public.form_section_types x where x.section_id = s.id and x.type_id = v_type))) then
    raise exception '"%" is not used for this type', s.name using errcode = '22023';
  end if;
  new.is_list := s.storage = 'list';
  perform app.check_form(new.organization_id, 'employee', v_type, s.id, new.data, '{}', case when tg_op = 'UPDATE' then old.data end, null, true);
  return new;
end $$;
create trigger c_check before insert or update on public.employee_entries for each row execute function app.check_employee_entry();

-- ---------- rules ----------
create policy read on public.employees for select to authenticated using (
  (organization_id in (select app.orgs_can('hr.employee.view')) and branch_id in (select app.my_branches())) or member_id in (select app.my_member_ids()));
create policy add on public.employees for insert to authenticated
  with check (organization_id in (select app.orgs_can('hr.employee.edit')) and branch_id in (select app.my_branches()));
create policy edit on public.employees for update to authenticated
  using (organization_id in (select app.orgs_can('hr.employee.edit')) and branch_id in (select app.my_branches()))
  with check (organization_id in (select app.orgs_can('hr.employee.edit')) and branch_id in (select app.my_branches()));
-- Only an induction that was started by mistake can be deleted.
create policy remove on public.employees for delete to authenticated
  using (code is null and organization_id in (select app.orgs_can('hr.employee.edit')) and branch_id in (select app.my_branches()));
grant select, delete, insert (organization_id, type_id, name, phone, email, photo_file_id, designation_id, department_id, branch_id, reports_to, joined_on, probation_ends_on, pay_basis, fcra_funded, status_id, member_id, data),
  update (type_id, name, phone, email, photo_file_id, designation_id, department_id, branch_id, reports_to, joined_on, probation_ends_on, left_on, left_reason, pay_basis, fcra_funded, status_id, member_id, data)
  on public.employees to authenticated;

-- Seen by those with the right, for the employees they may see. "hr.employee.view" is not enough.
create function app.hr_sees(p_employee uuid, p_permission text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.employees e where e.id = p_employee and app.can(e.organization_id, p_permission) and e.branch_id in (select app.my_branches())) $$;
create policy read on public.employee_private for select to authenticated using (app.hr_sees(employee_id, 'hr.employee.private'));
create policy add on public.employee_private for insert to authenticated with check (app.hr_sees(employee_id, 'hr.employee.private') and app.hr_sees(employee_id, 'hr.employee.edit'));
create policy edit on public.employee_private for update to authenticated
  using (app.hr_sees(employee_id, 'hr.employee.private') and app.hr_sees(employee_id, 'hr.employee.edit')) with check (app.hr_sees(employee_id, 'hr.employee.private'));
grant select, insert, update on public.employee_private to authenticated;
create policy read on public.employee_pay for select to authenticated using (app.hr_sees(employee_id, 'hr.pay.view'));
create policy add on public.employee_pay for insert to authenticated with check (app.hr_sees(employee_id, 'hr.pay.edit'));
create policy edit on public.employee_pay for update to authenticated using (app.hr_sees(employee_id, 'hr.pay.edit')) with check (app.hr_sees(employee_id, 'hr.pay.edit'));
create policy remove on public.employee_pay for delete to authenticated using (app.hr_sees(employee_id, 'hr.pay.edit'));
grant select, insert, update, delete on public.employee_pay to authenticated;

create policy read on public.employee_entries for select to authenticated using (app.hr_sees(employee_id, 'hr.employee.view')
  and exists (select 1 from public.form_sections s where s.id = section_id and (not s.is_private or s.organization_id in (select app.orgs_can('hr.employee.private')))));
create policy add on public.employee_entries for insert to authenticated with check (app.hr_sees(employee_id, 'hr.employee.edit')
  and exists (select 1 from public.form_sections s where s.id = section_id and (not s.is_private or s.organization_id in (select app.orgs_can('hr.employee.private')))));
create policy edit on public.employee_entries for update to authenticated using (app.hr_sees(employee_id, 'hr.employee.edit')) with check (app.hr_sees(employee_id, 'hr.employee.edit'));
create policy remove on public.employee_entries for delete to authenticated using (app.hr_sees(employee_id, 'hr.employee.edit'));
grant select, insert (organization_id, employee_id, section_id, data), update (data), delete on public.employee_entries to authenticated;

-- Papers that every employee needs and that are not in the file. Says only which kind is missing, so no private right is needed.
create function public.missing_papers(p_org uuid) returns table (employee_id uuid, missing uuid[])
language sql stable security definer set search_path = '' as $$
  select e.id, array_agg(v.id order by v.sort) from public.employees e
    join public.lookup_lists l on l.organization_id = e.organization_id and l.key = 'staff_document' join public.lookup_values v on v.list_id = l.id and v.active and v.behaviour = 'needed'
   where e.organization_id = p_org and p_org in (select app.orgs_can('hr.employee.view')) and e.branch_id in (select app.my_branches())
     and not exists (select 1 from public.employee_entries x where x.employee_id = e.id and x.data ->> 'papers__document' = v.key)
   group by e.id $$;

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
      or exists (select 1 from public.employee_entries e where e.data @? format('$.* ? (@ == "%s")', p_file)::jsonpath) $$;

revoke all on function app.my_employee_ids(), app.guard_employee(), app.check_employee(), app.check_employee_entry(), app.hr_sees(uuid, text) from public;
grant execute on function app.my_employee_ids(), app.hr_sees(uuid, text) to authenticated, service_role;
revoke all on function public.missing_papers(uuid) from public, anon;
grant execute on function public.missing_papers(uuid) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'employees', 180, $json${
  "lists": [
    {"key":"designation","name":"Designation","name_hi":"पदनाम","values":[{"key":"executive_director","label":"Executive Director","label_hi":"कार्यकारी निदेशक"},{"key":"program_manager","label":"Program Manager","label_hi":"कार्यक्रम प्रबंधक"},{"key":"accounts_officer","label":"Accounts Officer","label_hi":"लेखा अधिकारी"},
      {"key":"field_coordinator","label":"Field Coordinator","label_hi":"क्षेत्र समन्वयक"},{"key":"community_mobiliser","label":"Community Mobiliser","label_hi":"सामुदायिक प्रेरक"},{"key":"driver","label":"Driver","label_hi":"चालक"},{"key":"office_assistant","label":"Office Assistant","label_hi":"कार्यालय सहायक"}]},
    {"key":"employee_status","name":"Employee Status","name_hi":"कर्मचारी की स्थिति","behaviours":["active","left"],"values":[{"key":"active","label":"Active","label_hi":"सक्रिय","behaviour":"active"},{"key":"notice","label":"Serving notice","label_hi":"नोटिस अवधि","behaviour":"active"},{"key":"left","label":"Left","label_hi":"छोड़ चुके","behaviour":"left"}]},
    {"key":"staff_document","name":"Staff Documents","name_hi":"कर्मचारी के काग़ज़","behaviours":["needed","optional"],"values":[{"key":"pan_card","label":"PAN card","label_hi":"पैन कार्ड","behaviour":"needed"},{"key":"aadhaar_card","label":"Aadhaar card","label_hi":"आधार कार्ड","behaviour":"needed"},{"key":"bank_passbook","label":"Bank passbook","label_hi":"बैंक पासबुक","behaviour":"needed"},
      {"key":"offer_letter","label":"Signed offer letter","label_hi":"हस्ताक्षरित नियुक्ति पत्र","behaviour":"needed"},{"key":"education_certificate","label":"Education certificate","label_hi":"शिक्षा प्रमाणपत्र","behaviour":"optional"},{"key":"experience_letter","label":"Experience letter","label_hi":"अनुभव पत्र","behaviour":"optional"},
      {"key":"police_verification","label":"Police verification","label_hi":"पुलिस सत्यापन","behaviour":"optional"},{"key":"other","label":"Other","label_hi":"अन्य","behaviour":"optional"}]},
    {"key":"staff_policy","name":"Policies Staff Accept","name_hi":"कर्मचारी द्वारा स्वीकृत नीतियाँ","values":[{"key":"code_of_conduct","label":"Code of conduct","label_hi":"आचार संहिता"},{"key":"child_protection","label":"Child protection policy","label_hi":"बाल संरक्षण नीति"},{"key":"sexual_harassment","label":"Sexual harassment policy","label_hi":"यौन उत्पीड़न नीति"},{"key":"data_privacy","label":"Data privacy promise","label_hi":"डेटा गोपनीयता वचन"}]},
    {"key":"staff_relationship","name":"Staff Relationship","name_hi":"कर्मचारी से संबंध","values":[{"key":"spouse","label":"Spouse","label_hi":"पति/पत्नी"},{"key":"father","label":"Father","label_hi":"पिता"},{"key":"mother","label":"Mother","label_hi":"माता"},{"key":"brother","label":"Brother","label_hi":"भाई"},{"key":"sister","label":"Sister","label_hi":"बहन"},{"key":"child","label":"Son or daughter","label_hi":"बेटा या बेटी"},{"key":"other","label":"Other","label_hi":"अन्य"}]},
    {"key":"history_type","name":"Education or Work","name_hi":"शिक्षा या काम","values":[{"key":"education","label":"Education","label_hi":"शिक्षा"},{"key":"work","label":"Work","label_hi":"काम"}]}
  ],
  "types": [
    {"entity":"employee","key":"regular","name":"Regular employee","name_hi":"नियमित कर्मचारी","counts_as":"person"},{"entity":"employee","key":"contract","name":"Contract","name_hi":"अनुबंध","counts_as":"person"},
    {"entity":"employee","key":"consultant","name":"Consultant","name_hi":"सलाहकार","counts_as":"person"},{"entity":"employee","key":"intern","name":"Intern","name_hi":"प्रशिक्षु","counts_as":"person"}
  ],
  "sections": [
    {"entity":"employee","key":"personal_details","name":"Personal details","name_hi":"व्यक्तिगत विवरण","storage":"main","fields":[
      {"key":"name","label":"Full Name","label_hi":"पूरा नाम","type":"text","core":"name","locked":true,"required":true,"searchable":true,"show_in_list":true},
      {"key":"gender","label":"Gender","label_hi":"लिंग","type":"choice","list":"gender","required":true},{"key":"date_of_birth","label":"Date of Birth","label_hi":"जन्म तिथि","type":"date","required":true},
      {"key":"parent_or_spouse","label":"Father's or Spouse's Name","label_hi":"पिता या पति/पत्नी का नाम","type":"text"},{"key":"marital_status","label":"Marital Status","label_hi":"वैवाहिक स्थिति","type":"choice","list":"marital_status"},
      {"key":"blood_group","label":"Blood Group","label_hi":"रक्त समूह","type":"choice","list":"blood_group"},{"key":"photo_file_id","label":"Photo","label_hi":"फ़ोटो","type":"file","core":"photo_file_id"}
    ]},
    {"entity":"employee","key":"contact_details","name":"Contact and address","name_hi":"संपर्क और पता","storage":"main","fields":[
      {"key":"phone","label":"Mobile Number","label_hi":"मोबाइल","type":"phone","core":"phone","required":true,"searchable":true,"show_in_list":true},{"key":"alternate_phone","label":"Alternate Number","label_hi":"दूसरा नंबर","type":"phone"},
      {"key":"email","label":"Email","label_hi":"ईमेल","type":"email","core":"email","help":"Payslips are sent here."},{"key":"present_address","label":"Present Address","label_hi":"वर्तमान पता","type":"long_text","required":true},{"key":"permanent_address","label":"Permanent Address","label_hi":"स्थायी पता","type":"long_text"},
      {"key":"state","label":"State","label_hi":"राज्य","type":"choice","list":"state"},{"key":"district","label":"District","label_hi":"ज़िला","type":"text"},{"key":"pin_code","label":"Pin Code","label_hi":"पिन कोड","type":"text"}
    ]},
    {"entity":"employee","key":"family","name":"Family and emergency","name_hi":"परिवार और आपात संपर्क","storage":"single","private":true,"fields":[
      {"key":"family__emergency_name","label":"Emergency Contact Name","label_hi":"आपात संपर्क का नाम","type":"text","required":true},{"key":"family__emergency_relationship","label":"Emergency Contact Relationship","label_hi":"आपात संपर्क से संबंध","type":"choice","list":"staff_relationship","required":true},
      {"key":"family__emergency_phone","label":"Emergency Contact Phone","label_hi":"आपात संपर्क का फ़ोन","type":"phone","required":true},{"key":"family__nominee","label":"Nominee Name","label_hi":"नामित व्यक्ति","type":"text"},{"key":"family__nominee_relationship","label":"Nominee Relationship","label_hi":"नामित व्यक्ति से संबंध","type":"choice","list":"staff_relationship"},
      {"key":"family__medical","label":"Medical Conditions to Know About","label_hi":"ध्यान देने योग्य बीमारी","type":"long_text"}
    ]},
    {"entity":"employee","key":"education","name":"Education and skills","name_hi":"शिक्षा और कौशल","storage":"single","fields":[
      {"key":"education__highest","label":"Highest Qualification","label_hi":"उच्चतम योग्यता","type":"choice","list":"degree_exam","required":true},{"key":"education__experience","label":"Total Experience (years)","label_hi":"कुल अनुभव (वर्ष)","type":"number"},{"key":"education__languages","label":"Languages Known","label_hi":"भाषाएँ","type":"text"},{"key":"education__skills","label":"Skills","label_hi":"कौशल","type":"long_text"}
    ]},
    {"entity":"employee","key":"history","name":"Past education and work","name_hi":"पिछली शिक्षा और काम","storage":"list","fields":[
      {"key":"history__type","label":"Type","label_hi":"प्रकार","type":"choice","list":"history_type","required":true},{"key":"history__place","label":"Institution or Employer","label_hi":"संस्थान या नियोक्ता","type":"text","required":true},{"key":"history__title","label":"Course or Position","label_hi":"कोर्स या पद","type":"text","required":true},
      {"key":"history__from","label":"From Year","label_hi":"वर्ष से","type":"number"},{"key":"history__to","label":"To Year","label_hi":"वर्ष तक","type":"number"}
    ]},
    {"entity":"employee","key":"papers","name":"Papers","name_hi":"काग़ज़","storage":"list","private":true,"fields":[
      {"key":"papers__document","label":"Document","label_hi":"दस्तावेज़","type":"choice","list":"staff_document","required":true},{"key":"papers__file","label":"File","label_hi":"फ़ाइल","type":"file","required":true},{"key":"papers__remarks","label":"Remarks","label_hi":"टिप्पणी","type":"text"}
    ]},
    {"entity":"employee","key":"notes","name":"Notes","name_hi":"टिप्पणियाँ","storage":"single","private":true,"fields":[{"key":"notes__notes","label":"Notes","label_hi":"टिप्पणियाँ","type":"long_text"}]}
  ],
  "numbers": [{"key":"employee","name":"Employee code","pattern":"EMP-{N}","digits":3,"restart_yearly":false}],
  "roles": [
    {"key":"hr_manager","name":"HR Manager","description":"Employees, attendance, leave, volunteers and payroll. Approval and payment of salaries stay with the admin.",
     "permissions":["hr.employee.view","hr.employee.edit","hr.employee.private","hr.pay.view","hr.pay.edit","hr.attendance","hr.leave.view","hr.leave.approve","hr.payroll","hr.setup","hr.volunteer.view","hr.volunteer.edit"]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'employees';
