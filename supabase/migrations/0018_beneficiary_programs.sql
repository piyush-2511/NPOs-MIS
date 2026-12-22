-- ImpactOS 0018: which programs a beneficiary is in, the history of status changes, and files of the beneficiary file.

create table public.beneficiary_programs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  beneficiary_id uuid not null,
  program_id uuid not null,
  joined_on date not null default current_date,
  left_on date check (left_on >= joined_on),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade,
  foreign key (organization_id, program_id) references public.programs (organization_id, id)
);
create unique index beneficiary_programs_current on public.beneficiary_programs (beneficiary_id, program_id) where left_on is null;
create index beneficiary_programs_program on public.beneficiary_programs (program_id);
call app.standard_table('public.beneficiary_programs');
create trigger b_lock before update on public.beneficiary_programs for each row execute function app.lock_columns('beneficiary_id', 'program_id');

create policy read on public.beneficiary_programs for select to authenticated
  using (exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy add on public.beneficiary_programs for insert to authenticated
  with check (organization_id in (select app.orgs_can('program.beneficiary.edit')) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
create policy edit on public.beneficiary_programs for update to authenticated
  using (organization_id in (select app.orgs_can('program.beneficiary.edit')) and exists (select 1 from public.beneficiaries b where b.id = beneficiary_id))
  with check (organization_id in (select app.orgs_can('program.beneficiary.edit')));
grant select, insert (organization_id, beneficiary_id, program_id, joined_on, left_on, note), update (joined_on, left_on, note)
  on public.beneficiary_programs to authenticated;

-- ---------- status changes ----------
-- The status is changed only through set_beneficiary_status, so every change keeps its date and reason.
create table public.beneficiary_status_changes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  beneficiary_id uuid not null,
  from_status_id uuid not null,
  to_status_id uuid not null,
  changed_on date not null,
  reason text check (char_length(reason) <= 1000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade,
  foreign key (organization_id, from_status_id) references public.lookup_values (organization_id, id),
  foreign key (organization_id, to_status_id) references public.lookup_values (organization_id, id)
);
create index beneficiary_status_changes_ben on public.beneficiary_status_changes (beneficiary_id, changed_on desc);
call app.standard_table('public.beneficiary_status_changes', 'none');

create policy read on public.beneficiary_status_changes for select to authenticated
  using (exists (select 1 from public.beneficiaries b where b.id = beneficiary_id));
grant select on public.beneficiary_status_changes to authenticated;

revoke update (status_id) on public.beneficiaries from authenticated;

create function public.set_beneficiary_status(p_beneficiary uuid, p_status uuid, p_on date default current_date, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare b public.beneficiaries;
begin
  select * into b from public.beneficiaries where id = p_beneficiary for update;
  if not found or b.trashed_at is not null or not app.can(b.organization_id, 'program.beneficiary.edit')
     or b.branch_id not in (select app.my_branches()) then
    raise exception 'You cannot change this beneficiary' using errcode = '42501';
  end if;
  if p_status = b.status_id then return; end if;
  if not app.in_list(b.organization_id, p_status, 'beneficiary_status') then
    raise exception 'Choose a status from the list' using errcode = 'P0001', hint = 'statusChoice';
  end if;
  if p_on is null or p_on > current_date + 1 or p_on < b.registered_on then
    raise exception 'The date of the change is not valid' using errcode = 'P0001', hint = 'statusDate';
  end if;
  insert into public.beneficiary_status_changes (organization_id, beneficiary_id, from_status_id, to_status_id, changed_on, reason)
    values (b.organization_id, b.id, b.status_id, p_status, p_on, nullif(btrim(p_reason), ''));
  update public.beneficiaries set status_id = p_status where id = b.id;
end $$;
revoke all on function public.set_beneficiary_status(uuid, uuid, date, text) from public, anon;
grant execute on function public.set_beneficiary_status(uuid, uuid, date, text) to authenticated;

-- ---------- files of the beneficiary file ----------
-- The photo and the files in the Documents tab are opened by anyone who may see that beneficiary or tab.
create index beneficiary_entries_data on public.beneficiary_entries using gin (data jsonb_path_ops);

create or replace function public.can_open_file(p_file uuid) returns boolean
language sql stable security invoker set search_path = '' as $$
  select exists (select 1 from public.files f where f.id = p_file)
      or exists (select 1 from public.finance_entries e where e.file_id = p_file)
      or exists (select 1 from public.expense_claim_bills b where b.file_id = p_file)
      or exists (select 1 from public.beneficiaries b where b.photo_file_id = p_file)
      or exists (select 1 from public.beneficiary_entries e where e.data @? format('$.* ? (@ == "%s")', p_file)::jsonpath)
      or exists (select 1 from public.beneficiary_consents c where c.file_id = p_file) $$;
