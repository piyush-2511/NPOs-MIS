-- A policy without a file is accepted by its summary. That text, too, may change only with a new version.
create or replace function app.check_policy() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.policies;
begin
  if tg_op = 'UPDATE' then o := old; end if;
  new.version := btrim(new.version);
  if not app.in_list(new.organization_id, new.category_id, 'policy_category', new.category_id is distinct from o.category_id) then raise exception 'Choose from the list' using hint = 'listChoice', detail = 'category_id'; end if;
  if new.approved_on > app.today() then raise exception 'The date is in the future' using hint = 'dateFuture', detail = 'approved_on'; end if;
  if new.review_on < new.approved_on then raise exception 'Too early' using hint = 'endBeforeStart', detail = 'review_on'; end if;
  if new.file_id is not null and new.file_id is distinct from o.file_id and not app.is_my_file(new.organization_id, new.file_id) then raise exception 'Upload it again' using hint = 'fileMissing', detail = 'file_id'; end if;
  -- Without a file, the summary is the text that people accepted.
  -- People accepted a text. Another text needs another version, and then everyone accepts again.
  if tg_op = 'UPDATE' and new.version = o.version and (new.file_id is distinct from o.file_id or (o.file_id is null and new.summary is distinct from o.summary)) and exists (select 1 from public.policy_acceptances where policy_id = o.id and version = o.version) then
    raise exception 'A new text needs a new version' using hint = 'policyVersion', detail = 'version'; end if;
  return new;
end $$;
