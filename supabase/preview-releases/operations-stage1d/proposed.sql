-- REVIEW ONLY. Target exclusively Supabase Preview mujwsfhkocsuuahlrssn.
-- No hosted execution until this exact file is authorized.
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
CREATE TABLE public.work_progress_photos(
 id uuid PRIMARY KEY,org_id uuid NOT NULL,progress_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 sha256 text NOT NULL CHECK(sha256~'^[a-f0-9]{64}$'),
 mime_type text NOT NULL CHECK(mime_type IN ('image/jpeg','image/png')),
 byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 2097152),
 attached_at timestamptz NOT NULL, received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 location jsonb, storage_path text NOT NULL UNIQUE,
 UNIQUE(org_id,id),UNIQUE(org_id,progress_id,sha256),
 FOREIGN KEY(org_id,progress_id) REFERENCES public.work_progress_entries(org_id,id) ON DELETE RESTRICT ON UPDATE RESTRICT,
 CHECK(location IS NULL OR jsonb_typeof(location)='object')
);
CREATE INDEX work_progress_photos_entry ON public.work_progress_photos(org_id,progress_id,id);
ALTER TABLE public.work_progress_photos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.work_progress_photos FROM PUBLIC,anon,authenticated,service_role;
-- Fail rather than silently modify any pre-existing bucket or its configuration.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('operations-evidence','operations-evidence',false,2097152,ARRAY['image/jpeg','image/png']);
-- No Storage policies: only the trusted backend accesses this private bucket.
CREATE FUNCTION public.operations_photo_entry(p_org uuid,p_actor uuid,p_runtime boolean,p_entry uuid,p_write boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r text; e public.work_progress_entries%rowtype; s public.work_execution_sessions%rowtype;
BEGIN
 r:=public.operations_actor_role(p_org,p_actor);
 IF p_runtime IS NULL OR p_write IS NULL OR (p_runtime AND r<>'tracker') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 SELECT * INTO e FROM public.work_progress_entries WHERE org_id=p_org AND id=p_entry;
 SELECT * INTO s FROM public.work_execution_sessions WHERE org_id=p_org AND id=e.session_id;
 IF s.id IS NULL THEN RAISE EXCEPTION 'not_found' USING ERRCODE='P0002'; END IF;
 IF p_write OR r='tracker' OR p_runtime THEN
  IF s.actor_id<>p_actor THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM public.work_order_participants p JOIN public.personal pe ON pe.org_id=p.org_id AND pe.id=p.personal_id WHERE p.org_id=p_org AND p.id=s.participant_id AND p.active AND pe.user_id=p_actor AND pe.vigente AND NOT pe.is_deleted FOR SHARE OF p,pe;
  IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 END IF;
 IF p_write AND (NOT coalesce((SELECT enabled FROM public.org_operations_settings WHERE org_id=p_org),false) OR e.review_status<>'pending') THEN RAISE EXCEPTION 'invalid_state' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('order_id',s.work_order_id,'entry',to_jsonb(e));
END $$;
CREATE FUNCTION public.read_work_photos(p_org uuid,p_actor uuid,p_runtime boolean,p_entry uuid,p_write boolean DEFAULT false)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE context jsonb;items jsonb;
BEGIN
 context:=public.operations_photo_entry(p_org,p_actor,p_runtime,p_entry,p_write);
 SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY id),'[]'::jsonb) INTO items FROM public.work_progress_photos p WHERE org_id=p_org AND progress_id=p_entry;
 RETURN context||jsonb_build_object('items',items);
