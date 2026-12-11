-- REVIEW ONLY. Preview mujwsfhkocsuuahlrssn. No RPC, grants, attendance or payroll.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE TABLE public.operation_shift_reviews (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
 shift_plan_id uuid NOT NULL,
 personal_id uuid NOT NULL,
 actor_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
 operation_id uuid NOT NULL,
 revision bigint NOT NULL CHECK(revision BETWEEN 1 AND 999999999999999),
 previous_review_id uuid,
 decision text NOT NULL CHECK(decision IN ('accepted_declaration','needs_clarification','not_accepted','reopened')),
 reason text NOT NULL CHECK(length(btrim(reason)) BETWEEN 1 AND 1000 AND reason=btrim(reason)),
 received_at timestamptz NOT NULL CHECK(isfinite(received_at)),
 source_snapshot jsonb NOT NULL CHECK(jsonb_typeof(source_snapshot)='object' AND octet_length(source_snapshot::text)<=32768),
 source_sha256 text NOT NULL CHECK(source_sha256 ~ '^[0-9a-f]{64}$'),
 payload_sha256 text NOT NULL CHECK(payload_sha256 ~ '^[0-9a-f]{64}$'),
 UNIQUE(org_id,id),
 UNIQUE(org_id,shift_plan_id,id),
 UNIQUE(org_id,shift_plan_id,revision),
 UNIQUE(org_id,operation_id),
 FOREIGN KEY(org_id,shift_plan_id) REFERENCES public.operation_shift_plans(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,personal_id) REFERENCES public.personal(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,shift_plan_id,previous_review_id) REFERENCES public.operation_shift_reviews(org_id,shift_plan_id,id) ON DELETE RESTRICT,
 CHECK((revision=1 AND previous_review_id IS NULL) OR (revision>1 AND previous_review_id IS NOT NULL))
);
ALTER TABLE public.operation_shift_reviews ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_shift_reviews FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX operation_shift_reviews_received_idx ON public.operation_shift_reviews(org_id,received_at,id);
CREATE FUNCTION operation_shifts_private.review_snapshot() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE p public.operation_shift_plans%ROWTYPE; prior public.operation_shift_reviews%ROWTYPE; captures jsonb; n integer;
BEGIN
 PERFORM operation_shifts_private.authorize(NEW.org_id,NEW.actor_id,true);
 -- Same plan row as capture insertion: serialize source snapshots and revision chains.
 SELECT * INTO p FROM public.operation_shift_plans WHERE org_id=NEW.org_id AND id=NEW.shift_plan_id FOR UPDATE;
 IF NOT FOUND OR p.status NOT IN ('published','cancelled') OR p.published_context IS NULL OR p.personal_id<>NEW.personal_id THEN RAISE EXCEPTION 'invalid_review_plan' USING ERRCODE='22023'; END IF;
 SELECT * INTO prior FROM public.operation_shift_reviews WHERE org_id=NEW.org_id AND shift_plan_id=NEW.shift_plan_id ORDER BY revision DESC LIMIT 1;
 NEW.revision:=coalesce(prior.revision,0)+1;NEW.previous_review_id:=prior.id;
 IF NEW.decision='reopened' AND prior.id IS NULL THEN RAISE EXCEPTION 'review_required' USING ERRCODE='22023'; END IF;
 SELECT count(*),coalesce(jsonb_agg(jsonb_build_object('id',c.id,'operation_id',c.operation_id,'personal_id',c.personal_id,'actor_id',c.actor_id,'payload_sha256',c.payload_sha256,'capture_kind',c.capture_kind,'declared_at',c.declared_at,'received_at',c.received_at,'plan_version',c.plan_version,'plan_time_zone',c.plan_time_zone,'planned_start',c.planned_start,'planned_end',c.planned_end,'location_status',c.location_status) ORDER BY c.id),'[]'::jsonb)
 INTO n,captures FROM public.operation_shift_captures c WHERE c.org_id=NEW.org_id AND c.shift_plan_id=NEW.shift_plan_id;
 IF n>2 OR EXISTS(SELECT 1 FROM public.operation_shift_captures c WHERE c.org_id=NEW.org_id AND c.shift_plan_id=NEW.shift_plan_id AND (c.personal_id<>p.personal_id OR c.actor_id::text IS DISTINCT FROM p.published_context->>'capture_user_id')) THEN RAISE EXCEPTION 'invalid_review_source' USING ERRCODE='22023'; END IF;
 IF NEW.decision='accepted_declaration' AND n=0 THEN RAISE EXCEPTION 'review_receipts_required' USING ERRCODE='22023'; END IF;
 NEW.reason:=btrim(NEW.reason);NEW.received_at:=pg_catalog.clock_timestamp();
 NEW.source_snapshot:=jsonb_build_object('schema_version',1,'kind','declaration_review_only','plan',jsonb_build_object('id',p.id,'org_id',p.org_id,'personal_id',p.personal_id,'version',p.version,'status',p.status,'title',p.title,'published_context',p.published_context),'captures',captures);
 NEW.source_sha256:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(NEW.source_snapshot::text,'UTF8')),'hex');
 NEW.payload_sha256:=pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(jsonb_build_object('actor_id',NEW.actor_id,'decision',NEW.decision,'reason',NEW.reason,'revision',NEW.revision,'previous_review_id',NEW.previous_review_id,'source_sha256',NEW.source_sha256)::text,'UTF8')),'hex');
 RETURN NEW;
END $$;
CREATE FUNCTION operation_shifts_private.review_immutable() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'shift_review_immutable' USING ERRCODE='55000'; END $$;
REVOKE ALL ON FUNCTION operation_shifts_private.review_snapshot(),operation_shifts_private.review_immutable() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER operation_shift_review_snapshot BEFORE INSERT ON public.operation_shift_reviews FOR EACH ROW EXECUTE FUNCTION operation_shifts_private.review_snapshot();
CREATE TRIGGER operation_shift_review_no_change BEFORE UPDATE OR DELETE ON public.operation_shift_reviews FOR EACH ROW EXECUTE FUNCTION operation_shifts_private.review_immutable();
CREATE TRIGGER operation_shift_review_no_truncate BEFORE TRUNCATE ON public.operation_shift_reviews FOR EACH STATEMENT EXECUTE FUNCTION operation_shifts_private.review_immutable();
COMMIT;
