CREATE OR REPLACE FUNCTION public.saas_enforce_geocercas_abuse_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  v_org_id uuid;
  v_recent_creates_1h int := 0;
  v_recent_churn_24h int := 0;
begin
  v_org_id := coalesce(new.org_id, old.org_id);

  if v_org_id is null then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    select count(*)::int
    into v_recent_creates_1h
    from public.billing_guard_events e
    where e.org_id = v_org_id
      and e.resource_type = 'geocerca'
      and e.action = 'create'
      and e.created_at >= now() - interval '1 hour';

    select count(*)::int
    into v_recent_churn_24h
    from public.billing_guard_events e
    where e.org_id = v_org_id
      and e.resource_type = 'geocerca'
      and e.action in ('create', 'delete')
      and e.created_at >= now() - interval '24 hours';

    if v_recent_creates_1h >= 25 then
      raise exception 'Rate limit geocercas: demasiadas creaciones en 1 hora para esta organización';
    end if;

    if v_recent_churn_24h >= 120 then
      raise exception 'Abuse guard geocercas: demasiada rotación create/delete en 24 horas';
    end if;

    perform public.log_billing_guard_event(
      v_org_id,
      'geocerca',
      'create',
      nullif(trim(coalesce(new.nombre_ci, new.nombre, new.name, '')), ''),
      new.id,
      jsonb_build_object('source', 'trigger_before_insert')
    );

    return new;
  end if;

  if tg_op = 'UPDATE' then
    if coalesce(old.is_deleted, false) = false and coalesce(new.is_deleted, false) = true then
      perform public.log_billing_guard_event(
        v_org_id,
        'geocerca',
        'delete',
        nullif(trim(coalesce(new.nombre_ci, new.nombre, new.name, old.nombre_ci, old.nombre, old.name, '')), ''),
        coalesce(new.id, old.id),
        jsonb_build_object('source', 'trigger_soft_delete')
      );
    end if;

    return new;
  end if;

  return coalesce(new, old);
end;
$function$