END $$;
CREATE FUNCTION public.attach_work_photo(p_org uuid,p_actor uuid,p_runtime boolean,p_operation uuid,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE context jsonb;h text;prior public.operations_requests%rowtype;photo public.work_progress_photos%rowtype;result jsonb;path text;pid uuid;entry uuid;
BEGIN
 PERFORM public.operations_actor_role(p_org,p_actor);
 IF p_operation IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR p_data-ARRAY['id','progress_id','sha256','mime_type','byte_size','attached_at','location']<>'{}'::jsonb OR jsonb_typeof(p_data->'sha256') IS DISTINCT FROM 'string' OR jsonb_typeof(p_data->'mime_type') IS DISTINCT FROM 'string' OR jsonb_typeof(p_data->'byte_size') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 pid:=(p_data->>'id')::uuid;entry:=(p_data->>'progress_id')::uuid;
 IF pid IS NULL OR entry IS NULL THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('operations:'||p_org::text,0));
 -- Identity checked before replay. Existing confirmations remain replayable after review.
 context:=public.operations_photo_entry(p_org,p_actor,p_runtime,entry,false);
 IF (context->'entry'->>'session_id') IS NULL OR NOT EXISTS(SELECT 1 FROM public.work_execution_sessions WHERE org_id=p_org AND id=(context->'entry'->>'session_id')::uuid AND actor_id=p_actor) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.work_execution_sessions x JOIN public.work_order_participants p ON p.org_id=x.org_id AND p.id=x.participant_id JOIN public.personal pe ON pe.org_id=p.org_id AND pe.id=p.personal_id WHERE x.org_id=p_org AND x.id=(context->'entry'->>'session_id')::uuid AND x.actor_id=p_actor AND p.active AND pe.user_id=p_actor AND pe.vigente AND NOT pe.is_deleted FOR SHARE OF p,pe;
 IF NOT FOUND THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 h:=encode(extensions.digest(jsonb_build_object('scope','photo','data',p_data)::text,'sha256'),'hex');
 SELECT * INTO prior FROM public.operations_requests WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF FOUND THEN IF prior.request_hash<>h THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;RETURN prior.response; END IF;
 context:=public.operations_photo_entry(p_org,p_actor,p_runtime,entry,true);
 IF (SELECT count(*) FROM public.work_progress_photos WHERE org_id=p_org AND progress_id=entry)>=3 THEN RAISE EXCEPTION 'photo_limit' USING ERRCODE='22023'; END IF;
 IF (p_data->>'attached_at')::timestamptz>clock_timestamp()+interval '5 minutes' THEN RAISE EXCEPTION 'invalid_photo' USING ERRCODE='22023'; END IF;
 path:=p_org::text||'/'||entry::text||'/'||pid::text||'/'||(p_data->>'sha256')||CASE WHEN p_data->>'mime_type'='image/png' THEN '.png' ELSE '.jpg' END;
 IF NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='operations-evidence' AND name=path) THEN RAISE EXCEPTION 'photo_not_uploaded' USING ERRCODE='22023'; END IF;
 INSERT INTO public.work_progress_photos(id,org_id,progress_id,actor_id,sha256,mime_type,byte_size,attached_at,location,storage_path)
 VALUES(pid,p_org,entry,p_actor,p_data->>'sha256',p_data->>'mime_type',(p_data->>'byte_size')::integer,(p_data->>'attached_at')::timestamptz,nullif(p_data->'location','null'::jsonb),path) RETURNING * INTO photo;
 result:=jsonb_build_object('ok',true,'photo',to_jsonb(photo));
 INSERT INTO public.operations_requests(org_id,actor_id,operation_id,request_hash,response) VALUES(p_org,p_actor,p_operation,h,result);
 INSERT INTO public.operations_events(id,org_id,actor_id,operation_id,entity_type,entity_id,action,after_data) VALUES(gen_random_uuid(),p_org,p_actor,p_operation,'order',(context->>'order_id')::uuid,'execution:attach_photo',result);
 RETURN result;
