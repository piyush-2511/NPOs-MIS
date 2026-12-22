-- ImpactOS 0025: counts for the Program dashboards and the program page. Every function runs as the signed-in person,
-- so the counts include only what that person may see. Reports are read from the tables themselves.
-- The dashboards read the starting fields "gender", "date_of_birth", "population" and "purpose_of_visit" of the
-- beneficiary form. If an NGO hides one of them, its charts are simply empty.

insert into public.permissions values ('program.report.view', 'program', 'See Program dashboards and reports', 70);

-- The age group of a person on today's date. Groups and places have none.
create function app.age_band(p_dob text, p_counts_as text) returns text
language sql stable set search_path = '' as $$
  select case
    when p_counts_as <> 'person' or p_dob is null or p_dob !~ '^\d{4}-\d{2}-\d{2}$' then 'none'
    else (select case when y < 5 then 'u5' when y < 15 then '5_15' when y < 25 then '15_25' when y < 50 then '25_50' else '50p' end
            from (select extract(year from age(current_date, p_dob::date))::int y) a)
  end $$;

-- Counts for the period tiles on the Program dashboard.
create function public.program_overview(p_org uuid, p_from date, p_to date) returns table (key text, n bigint)
language sql stable security invoker set search_path = '' as $$
  select 'beneficiaries', count(*) from public.beneficiaries where organization_id = p_org and trashed_at is null and registered_on between p_from and p_to
  union all select 'scheduled', count(*) from public.service_schedules where organization_id = p_org and status = 'scheduled' and scheduled_on between p_from and p_to
  union all select 'availed', count(*) from public.service_deliveries where organization_id = p_org and starts_on between p_from and p_to
  union all select 'sessions', count(*) from public.service_sessions where organization_id = p_org and session_on between p_from and p_to
  union all select 'assessments', count(*) from public.assessments where organization_id = p_org and assessed_on between p_from and p_to
  union all select 'goal_sheets', count(*) from public.goal_sheets where organization_id = p_org and starts_on between p_from and p_to
  union all select 'camps', count(*) from public.camps where organization_id = p_org and starts_on between p_from and p_to
  union all select 'external', count(*) from public.external_programs where organization_id = p_org and starts_on between p_from and p_to
  union all select 'programs', count(*) from public.programs where organization_id = p_org and starts_on between p_from and p_to
  union all select 'batches', count(*) from public.batches where organization_id = p_org and formed_on between p_from and p_to
  union all select 'placements', count(*) from public.placements where organization_id = p_org and placed_on between p_from and p_to $$;

-- Beneficiaries registered in the period, counted in the ways the "Beneficiary counts" dashboard shows them.
--   chart        a                   b
--   age_gender   age group           gender key
--   gender       gender key
--   type_gender  type id             gender key
--   month        YYYY-MM
--   status       status id
--   population   population key
--   purpose      purpose key         YYYY-MM
create function public.beneficiary_counts(p_org uuid, p_branch uuid, p_from date, p_to date) returns table (chart text, a text, b text, n bigint)
language sql stable security invoker set search_path = '' as $$
  with x as (
    select b.type_id::text as type, b.status_id::text as status, coalesce(b.data ->> 'gender', '') as gender,
           coalesce(b.data ->> 'population', '') as population, coalesce(b.data ->> 'purpose_of_visit', '') as purpose,
           to_char(b.registered_on, 'YYYY-MM') as month, app.age_band(b.data ->> 'date_of_birth', t.counts_as) as band, t.counts_as
      from public.beneficiaries b join public.record_types t on t.id = b.type_id
     where b.organization_id = p_org and b.trashed_at is null
       and (p_branch is null or b.branch_id = p_branch)
       and (p_from is null or b.registered_on >= p_from) and (p_to is null or b.registered_on <= p_to))
  select 'age_gender', band, gender, count(*) from x where counts_as = 'person' group by band, gender
  union all select 'gender', gender, null, count(*) from x where counts_as = 'person' group by gender
  union all select 'type_gender', type, gender, count(*) from x group by type, gender
  union all select 'month', month, null, count(*) from x group by month
  union all select 'status', status, null, count(*) from x group by status
  union all select 'population', population, null, count(*) from x where population <> '' group by population
  union all select 'purpose', purpose, month, count(*) from x where purpose <> '' group by purpose, month $$;

-- Services given to beneficiaries in the period, for the "Service counts" dashboard.
--   age_gender (age group, gender), gender, department (department id), service_type (type id), service_gender (service id, gender)
create function public.service_counts(p_org uuid, p_branch uuid, p_provider uuid, p_from date, p_to date) returns table (chart text, a text, b text, n bigint)
language sql stable security invoker set search_path = '' as $$
  with x as (
    select d.service_id::text as service, s.type_id::text as stype, coalesce(d.department_id::text, '') as dept,
           coalesce(b.data ->> 'gender', '') as gender, app.age_band(b.data ->> 'date_of_birth', t.counts_as) as band, t.counts_as
      from public.service_deliveries d
      join public.services s on s.id = d.service_id
      join public.beneficiaries b on b.id = d.beneficiary_id
      join public.record_types t on t.id = b.type_id
     where d.organization_id = p_org
       and (p_branch is null or d.branch_id = p_branch) and (p_provider is null or d.provider_id = p_provider)
       and (p_from is null or d.starts_on >= p_from) and (p_to is null or d.starts_on <= p_to))
  select 'age_gender', band, gender, count(*) from x where counts_as = 'person' group by band, gender
  union all select 'gender', gender, null, count(*) from x where counts_as = 'person' group by gender
  union all select 'department', dept, null, count(*) from x group by dept
  union all select 'service_type', stype, null, count(*) from x group by stype
  union all select 'service_gender', service, gender, count(*) from x group by service, gender $$;

-- What has happened in one program, for its page.
create function public.program_numbers(p_program uuid) returns table (key text, n bigint)
language sql stable security invoker set search_path = '' as $$
  select 'beneficiaries', count(*) from public.beneficiary_programs where program_id = p_program and left_on is null
  union all select 'scheduled', count(*) from public.service_schedules where program_id = p_program and status = 'scheduled'
  union all select 'availed', count(*) from public.service_deliveries where program_id = p_program
  union all select 'batches', count(*) from public.batches where program_id = p_program
  union all select 'camps', count(*) from public.camps where program_id = p_program
  union all select 'external', count(*) from public.external_programs where program_id = p_program $$;

revoke all on function app.age_band(text, text) from public;
grant execute on function app.age_band(text, text) to authenticated, service_role;
revoke all on function public.program_overview(uuid, date, date), public.beneficiary_counts(uuid, uuid, date, date),
  public.service_counts(uuid, uuid, uuid, date, date), public.program_numbers(uuid) from public, anon;
grant execute on function public.program_overview(uuid, date, date), public.beneficiary_counts(uuid, uuid, date, date),
  public.service_counts(uuid, uuid, uuid, date, date), public.program_numbers(uuid) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'program_reports', 100, $json${
  "roles": [
    {"key":"program_manager","name":"Program Manager","permissions":["program.report.view"]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'program_reports';
