-- REVIEW ONLY. Exclusively Preview mujwsfhkocsuuahlrssn. Closed foundation, no sending or execution.
BEGIN;
SET LOCAL lock_timeout='2s';SET LOCAL statement_timeout='15s';
CREATE SCHEMA operation_report_delivery_private;
REVOKE ALL ON SCHEMA operation_report_delivery_private FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public.operation_report_deliveries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL,operation_id uuid NOT NULL,
 job_id uuid NOT NULL,artifact_id uuid NOT NULL,sender_id uuid NOT NULL,recipient_id uuid NOT NULL,
 channel text NOT NULL DEFAULT 'in_app' CHECK(channel='in_app'),
 format text NOT NULL CHECK(format IN ('csv','xlsx')),byte_size integer NOT NULL CHECK(byte_size BETWEEN 1 AND 2097152),
 sha256 text NOT NULL CHECK(sha256~'^[0-9a-f]{64}$'),source_sha256 text NOT NULL CHECK(source_sha256~'^[0-9a-f]{64}$'),
 artifact_verified_at timestamptz NOT NULL CHECK(isfinite(artifact_verified_at)),assigned_at timestamptz NOT NULL CHECK(isfinite(assigned_at) AND assigned_at>=artifact_verified_at),
 UNIQUE(org_id,id),UNIQUE(org_id,operation_id),UNIQUE(org_id,job_id,recipient_id),
 FOREIGN KEY(org_id,job_id) REFERENCES public.operation_automation_artifacts(org_id,job_id) ON DELETE RESTRICT,
 FOREIGN KEY(artifact_id) REFERENCES public.operation_automation_artifacts(id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,sender_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,recipient_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX report_delivery_sender_idx ON public.operation_report_deliveries(org_id,sender_id);
CREATE INDEX report_delivery_recipient_time_idx ON public.operation_report_deliveries(org_id,recipient_id,assigned_at DESC,id DESC);
CREATE INDEX report_delivery_artifact_idx ON public.operation_report_deliveries(artifact_id);
CREATE TABLE public.operation_report_delivery_acknowledgements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),org_id uuid NOT NULL,operation_id uuid NOT NULL,
 delivery_id uuid NOT NULL,recipient_id uuid NOT NULL,acknowledged_at timestamptz NOT NULL CHECK(isfinite(acknowledged_at)),
 UNIQUE(org_id,id),UNIQUE(org_id,operation_id),UNIQUE(org_id,delivery_id),
 FOREIGN KEY(org_id,delivery_id) REFERENCES public.operation_report_deliveries(org_id,id) ON DELETE RESTRICT,
 FOREIGN KEY(org_id,recipient_id) REFERENCES public.org_members(org_id,user_id) ON DELETE RESTRICT
);
CREATE INDEX report_delivery_ack_recipient_idx ON public.operation_report_delivery_acknowledgements(org_id,recipient_id);
ALTER TABLE public.operation_report_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operation_report_delivery_acknowledgements ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.operation_report_deliveries,public.operation_report_delivery_acknowledgements FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION operation_report_delivery_private.prepare_delivery() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE a public.operation_automation_artifacts%ROWTYPE;
BEGIN
 -- Future RPC must take the same organization lock before its operation lock.
 PERFORM operation_report_templates_private.authorize(NEW.org_id,NEW.sender_id,true);
 PERFORM operation_report_templates_private.authorize(NEW.org_id,NEW.recipient_id,false);
 PERFORM 1 FROM storage.buckets WHERE id='automation-artifacts-preview' AND public IS FALSE FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'private_bucket_required' USING ERRCODE='42501';END IF;
 PERFORM 1 FROM public.operation_automation_executions WHERE org_id=NEW.org_id AND job_id=NEW.job_id AND state='succeeded' FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'verified_artifact_required' USING ERRCODE='PT409';END IF;
 SELECT * INTO a FROM public.operation_automation_artifacts WHERE org_id=NEW.org_id AND job_id=NEW.job_id;
 IF NOT FOUND OR a.id IS DISTINCT FROM NEW.artifact_id THEN RAISE EXCEPTION 'artifact_conflict' USING ERRCODE='PT409';END IF;
 IF NEW.channel IS DISTINCT FROM 'in_app' THEN RAISE EXCEPTION 'invalid_channel' USING ERRCODE='22023';END IF;
 NEW.format:=a.format;NEW.byte_size:=a.byte_size;NEW.sha256:=a.sha256;NEW.source_sha256:=a.source_sha256;
 NEW.artifact_verified_at:=a.verified_at;NEW.assigned_at:=clock_timestamp();
 IF NEW.assigned_at<a.verified_at THEN RAISE EXCEPTION 'delivery_clock_conflict' USING ERRCODE='PT409';END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_report_delivery_private.prepare_acknowledgement() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' SET timezone='UTC' AS $$
DECLARE d public.operation_report_deliveries%ROWTYPE;
BEGIN
 PERFORM operation_report_templates_private.authorize(NEW.org_id,NEW.recipient_id,true);
 SELECT * INTO d FROM public.operation_report_deliveries WHERE org_id=NEW.org_id AND id=NEW.delivery_id FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'delivery_not_found' USING ERRCODE='P0002';END IF;
 IF NEW.recipient_id IS DISTINCT FROM d.recipient_id THEN RAISE EXCEPTION 'recipient_required' USING ERRCODE='42501';END IF;
 NEW.acknowledged_at:=clock_timestamp();
 IF NEW.acknowledged_at<d.assigned_at THEN RAISE EXCEPTION 'acknowledgement_clock_conflict' USING ERRCODE='PT409';END IF;
 RETURN NEW;
END $$;
CREATE FUNCTION operation_report_delivery_private.immutable_record() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'report_delivery_immutable' USING ERRCODE='55000';END $$;
CREATE TRIGGER report_delivery_prepare BEFORE INSERT ON public.operation_report_deliveries FOR EACH ROW EXECUTE FUNCTION operation_report_delivery_private.prepare_delivery();
CREATE TRIGGER report_delivery_no_change BEFORE UPDATE OR DELETE ON public.operation_report_deliveries FOR EACH ROW EXECUTE FUNCTION operation_report_delivery_private.immutable_record();
CREATE TRIGGER report_delivery_no_truncate BEFORE TRUNCATE ON public.operation_report_deliveries FOR EACH STATEMENT EXECUTE FUNCTION operation_report_delivery_private.immutable_record();
CREATE TRIGGER report_delivery_ack_prepare BEFORE INSERT ON public.operation_report_delivery_acknowledgements FOR EACH ROW EXECUTE FUNCTION operation_report_delivery_private.prepare_acknowledgement();
CREATE TRIGGER report_delivery_ack_no_change BEFORE UPDATE OR DELETE ON public.operation_report_delivery_acknowledgements FOR EACH ROW EXECUTE FUNCTION operation_report_delivery_private.immutable_record();
CREATE TRIGGER report_delivery_ack_no_truncate BEFORE TRUNCATE ON public.operation_report_delivery_acknowledgements FOR EACH STATEMENT EXECUTE FUNCTION operation_report_delivery_private.immutable_record();
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operation_report_delivery_private FROM PUBLIC,anon,authenticated,service_role;
COMMENT ON TABLE public.operation_report_deliveries IS '7N-A immutable internal assignment metadata only, not external delivery or access grant. Closed until atomic API.';
COMMENT ON TABLE public.operation_report_delivery_acknowledgements IS '7N-A recipient-declared acknowledgement, not proof of file reading or download. Closed foundation.';
COMMIT;
