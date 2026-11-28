-- REVIEW ONLY: exclusively Supabase Preview mujwsfhkocsuuahlrssn.
-- Requires explicit authorization before hosted execution. No activations or existing-row edits.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
ALTER TABLE public.work_order_participants ADD CONSTRAINT work_participants_execution_reference UNIQUE(org_id,work_order_id,id);
CREATE TABLE public.work_execution_sessions (
 id uuid PRIMARY KEY, org_id uuid NOT NULL, work_order_id uuid NOT NULL,
 participant_id uuid NOT NULL, actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 state text NOT NULL CHECK(state IN ('active','paused','completed')),
 version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 started_at timestamptz NOT NULL, active_since timestamptz, completed_at timestamptz,
 elapsed_seconds numeric(20,6) NOT NULL DEFAULT 0 CHECK(elapsed_seconds>=0 AND elapsed_seconds<1e14),
 updated_at timestamptz NOT NULL,
 UNIQUE(org_id,id), UNIQUE(org_id,participant_id),
 FOREIGN KEY(org_id,work_order_id) REFERENCES public.work_orders(org_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 FOREIGN KEY(org_id,work_order_id,participant_id) REFERENCES public.work_order_participants(org_id,work_order_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 CHECK((state='active')=(active_since IS NOT NULL)),
 CHECK((state='completed')=(completed_at IS NOT NULL)),
 CHECK(updated_at>=started_at AND (active_since IS NULL OR active_since>=started_at) AND (completed_at IS NULL OR completed_at>=started_at))
);
CREATE TABLE public.work_progress_entries (
 id uuid PRIMARY KEY, org_id uuid NOT NULL, session_id uuid NOT NULL,
 declared_quantity numeric(20,6) NOT NULL CHECK(declared_quantity>0 AND declared_quantity<1e14),
 note text NOT NULL DEFAULT '' CHECK(length(note)<=2000),
 recorded_at timestamptz NOT NULL,
 review_status text NOT NULL DEFAULT 'pending' CHECK(review_status IN ('pending','approved','rejected')),
 approved_quantity numeric(20,6), reviewed_by uuid REFERENCES auth.users(id) ON DELETE RESTRICT,
 reviewed_at timestamptz, review_note text NOT NULL DEFAULT '' CHECK(length(review_note)<=2000),
 version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 UNIQUE(org_id,id),
 FOREIGN KEY(org_id,session_id) REFERENCES public.work_execution_sessions(org_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 CHECK((review_status='pending' AND approved_quantity IS NULL AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note='') OR
 (review_status='approved' AND approved_quantity IS NOT NULL AND reviewed_at IS NOT NULL AND approved_quantity>0 AND approved_quantity<=declared_quantity AND reviewed_by IS NOT NULL AND reviewed_at>=recorded_at AND (approved_quantity=declared_quantity OR length(trim(review_note))>0)) OR
 (review_status='rejected' AND approved_quantity IS NOT NULL AND reviewed_at IS NOT NULL AND approved_quantity=0 AND reviewed_by IS NOT NULL AND reviewed_at>=recorded_at AND length(trim(review_note))>0))
);
CREATE INDEX work_execution_order ON public.work_execution_sessions(org_id,work_order_id,id);
CREATE INDEX work_execution_actor ON public.work_execution_sessions(org_id,actor_id,id);
CREATE INDEX work_progress_session ON public.work_progress_entries(org_id,session_id,id);
ALTER TABLE public.work_execution_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.work_progress_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.work_execution_sessions,public.work_progress_entries FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.save_work_execution(p_org uuid,p_actor uuid,p_runtime boolean,p_operation uuid,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
 r text; h text; prior public.operations_requests%rowtype; w public.work_orders%rowtype;
 part public.work_order_participants%rowtype; s public.work_execution_sessions%rowtype;
 e public.work_progress_entries%rowtype; before_doc jsonb; result jsonb;
 iid uuid; order_id uuid; expected bigint; q numeric; precision_digits smallint; t timestamptz;
BEGIN
 r:=public.operations_actor_role(p_org,p_actor);
 IF p_runtime IS NULL OR (p_runtime AND r<>'tracker') OR (p_action='review_progress' AND (p_runtime OR r NOT IN ('owner','admin'))) THEN
  RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_operation IS NULL OR p_action IS NULL OR p_action NOT IN ('start','pause','resume','finish','record_progress','review_progress')
 OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR octet_length(p_data::text)>60000 THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('operations:'||p_org::text,0));
 iid:=(p_data->>'id')::uuid; order_id:=(p_data->>'work_order_id')::uuid;
 IF iid IS NULL OR order_id IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 SELECT * INTO w FROM public.work_orders WHERE org_id=p_org AND id=order_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 -- Authorization precedes replay, including participant/personal revocation.
 IF p_action='start' THEN
  SELECT * INTO part FROM public.work_order_participants WHERE org_id=p_org AND id=(p_data->>'participant_id')::uuid AND work_order_id=order_id AND active FOR SHARE;
 ELSE
  IF p_action='review_progress' THEN
   SELECT * INTO e FROM public.work_progress_entries WHERE org_id=p_org AND id=iid FOR UPDATE;
   SELECT * INTO s FROM public.work_execution_sessions WHERE org_id=p_org AND id=e.session_id AND work_order_id=order_id FOR UPDATE;
  ELSIF p_action='record_progress' THEN
   SELECT * INTO s FROM public.work_execution_sessions WHERE org_id=p_org AND id=(p_data->>'session_id')::uuid AND work_order_id=order_id FOR UPDATE;
  ELSE
   SELECT * INTO s FROM public.work_execution_sessions WHERE org_id=p_org AND id=iid AND work_order_id=order_id FOR UPDATE;
  END IF;
  IF s.id IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO part FROM public.work_order_participants WHERE org_id=p_org AND id=s.participant_id AND work_order_id=order_id AND active FOR SHARE;
 END IF;
 IF part.id IS NULL THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_action<>'review_progress' THEN
  PERFORM 1 FROM public.personal WHERE org_id=p_org AND id=part.personal_id AND user_id=p_actor AND vigente AND NOT is_deleted FOR SHARE;
  IF NOT FOUND OR (s.id IS NOT NULL AND s.actor_id<>p_actor) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 ELSE
  IF s.actor_id=p_actor THEN RAISE EXCEPTION 'self_review' USING ERRCODE='42501'; END IF;
 END IF;
 h:=encode(extensions.digest(jsonb_build_object('scope','execution','action',p_action,'data',p_data)::text,'sha256'),'hex');
 SELECT * INTO prior FROM public.operations_requests WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN
  IF prior.request_hash<>h THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN prior.response;
 END IF;
 IF NOT coalesce((SELECT enabled FROM public.org_operations_settings WHERE org_id=p_org),false) THEN RAISE EXCEPTION 'module_disabled' USING ERRCODE='42501'; END IF;
 IF w.status NOT IN ('ready','in_progress','paused','completed') THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
 t:=greatest(clock_timestamp(),w.updated_at,coalesce(s.updated_at,w.updated_at));
 IF p_action='start' THEN
  IF p_data-ARRAY['id','work_order_id','participant_id']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  IF w.status='completed' THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
  PERFORM public.operations_check_participant(p_org,part.personal_id,part.assignment_id,w);
  IF EXISTS(SELECT 1 FROM public.work_execution_sessions WHERE org_id=p_org AND (id=iid OR participant_id=part.id)) THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
  INSERT INTO public.work_execution_sessions(id,org_id,work_order_id,participant_id,actor_id,state,started_at,active_since,updated_at)
  VALUES(iid,p_org,order_id,part.id,p_actor,'active',t,t,t) RETURNING * INTO s;
 ELSE
  IF jsonb_typeof(p_data->'expected_version') IS DISTINCT FROM 'number' OR (p_data->>'expected_version') !~ '^[1-9][0-9]*$' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
  expected:=(p_data->>'expected_version')::bigint;
  IF p_action IN ('record_progress','review_progress') THEN
   SELECT decimal_places INTO precision_digits FROM public.operation_units WHERE org_id=p_org AND id=w.unit_id;
   IF p_action='record_progress' THEN
    IF p_data-ARRAY['id','work_order_id','session_id','expected_version','quantity','note']<>'{}'::jsonb OR jsonb_typeof(p_data->'quantity') IS DISTINCT FROM 'number' OR (p_data?'note' AND jsonb_typeof(p_data->'note') IS DISTINCT FROM 'string') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
    IF s.version<>expected THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
    IF s.state<>'active' THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
    q:=(p_data->>'quantity')::numeric;
    IF q<=0 OR q>=1e14 OR q<>round(q,precision_digits) THEN RAISE EXCEPTION 'invalid_quantity' USING ERRCODE='22023'; END IF;
    IF EXISTS(SELECT 1 FROM public.work_progress_entries WHERE id=iid) THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
    INSERT INTO public.work_progress_entries(id,org_id,session_id,declared_quantity,note,recorded_at)
    VALUES(iid,p_org,s.id,q,coalesce(p_data->>'note',''),t) RETURNING * INTO e;
    UPDATE public.work_execution_sessions SET version=version+1,updated_at=t WHERE id=s.id RETURNING * INTO s;
   ELSE
    IF p_data-ARRAY['id','work_order_id','expected_version','status','approved_quantity','review_note']<>'{}'::jsonb OR jsonb_typeof(p_data->'approved_quantity') IS DISTINCT FROM 'number' OR jsonb_typeof(p_data->'status') IS DISTINCT FROM 'string' OR (p_data?'review_note' AND jsonb_typeof(p_data->'review_note') IS DISTINCT FROM 'string') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
    IF e.version<>expected THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
    IF e.review_status<>'pending' THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
    q:=(p_data->>'approved_quantity')::numeric;
    IF q<0 OR q>e.declared_quantity OR q<>round(q,precision_digits) THEN RAISE EXCEPTION 'invalid_quantity' USING ERRCODE='22023'; END IF;
    IF p_data->>'status' NOT IN ('approved','rejected') OR ((p_data->>'status'='approved')<>(q>0)) OR (q<e.declared_quantity AND length(trim(coalesce(p_data->>'review_note','')))=0) THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
    before_doc:=to_jsonb(e);
    UPDATE public.work_progress_entries SET review_status=p_data->>'status',approved_quantity=q,reviewed_by=p_actor,reviewed_at=t,review_note=coalesce(p_data->>'review_note',''),version=version+1 WHERE id=e.id RETURNING * INTO e;
   END IF;
  ELSE
   IF p_data-ARRAY['id','work_order_id','expected_version']<>'{}'::jsonb THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
   IF s.version<>expected THEN RAISE EXCEPTION 'version_conflict' USING ERRCODE='PT409'; END IF;
   IF (p_action='pause' AND s.state<>'active') OR (p_action='resume' AND s.state<>'paused') OR (p_action='finish' AND s.state NOT IN ('active','paused')) THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
   before_doc:=to_jsonb(s);
   UPDATE public.work_execution_sessions SET
    elapsed_seconds=elapsed_seconds+CASE WHEN state='active' THEN extract(epoch FROM t-active_since) ELSE 0 END,
    active_since=CASE WHEN p_action='resume' THEN t ELSE NULL END,
    state=CASE p_action WHEN 'pause' THEN 'paused' WHEN 'resume' THEN 'active' ELSE 'completed' END,
    completed_at=CASE WHEN p_action='finish' THEN t ELSE NULL END,version=version+1,updated_at=t
   WHERE id=s.id RETURNING * INTO s;
  END IF;
 END IF;
 IF p_action<>'review_progress' THEN
  UPDATE public.work_orders SET status=CASE
   WHEN NOT EXISTS(SELECT 1 FROM public.work_order_participants p LEFT JOIN public.work_execution_sessions x ON x.org_id=p.org_id AND x.participant_id=p.id WHERE p.org_id=p_org AND p.work_order_id=order_id AND p.active AND (x.id IS NULL OR x.state<>'completed')) THEN 'completed'
   WHEN EXISTS(SELECT 1 FROM public.work_execution_sessions WHERE org_id=p_org AND work_order_id=order_id AND state='active') THEN 'in_progress'
   WHEN EXISTS(SELECT 1 FROM public.work_execution_sessions WHERE org_id=p_org AND work_order_id=order_id AND state='paused') THEN 'paused'
   ELSE 'in_progress' END,version=version+1,updated_at=t WHERE id=order_id RETURNING * INTO w;
 END IF;
 result:=jsonb_build_object('ok',true,'order',to_jsonb(w),'session',to_jsonb(s),'progress',CASE WHEN e.id IS NULL THEN NULL ELSE to_jsonb(e) END);
 INSERT INTO public.operations_requests(org_id,actor_id,operation_id,request_hash,response) VALUES(p_org,p_actor,p_operation,h,result);
 INSERT INTO public.operations_events(id,org_id,actor_id,operation_id,entity_type,entity_id,action,before_data,after_data)
 VALUES(gen_random_uuid(),p_org,p_actor,p_operation,'order',order_id,'execution:'||p_action,before_doc,result);
 RETURN result;
END $$;

CREATE FUNCTION public.read_work_execution(p_org uuid,p_actor uuid,p_runtime boolean,p_mode text,p_id uuid,p_cursor uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r text; manager boolean; w public.work_orders%rowtype; items jsonb; more boolean; next_id uuid; totals jsonb;
BEGIN
 r:=public.operations_actor_role(p_org,p_actor);
 IF p_runtime IS NULL OR (p_runtime AND r<>'tracker') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 manager:=NOT p_runtime AND r IN ('owner','admin');
 IF p_id IS NULL OR p_mode IS NULL OR p_mode NOT IN ('execution','progress') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 SELECT * INTO w FROM public.work_orders WHERE org_id=p_org AND id=p_id;
 IF NOT FOUND OR (NOT manager AND (w.status IN ('draft','archived') OR NOT EXISTS(SELECT 1 FROM public.work_order_participants p JOIN public.personal pe ON pe.org_id=p.org_id AND pe.id=p.personal_id WHERE p.org_id=p_org AND p.work_order_id=p_id AND p.active AND pe.user_id=p_actor AND pe.vigente AND NOT pe.is_deleted))) THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 IF p_mode='execution' THEN
  WITH page AS (SELECT s.*,s.elapsed_seconds+CASE WHEN s.state='active' THEN greatest(0,extract(epoch FROM clock_timestamp()-s.active_since)) ELSE 0 END AS current_elapsed_seconds FROM public.work_execution_sessions s WHERE s.org_id=p_org AND s.work_order_id=p_id AND (manager OR (s.actor_id=p_actor AND EXISTS(SELECT 1 FROM public.work_order_participants p JOIN public.personal pe ON pe.org_id=p.org_id AND pe.id=p.personal_id WHERE p.org_id=p_org AND p.id=s.participant_id AND p.active AND pe.user_id=p_actor AND pe.vigente AND NOT pe.is_deleted))) AND (p_cursor IS NULL OR s.id<p_cursor) ORDER BY s.id DESC LIMIT 101), limited AS (SELECT * FROM page ORDER BY id DESC LIMIT 100)
  SELECT coalesce(jsonb_agg(to_jsonb(limited) ORDER BY id DESC),'[]'::jsonb),(SELECT count(*)>100 FROM page),(SELECT id FROM limited ORDER BY id LIMIT 1) INTO items,more,next_id FROM limited;
 ELSE
  WITH page AS (SELECT e.* FROM public.work_progress_entries e JOIN public.work_execution_sessions s ON s.org_id=e.org_id AND s.id=e.session_id WHERE e.org_id=p_org AND s.work_order_id=p_id AND (manager OR (s.actor_id=p_actor AND EXISTS(SELECT 1 FROM public.work_order_participants p JOIN public.personal pe ON pe.org_id=p.org_id AND pe.id=p.personal_id WHERE p.org_id=p_org AND p.id=s.participant_id AND p.active AND pe.user_id=p_actor AND pe.vigente AND NOT pe.is_deleted))) AND (p_cursor IS NULL OR e.id<p_cursor) ORDER BY e.id DESC LIMIT 101), limited AS (SELECT * FROM page ORDER BY id DESC LIMIT 100)
  SELECT coalesce(jsonb_agg(to_jsonb(limited) ORDER BY id DESC),'[]'::jsonb),(SELECT count(*)>100 FROM page),(SELECT id FROM limited ORDER BY id LIMIT 1) INTO items,more,next_id FROM limited;
 END IF;
 SELECT jsonb_build_object('declared',coalesce(sum(e.declared_quantity),0),'approved',coalesce(sum(e.approved_quantity),0),'pending',coalesce(sum(e.declared_quantity) FILTER(WHERE e.review_status='pending'),0),'rejected',coalesce(sum(e.declared_quantity) FILTER(WHERE e.review_status='rejected'),0),'scope',CASE WHEN manager THEN 'order' ELSE 'own' END)
 INTO totals FROM public.work_progress_entries e JOIN public.work_execution_sessions s ON s.org_id=e.org_id AND s.id=e.session_id WHERE e.org_id=p_org AND s.work_order_id=p_id AND (manager OR (s.actor_id=p_actor AND EXISTS(SELECT 1 FROM public.work_order_participants p JOIN public.personal pe ON pe.org_id=p.org_id AND pe.id=p.personal_id WHERE p.org_id=p_org AND p.id=s.participant_id AND p.active AND pe.user_id=p_actor AND pe.vigente AND NOT pe.is_deleted)));
 RETURN jsonb_build_object('items',items,'next_cursor',CASE WHEN more THEN next_id ELSE NULL END,'totals',totals,'unit_id',w.unit_id,'target_quantity',w.target_quantity,'order_status',w.status);
END $$;
REVOKE ALL ON FUNCTION public.save_work_execution(uuid,uuid,boolean,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.read_work_execution(uuid,uuid,boolean,text,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.save_work_execution(uuid,uuid,boolean,uuid,text,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.read_work_execution(uuid,uuid,boolean,text,uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
