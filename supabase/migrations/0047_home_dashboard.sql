-- Home, the dashboard of all modules, and search. Everything runs with the rights of the person, except the impact totals.
-- Home shows the numbers of a module with the function of that module's own page, so the two can never differ.

-- The totals every person of the NGO sees at the top of Home. They are counts of the whole NGO, without any name.
create function public.impact_totals(p_org uuid) returns table (key text, n bigint)
language sql stable security definer set search_path = '' as $$
  select x.key, x.n from (
    select 'beneficiaries' as key, count(*) as n from public.beneficiaries where organization_id = p_org and trashed_at is null
    union all select 'services', count(*) from public.service_deliveries where organization_id = p_org
    union all select 'programs', count(*) from public.programs p join public.lookup_values v on v.id = p.status_id where p.organization_id = p_org and v.behaviour is distinct from 'closed') x
   where p_org in (select app.my_orgs()) $$;

-- What the Program box shows. Each number is the length of a list the person can open.
create function public.program_now(p_org uuid) returns table (key text, n bigint)
language sql stable security invoker set search_path = '' as $$
  select 'beneficiaries', count(*) from public.beneficiaries where organization_id = p_org and trashed_at is null
  union all select 'upcoming', count(*) from public.service_schedules where organization_id = p_org and status = 'scheduled' and scheduled_on >= app.today()
  union all select 'late', count(*) from public.service_schedules where organization_id = p_org and status = 'scheduled' and scheduled_on < app.today() $$;

-- The other modules on the dashboard. Program numbers come from program_overview, money from the finance and donation reports.
create function public.work_numbers(p_org uuid, p_from date, p_to date) returns table (key text, n bigint)
language sql stable security invoker set search_path = '' as $$
  select 'donors', count(*) from public.donors where organization_id = p_org and trashed_at is null and registered_on between p_from and p_to
  union all select 'donations', count(*) from public.donations where organization_id = p_org and donated_on between p_from and p_to
  union all select 'photos', count(*) from public.photos p join public.field_reports r on r.id = p.report_id where p.organization_id = p_org and p.status = 'approved' and r.event_on between p_from and p_to
  union all select 'volunteers', count(*) from public.volunteers where organization_id = p_org and registered_on between p_from and p_to
  union all select 'meetings', count(*) from public.meetings where organization_id = p_org and meets_on between p_from and p_to
  union all select 'resolutions', count(*) from public.resolutions where organization_id = p_org and decided_on between p_from and p_to $$;

