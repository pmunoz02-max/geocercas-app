-- PROPOSAL ONLY. Exact authorization required for Supabase Preview mujwsfhkocsuuahlrssn.
-- Closed catalog foundation. No changes to incidents, RPCs, existing rows or module settings.
BEGIN;
SET LOCAL lock_timeout='2s';
SET LOCAL statement_timeout='15s';
CREATE TABLE public.incident_categories (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 code text NOT NULL CHECK(code ~ '^[a-z][a-z0-9_]{0,63}$'),
 label_es text NOT NULL CHECK(label_es=btrim(label_es) AND length(label_es) BETWEEN 1 AND 120),
 label_en text CHECK(label_en=btrim(label_en) AND length(label_en) BETWEEN 1 AND 120),
 label_fr text CHECK(label_fr=btrim(label_fr) AND length(label_fr) BETWEEN 1 AND 120),
 active boolean NOT NULL DEFAULT true,
 version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 created_by uuid NOT NULL REFERENCES auth.users(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT pg_catalog.now() CHECK(isfinite(created_at)),
 updated_at timestamptz NOT NULL DEFAULT pg_catalog.now() CHECK(isfinite(updated_at)),
 UNIQUE(org_id,id),
 UNIQUE(org_id,code)
);
CREATE TABLE public.incident_subcategories (
 id uuid PRIMARY KEY DEFAULT pg_catalog.gen_random_uuid(),
 org_id uuid NOT NULL REFERENCES public.organizations(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 category_id uuid NOT NULL,
 code text NOT NULL CHECK(code ~ '^[a-z][a-z0-9_]{0,63}$'),
 label_es text NOT NULL CHECK(label_es=btrim(label_es) AND length(label_es) BETWEEN 1 AND 120),
 label_en text CHECK(label_en=btrim(label_en) AND length(label_en) BETWEEN 1 AND 120),
 label_fr text CHECK(label_fr=btrim(label_fr) AND length(label_fr) BETWEEN 1 AND 120),
 active boolean NOT NULL DEFAULT true,
 version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 created_by uuid NOT NULL REFERENCES auth.users(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
 created_at timestamptz NOT NULL DEFAULT pg_catalog.now() CHECK(isfinite(created_at)),
 updated_at timestamptz NOT NULL DEFAULT pg_catalog.now() CHECK(isfinite(updated_at)),
 UNIQUE(org_id,id),
 UNIQUE(org_id,category_id,code),
 FOREIGN KEY(org_id,category_id) REFERENCES public.incident_categories(org_id,id) ON UPDATE RESTRICT ON DELETE RESTRICT
);
ALTER TABLE public.incident_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_subcategories ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.incident_categories,public.incident_subcategories FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX incident_categories_creator_idx ON public.incident_categories(created_by);
CREATE INDEX incident_subcategories_creator_idx ON public.incident_subcategories(created_by);
-- Organization and category lookups are covered by the leading columns of UNIQUE indexes.
COMMENT ON TABLE public.incident_categories IS 'Stage5A closed foundation: no client access or writer. Legacy incidents remain unchanged; snapshots/audit required before integration.';
COMMENT ON TABLE public.incident_subcategories IS 'Stage5A one-level subcategories, same-organization parent enforced. No automatic seed or legacy reclassification.';
COMMIT;