END $$;
CREATE FUNCTION public.read_operations_setup(p_org uuid,p_actor uuid,p_kind text,p_cursor uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE items jsonb;next_id uuid;more boolean;
BEGIN
 IF public.operations_actor_role(p_org,p_actor) NOT IN ('owner','admin') THEN RAISE EXCEPTION 'forbidden' USING ERRCODE='42501'; END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('activities','people','units') THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 WITH candidates AS (
 SELECT id,jsonb_build_object('id',id,'name',name) AS doc FROM public.activities WHERE p_kind='activities' AND org_id=p_org AND active
 UNION ALL SELECT id,jsonb_build_object('id',id,'nombre',nombre,'apellido',apellido,'user_id',user_id) FROM public.personal WHERE p_kind='people' AND org_id=p_org AND vigente AND NOT is_deleted
 UNION ALL SELECT id,jsonb_build_object('id',id,'label',label,'symbol',symbol,'decimal_places',decimal_places) FROM public.operation_units WHERE p_kind='units' AND org_id=p_org AND active
 ),page AS(SELECT * FROM candidates WHERE p_cursor IS NULL OR id<p_cursor ORDER BY id DESC LIMIT 101),limited AS(SELECT * FROM page ORDER BY id DESC LIMIT 100)
 SELECT coalesce(jsonb_agg(doc ORDER BY id DESC),'[]'::jsonb),(SELECT count(*)>100 FROM page),(SELECT id FROM limited ORDER BY id LIMIT 1) INTO items,more,next_id FROM limited;
 RETURN jsonb_build_object('items',items,'next_cursor',CASE WHEN more THEN next_id ELSE NULL END);
END $$;
REVOKE ALL ON FUNCTION public.operations_photo_entry(uuid,uuid,boolean,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.read_work_photos(uuid,uuid,boolean,uuid,boolean) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.attach_work_photo(uuid,uuid,boolean,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.read_operations_setup(uuid,uuid,text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.read_work_photos(uuid,uuid,boolean,uuid,boolean),public.attach_work_photo(uuid,uuid,boolean,uuid,jsonb),public.read_operations_setup(uuid,uuid,text,uuid) TO service_role;

-- Device-declared chronology is evidence, separate from authoritative server timestamps.
CREATE TABLE public.work_device_events(
 org_id uuid NOT NULL,actor_id uuid NOT NULL,operation_id uuid NOT NULL,
 session_id uuid NOT NULL,session_version bigint NOT NULL CHECK(session_version>0),progress_id uuid,action text NOT NULL CHECK(action IN ('start','pause','resume','finish','record_progress')),
 captured_at timestamptz NOT NULL,received_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 request_hash text NOT NULL CHECK(request_hash~'^[a-f0-9]{64}$'),
 PRIMARY KEY(org_id,actor_id,operation_id),UNIQUE(org_id,session_id,session_version),UNIQUE(org_id,progress_id),
 CHECK((action='record_progress')=(progress_id IS NOT NULL)),
 FOREIGN KEY(org_id,actor_id,operation_id) REFERENCES public.operations_requests(org_id,actor_id,operation_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,session_id) REFERENCES public.work_execution_sessions(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,progress_id) REFERENCES public.work_progress_entries(org_id,id) ON DELETE RESTRICT
);
CREATE INDEX work_device_events_session ON public.work_device_events(org_id,session_id,captured_at,operation_id);
ALTER TABLE public.work_device_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.work_device_events FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.save_work_execution_device(p_org uuid,p_actor uuid,p_runtime boolean,p_operation uuid,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE captured timestamptz;prior public.work_device_events%rowtype;result jsonb;h text;sid uuid;last_capture timestamptz;
BEGIN
 PERFORM public.operations_actor_role(p_org,p_actor);
 IF p_action IS NULL OR p_action NOT IN ('start','pause','resume','finish','record_progress') OR jsonb_typeof(p_data->'captured_at') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'invalid_request' USING ERRCODE='22023'; END IF;
 captured:=(p_data->>'captured_at')::timestamptz;
 PERFORM pg_advisory_xact_lock(hashtextextended('operations:'||p_org::text,0));
 h:=encode(extensions.digest(jsonb_build_object('action',p_action,'data',p_data)::text,'sha256'),'hex');
 SELECT * INTO prior FROM public.work_device_events WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation;
 IF NOT FOUND AND EXISTS(SELECT 1 FROM public.operations_requests WHERE org_id=p_org AND actor_id=p_actor AND operation_id=p_operation) THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
 -- Core checks canonical membership, active personal/participant and ownership before replay.
 result:=public.save_work_execution(p_org,p_actor,p_runtime,p_operation,p_action,p_data-'captured_at');
 IF prior.operation_id IS NOT NULL THEN
  IF prior.request_hash<>h THEN RAISE EXCEPTION 'operation_conflict' USING ERRCODE='PT409'; END IF;
  RETURN result||jsonb_build_object('device_capture',jsonb_build_object('captured_at',prior.captured_at,'received_at',prior.received_at,'verified',false));
 END IF;
 IF NOT isfinite(captured) OR captured>clock_timestamp()+interval '5 minutes' OR captured<clock_timestamp()-interval '30 days' THEN RAISE EXCEPTION 'invalid_capture_time' USING ERRCODE='22023'; END IF;
 sid:=(result->'session'->>'id')::uuid;
 SELECT max(captured_at) INTO last_capture FROM public.work_device_events WHERE org_id=p_org AND session_id=sid;
 IF captured<coalesce(last_capture,captured) OR captured<(SELECT created_at-interval '5 minutes' FROM public.work_orders WHERE org_id=p_org AND id=(result->'order'->>'id')::uuid) THEN RAISE EXCEPTION 'invalid_capture_time' USING ERRCODE='22023'; END IF;
 INSERT INTO public.work_device_events(org_id,actor_id,operation_id,session_id,session_version,progress_id,action,captured_at,request_hash)
 VALUES(p_org,p_actor,p_operation,sid,(result->'session'->>'version')::bigint,CASE WHEN p_action='record_progress' THEN (result->'progress'->>'id')::uuid ELSE NULL END,p_action,captured,h) RETURNING * INTO prior;
 RETURN result||jsonb_build_object('device_capture',jsonb_build_object('captured_at',prior.captured_at,'received_at',prior.received_at,'verified',false));
END $$;
CREATE FUNCTION public.read_work_execution_device(p_org uuid,p_actor uuid,p_runtime boolean,p_mode text,p_id uuid,p_cursor uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;items jsonb;
BEGIN
 result:=public.read_work_execution(p_org,p_actor,p_runtime,p_mode,p_id,p_cursor);
 IF p_mode='execution' THEN
  SELECT coalesce(jsonb_agg(j.doc||jsonb_build_object('device_declared_seconds',t.seconds,'device_clock_verified',false) ORDER BY j.ordinal),'[]'::jsonb) INTO items
  FROM jsonb_array_elements(result->'items') WITH ORDINALITY AS j(doc,ordinal)
  LEFT JOIN LATERAL (
   SELECT coalesce(sum(greatest(0,extract(epoch FROM until_at-captured_at))) FILTER(WHERE action IN ('start','resume') AND until_at IS NOT NULL),0) AS seconds
   FROM (SELECT action,captured_at,lead(captured_at) OVER(ORDER BY session_version) AS until_at FROM public.work_device_events WHERE org_id=p_org AND session_id=(j.doc->>'id')::uuid AND action IN ('start','pause','resume','finish')) transitions
  ) t ON true;
 ELSE
  SELECT coalesce(jsonb_agg(j.doc||jsonb_build_object('device_captured_at',e.captured_at,'device_clock_verified',false) ORDER BY j.ordinal),'[]'::jsonb) INTO items
  FROM jsonb_array_elements(result->'items') WITH ORDINALITY j(doc,ordinal)
  LEFT JOIN public.work_device_events e ON e.org_id=p_org AND e.progress_id=(j.doc->>'id')::uuid;
 END IF;
 RETURN result||jsonb_build_object('items',items,'device_clock_verified',false);
END $$;
REVOKE ALL ON FUNCTION public.save_work_execution_device(uuid,uuid,boolean,uuid,text,jsonb),public.read_work_execution_device(uuid,uuid,boolean,text,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.save_work_execution_device(uuid,uuid,boolean,uuid,text,jsonb),public.read_work_execution_device(uuid,uuid,boolean,text,uuid,uuid) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