-- Search across all modules. p_kinds are the kinds of record whose pages the person may open; the row rules decide the rest.
-- `target` is what the page needs: the id of the record that is opened, or the words that find it in its list.
-- `detail` tells two records apart: a number, or a day as 2026-04-01.
create function public.search_everywhere(p_org uuid, p_text text, p_kinds text[], p_limit int default 5)
returns table (kind text, id uuid, title text, detail text, target text)
language sql stable security invoker set search_path = '' as $$
  with w as (select btrim(p_text) as t, '%' || replace(replace(replace(btrim(p_text), '\', '\\'), '%', '\%'), '_', '\_') || '%' as l, least(greatest(p_limit, 1), 20) as m
              where char_length(btrim(p_text)) between 2 and 80)
  (select 'beneficiary', x.id, x.name, x.file_no, x.id::text from public.beneficiaries x, w where 'beneficiary' = any (p_kinds) and x.organization_id = p_org and x.trashed_at is null
     and (x.name ilike w.l or x.file_no ilike w.l or x.phone ilike w.l) order by starts_with(lower(x.name), lower(w.t)) desc, x.name, x.id limit (select m from w))
  union all (select 'program', x.id, x.name, x.funder, x.id::text from public.programs x, w where 'program' = any (p_kinds) and x.organization_id = p_org
     and (x.name ilike w.l or x.funder ilike w.l) order by starts_with(lower(x.name), lower(w.t)) desc, x.name, x.id limit (select m from w))
  union all (select 'batch', x.id, x.name, null, x.id::text from public.batches x, w where 'batch' = any (p_kinds) and x.organization_id = p_org and x.name ilike w.l order by x.name, x.id limit (select m from w))
  union all (select 'camp', x.id, x.name, x.starts_on::text, x.id::text from public.camps x, w where 'camp' = any (p_kinds) and x.organization_id = p_org and x.name ilike w.l order by x.starts_on desc, x.id limit (select m from w))
  union all (select 'external', x.id, x.name, x.starts_on::text, x.id::text from public.external_programs x, w where 'external' = any (p_kinds) and x.organization_id = p_org and x.name ilike w.l order by x.starts_on desc, x.id limit (select m from w))
  union all (select 'recruiter', x.id, x.name, x.code, x.name from public.recruiters x, w where 'recruiter' = any (p_kinds) and x.organization_id = p_org
     and (x.name ilike w.l or x.code ilike w.l or x.contact_name ilike w.l) order by x.name, x.id limit (select m from w))
  union all (select 'opportunity', x.id, x.name, x.code, x.id::text from public.job_opportunities x, w where 'opportunity' = any (p_kinds) and x.organization_id = p_org
     and (x.name ilike w.l or x.code ilike w.l) order by x.name, x.id limit (select m from w))
  union all (select 'donor', x.id, x.name, x.file_no, x.id::text from public.donors x, w where 'donor' = any (p_kinds) and x.organization_id = p_org and x.trashed_at is null
     and (x.name ilike w.l or x.file_no ilike w.l or x.phone ilike w.l or x.email ilike w.l) order by starts_with(lower(x.name), lower(w.t)) desc, x.name, x.id limit (select m from w))
  union all (select 'receipt', x.id, x.number, o.name, case when x.donation_id is null then 'in-kind/' || x.in_kind_id else 'donations/' || x.donation_id end
     from public.donation_receipts x join public.donors o on o.id = x.donor_id, w where 'receipt' = any (p_kinds) and x.organization_id = p_org and x.number ilike w.l order by x.issued_on desc, x.id limit (select m from w))
  union all (select 'entry', x.id, coalesce(nullif(x.party, ''), x.narration, x.voucher_no), x.entry_date::text, x.id::text from public.finance_entries x, w where 'entry' = any (p_kinds) and x.organization_id = p_org
     and (x.party ilike w.l or x.narration ilike w.l or x.voucher_no ilike w.l) order by x.entry_date desc, x.id limit (select m from w))
  union all (select 'claim', x.id, x.purpose, x.number, x.id::text from public.expense_claims x, w where 'claim' = any (p_kinds) and x.organization_id = p_org
     and (x.purpose ilike w.l or x.number ilike w.l) order by x.created_at desc, x.id limit (select m from w))
  union all (select 'employee', x.id, x.name, x.code, x.id::text from public.employees x, w where 'employee' = any (p_kinds) and x.organization_id = p_org and x.code is not null
     and (x.name ilike w.l or x.code ilike w.l or x.phone ilike w.l) order by starts_with(lower(x.name), lower(w.t)) desc, x.name, x.id limit (select m from w))
  union all (select 'volunteer', x.id, x.name, x.file_no, x.id::text from public.volunteers x, w where 'volunteer' = any (p_kinds) and x.organization_id = p_org
     and (x.name ilike w.l or x.file_no ilike w.l or x.phone ilike w.l) order by starts_with(lower(x.name), lower(w.t)) desc, x.name, x.id limit (select m from w))
  union all (select 'post', x.id, x.title, x.publish_on::text, x.id::text from public.content_posts x, w where 'post' = any (p_kinds) and x.organization_id = p_org and x.title ilike w.l order by x.publish_on desc nulls last, x.id limit (select m from w))
  union all (select 'story', x.id, x.title, null, x.id::text from public.stories x, w where 'story' = any (p_kinds) and x.organization_id = p_org and x.title ilike w.l order by x.updated_at desc, x.id limit (select m from w))
  union all (select 'meeting', x.id, x.title, x.meets_on::text, x.id::text from public.meetings x, w where 'meeting' = any (p_kinds) and x.organization_id = p_org and x.title ilike w.l order by x.meets_on desc, x.id limit (select m from w))
  union all (select 'resolution', x.id, left(x.resolution_text, 120), x.number, x.number from public.resolutions x, w where 'resolution' = any (p_kinds) and x.organization_id = p_org
     and (x.resolution_text ilike w.l or x.number ilike w.l) order by x.decided_on desc, x.id limit (select m from w))
  union all (select 'board', x.id, x.name, null, x.name from public.board_members x, w where 'board' = any (p_kinds) and x.organization_id = p_org and coalesce(x.ends_on, 'infinity') >= app.today() and x.name ilike w.l order by x.name, x.id limit (select m from w))
  union all (select 'member', x.id, x.name, x.number, x.number from public.association_members x, w where 'member' = any (p_kinds) and x.organization_id = p_org
     and (x.name ilike w.l or x.number ilike w.l) order by x.name, x.id limit (select m from w))
  union all (select 'policy', x.id, x.title, null, x.title from public.policies x, w where 'policy' = any (p_kinds) and x.organization_id = p_org and x.active and x.title ilike w.l order by x.title, x.id limit (select m from w)) $$;

revoke all on function public.impact_totals(uuid), public.program_now(uuid), public.work_numbers(uuid, date, date), public.search_everywhere(uuid, text, text[], int) from public, anon;
grant execute on function public.impact_totals(uuid), public.program_now(uuid), public.work_numbers(uuid, date, date), public.search_everywhere(uuid, text, text[], int) to authenticated;
