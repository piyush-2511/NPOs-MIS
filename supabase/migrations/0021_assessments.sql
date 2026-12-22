-- ImpactOS 0021: assessments. The admin makes a form with any number of questions; staff fill it in for a beneficiary
-- or a batch. A form that has been used keeps the kind of each question, so old answers keep their meaning.

insert into public.permissions values
  ('program.assessment.view', 'program', 'See assessments', 40),
  ('program.assessment.add', 'program', 'Fill in assessments', 41),
  ('program.assessment.tools', 'program', 'Make and change assessment forms', 42);

create table public.assessment_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  version smallint not null default 1 check (version between 1 and 999),
  applies_to text not null check (applies_to in ('beneficiary', 'batch')),
  description text check (char_length(description) <= 1000),
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  unique (organization_id, id)
);
create unique index assessment_templates_name on public.assessment_templates (organization_id, lower(btrim(name)), version);

create table public.assessment_questions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  template_id uuid not null,
  label text not null check (char_length(btrim(label)) between 2 and 300),
  label_hi text check (char_length(label_hi) <= 300),
  kind text not null check (kind in ('text', 'number', 'date', 'yes_no', 'rating', 'choice')),
  list_id uuid,
  required boolean not null default false,
  sort int not null default 100,
  active boolean not null default true,
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check ((kind = 'choice') = (list_id is not null)),
  unique (organization_id, id),
  foreign key (organization_id, template_id) references public.assessment_templates (organization_id, id) on delete cascade,
  foreign key (organization_id, list_id) references public.lookup_lists (organization_id, id)
);
create index assessment_questions_template on public.assessment_questions (template_id, sort);

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  template_id uuid not null,
  beneficiary_id uuid,
  batch_id uuid,
  assessed_on date not null check (assessed_on <= current_date + 1),
  note text check (char_length(note) <= 2000),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  check (num_nonnulls(beneficiary_id, batch_id) = 1),
  unique (organization_id, id),
  foreign key (organization_id, template_id) references public.assessment_templates (organization_id, id),
  foreign key (organization_id, beneficiary_id) references public.beneficiaries (organization_id, id) on delete cascade,
  foreign key (organization_id, batch_id) references public.batches (organization_id, id) on delete cascade
);
create index assessments_template on public.assessments (template_id, assessed_on desc);
create index assessments_ben on public.assessments (beneficiary_id);
create index assessments_batch on public.assessments (batch_id);

create table public.assessment_answers (
  organization_id uuid not null,
  assessment_id uuid not null,
  question_id uuid not null,
  value jsonb not null check (pg_column_size(value) < 8192),
  created_at timestamptz not null default now(), created_by uuid,
  updated_at timestamptz not null default now(), updated_by uuid,
  primary key (assessment_id, question_id),
  foreign key (organization_id, assessment_id) references public.assessments (organization_id, id) on delete cascade,
  foreign key (organization_id, question_id) references public.assessment_questions (organization_id, id)
);
create index assessment_answers_question on public.assessment_answers (question_id);

call app.standard_table('public.assessment_templates');
call app.standard_table('public.assessment_questions');
call app.standard_table('public.assessments');
call app.standard_table('public.assessment_answers', 'none');
create trigger b_lock before update on public.assessment_templates for each row execute function app.lock_columns('applies_to');
create trigger b_lock before update on public.assessment_questions for each row execute function app.lock_columns('template_id', 'kind', 'list_id');

-- A question of a used form may be renamed or hidden, but no new question that must be answered can be added.
create function app.guard_question() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.required and (tg_op = 'INSERT' or not old.required)
     and exists (select 1 from public.assessments a where a.template_id = new.template_id) then
    raise exception 'This form has been used. Make a new version to add a question that must be answered' using errcode = 'P0001', hint = 'templateUsed';
  end if;
  return new;
end $$;
create trigger c_guard before insert or update on public.assessment_questions for each row execute function app.guard_question();

-- Is this answer right for the question? Returns the key of a message, or null when it is fine.
create function app.answer_problem(q public.assessment_questions, v jsonb) returns text
language plpgsql stable security definer set search_path = '' as $$
declare t text := v #>> '{}';
begin
  case q.kind
    when 'number' then if jsonb_typeof(v) <> 'number' then return 'numberInvalid'; end if;
    when 'rating' then if jsonb_typeof(v) <> 'number' or t !~ '^[1-5]$' then return 'ratingInvalid'; end if;
    when 'yes_no' then if jsonb_typeof(v) <> 'boolean' then return 'answerInvalid'; end if;
    when 'date' then
      if jsonb_typeof(v) <> 'string' or t !~ '^\d{4}-\d{2}-\d{2}$' then return 'dateInvalid'; end if;
      begin perform t::date; exception when others then return 'dateInvalid'; end;
    when 'choice' then
      if jsonb_typeof(v) <> 'string' or not exists (select 1 from public.lookup_values l where l.list_id = q.list_id and l.key = t and l.active) then
        return 'answerInvalid';
      end if;
    else
      if jsonb_typeof(v) <> 'string' or char_length(t) > 2000 then return 'answerInvalid'; end if;
  end case;
  return null;
