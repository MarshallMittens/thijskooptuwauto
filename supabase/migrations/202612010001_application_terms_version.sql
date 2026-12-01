-- Allow the new legal version alongside the previous version during rolling deployment.
-- Only change the version guard. Preserve the function body and existing ACL.
do $migration$
declare
  v_definition text;
  v_old constant text := $old$coalesce(p_payload#>>'{legalAcceptance,version}', '') <> '2026-11-30'$old$;
  v_new constant text := $new$coalesce(p_payload#>>'{legalAcceptance,version}', '') not in ('2026-11-30', '2026-12-01')$new$;
begin
  select pg_get_functiondef('public.finalize_public_application(uuid,text,text,jsonb,jsonb)'::regprocedure) into v_definition;
  if strpos(v_definition, v_new) > 0 then return; end if;
  if (length(v_definition) - length(replace(v_definition, v_old, ''))) <> length(v_old) then
    raise exception 'unexpected_terms_version_guard';
  end if;
  execute replace(v_definition, v_old, v_new);
end;
$migration$;