end $$;

-- Saves one filled-in form, new or changed, with all its answers at once. p_answers is {"question id": value}.
create function public.save_assessment(p_id uuid, p_template uuid, p_beneficiary uuid, p_batch uuid, p_on date, p_note text, p_answers jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  t public.assessment_templates; a public.assessments; q public.assessment_questions; v jsonb; v_problem text; v_id uuid := p_id;
begin
  if p_id is not null then
    select * into a from public.assessments where id = p_id for update;
    if not found then raise exception 'Not found' using errcode = 'P0002'; end if;
    p_template := a.template_id; p_beneficiary := a.beneficiary_id; p_batch := a.batch_id;
  end if;
  select * into t from public.assessment_templates where id = p_template;
  if not found or not app.can(t.organization_id, 'program.assessment.add') then
    raise exception 'You cannot fill in this assessment' using errcode = '42501';
  end if;
  if num_nonnulls(p_beneficiary, p_batch) <> 1 or (t.applies_to = 'beneficiary') <> (p_beneficiary is not null) then
    raise exception 'This form is for a %', t.applies_to using errcode = 'P0001', hint = 'templateWrongKind';
  end if;
  if p_id is null and not t.active then
    raise exception 'This form is switched off' using errcode = 'P0001', hint = 'templateInactive';
  end if;
  -- The same rules as reading: the person must be able to see the beneficiary or the batch.
  if not exists (select 1 from public.beneficiaries b where b.id = p_beneficiary and b.organization_id = t.organization_id and b.trashed_at is null
                   and app.can(t.organization_id, 'program.beneficiary.view') and b.branch_id in (select app.my_branches()))
     and not exists (select 1 from public.batches b where b.id = p_batch and b.organization_id = t.organization_id
                   and app.can(t.organization_id, 'program.batch.view') and b.branch_id in (select app.my_branches())) then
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
    insert into public.assessments (organization_id, template_id, beneficiary_id, batch_id, assessed_on, note)
      values (t.organization_id, t.id, p_beneficiary, p_batch, p_on, nullif(btrim(p_note), '')) returning id into v_id;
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

-- ---------- rules ----------
create policy read on public.assessment_templates for select to authenticated using (organization_id in (select app.my_orgs()));
create policy add on public.assessment_templates for insert to authenticated with check (organization_id in (select app.orgs_can('program.assessment.tools')));
create policy edit on public.assessment_templates for update to authenticated
  using (organization_id in (select app.orgs_can('program.assessment.tools'))) with check (organization_id in (select app.orgs_can('program.assessment.tools')));
grant select, insert (organization_id, name, version, applies_to, description), update (name, description, active) on public.assessment_templates to authenticated;

create policy read on public.assessment_questions for select to authenticated using (organization_id in (select app.my_orgs()));
create policy add on public.assessment_questions for insert to authenticated with check (organization_id in (select app.orgs_can('program.assessment.tools')));
create policy edit on public.assessment_questions for update to authenticated
  using (organization_id in (select app.orgs_can('program.assessment.tools'))) with check (organization_id in (select app.orgs_can('program.assessment.tools')));
grant select, insert (organization_id, template_id, label, label_hi, kind, list_id, required, sort), update (label, label_hi, required, sort, active)
  on public.assessment_questions to authenticated;

create policy read on public.assessments for select to authenticated using (
  organization_id in (select app.orgs_can('program.assessment.view'))
  and (exists (select 1 from public.beneficiaries b where b.id = beneficiary_id) or exists (select 1 from public.batches x where x.id = batch_id)));
grant select on public.assessments to authenticated;
create policy read on public.assessment_answers for select to authenticated using (exists (select 1 from public.assessments a where a.id = assessment_id));
grant select on public.assessment_answers to authenticated;

revoke all on function app.guard_question(), app.answer_problem(public.assessment_questions, jsonb) from public;
revoke all on function public.save_assessment(uuid, uuid, uuid, uuid, date, text, jsonb) from public, anon;
grant execute on function public.save_assessment(uuid, uuid, uuid, uuid, date, text, jsonb) to authenticated;

insert into public.setup_templates (template, part, sort, content) values ('standard', 'assessments', 60, $json${
  "roles": [
    {"key":"program_manager","name":"Program Manager","permissions":["program.assessment.view","program.assessment.add","program.assessment.tools"]},
    {"key":"field_worker","name":"Field Worker","permissions":["program.assessment.view","program.assessment.add"]}
  ]
}$json$);
select app.apply_template(o.id, t.content) from public.organizations o, public.setup_templates t where t.part = 'assessments';
