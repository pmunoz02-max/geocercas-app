import { readGeofenceBody, writeGeofenceRequest } from '../server/api-lib/geofence-write.js';
import { authorizeGeofenceRequest, filterGeofenceRows } from '../server/api-lib/geofence-authorization.js';
// Helper para detectar columnas dinÃ¡micamente
let __geofencesTenantIdExists = null;

async function geofencesHasTenantId(sbDb) {
  if (__geofencesTenantIdExists !== null) {
    return __geofencesTenantIdExists;
  }

  const { error } = await sbDb
    .from("geofences")
    .select("tenant_id")
    .limit(1);

  if (!error) {
    __geofencesTenantIdExists = true;
    return true;
  }

  __geofencesTenantIdExists = false;
  return false;
}
import { createClient } from "@supabase/supabase-js";

/**
 * api/geofences.js
 * Entorno: preview
 * Objetivo:
 * - handler Ãºnico y estable
 * - POST con readBody(req) una sola vez
 * - sin ramas duplicadas
 * - org_id controlado por backend
 * - compatibilidad legacy org_id / tenant_id
 * - delete con soft-delete si hay referencias
 * - sin .or() en Supabase
 */

const SUPABASE_URL =
  process.env.SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "";

const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";

function setHeaders(res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,HEAD,OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, x-org-id"
  );
}

function send(res, status, payload) {
  setHeaders(res);
  res.statusCode = status;
  return res.end(JSON.stringify(payload));
}

function ok(res, payload) {
  return send(res, 200, payload);
}

function getQuery(req) {
  try {
    const url = new URL(req.url, "http://localhost");
    return Object.fromEntries(url.searchParams.entries());
  } catch {
    return {};
  }
}

function ownsRow(row, orgId) {
  if (!row || !orgId) return false;

  const rowOrgId = row.org_id == null ? null : String(row.org_id);
  const rowTenantId = row.tenant_id == null ? null : String(row.tenant_id);
  const wanted = String(orgId);

  return rowOrgId === wanted || (rowOrgId == null && rowTenantId === wanted);
}

async function resolveContext(req, {payload} = {}) {
  return authorizeGeofenceRequest({req,payload,createClient,url:SUPABASE_URL,anonKey:SUPABASE_ANON_KEY});
}

async function listGeofences(sbDb, orgId, onlyActive) {
  const items = [];
  const seen = new Set();

  // Consulta canónica por org_id con área calculada en backend/PostGIS.
  const r1 = await sbDb.rpc("list_geofences_with_area_preview", {
    p_org_id: orgId,
    p_only_active: onlyActive,
  });

  if (r1.error) throw r1.error;

  for (const row of r1.data || []) {
    const id = row?.id ? String(row.id) : JSON.stringify(row);
    if (!seen.has(id)) {
      seen.add(id);
      items.push(row);
    }
  }

  // Compatibilidad legacy: solo si existe tenant_id
  const hasTenantId = await geofencesHasTenantId(sbDb);
  if (hasTenantId) {
    let q2 = sbDb
      .from("geofences")
      .select("*")
      .is("org_id", null)
      .eq("tenant_id", orgId);

    if (onlyActive) q2 = q2.eq("active", true);

    const r2 = await q2.order("name", { ascending: true });

    if (!r2.error) {
      for (const row of r2.data || []) {
        const id = row?.id ? String(row.id) : JSON.stringify(row);
        if (!seen.has(id)) {
          seen.add(id);
          items.push(row);
        }
      }
    }
  }

  items.sort((a, b) =>
    String(a?.name || "").localeCompare(String(b?.name || ""))
  );

  return items;
}
export default async function handler(req, res) {
  try {
    if (req.method === "OPTIONS") {
      setHeaders(res);
      res.statusCode = 204;
      return res.end();
    }

    if (req.method === "HEAD") {
      setHeaders(res);
      res.statusCode = 200;
      return res.end();
    }

    const q = getQuery(req);
    const rawPayload = req.method === "POST" ? await readGeofenceBody(req) : {};
    const ctxRes = await resolveContext(req, { payload: rawPayload });

    if (!ctxRes.ok) {
      return send(res, ctxRes.status, {
        ok: false,
        error: ctxRes.error,

      });
    }

    const { ctx, sbDb, user } = ctxRes;
    const org_id = String(ctx.org_id);
    const user_id = String(user.id);
    if (req.method === "POST") {
      const result=await writeGeofenceRequest({context:ctx,createClient,url:SUPABASE_URL,serviceKey:process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SERVICE_KEY,raw:rawPayload,model:'geofences'});
      return send(res,result.status,result.body);
    }

    if (req.method === "GET") {
      const action = String(q.action || "list").toLowerCase();

      if (action === "list") {
        const onlyActive = q.onlyActive === "true" || q.onlyActive === true;
        const items = await listGeofences(sbDb, org_id, onlyActive);
        const visible = await filterGeofenceRows({db:sbDb,context:ctx,rows:items});
        if(!visible.ok)return send(res,visible.status,{ok:false,error:visible.error});
        return ok(res, { ok: true, items:visible.items });
      }

      if (action === "get") {
        const id = String(q.id || "").trim();
        if (!id) {
          return send(res, 400, { ok: false, error: "missing_id" });
        }

        // Select dinÃ¡mico segÃºn schema
        const hasTenantId = await geofencesHasTenantId(sbDb);
        const selectCols = hasTenantId ? "id, org_id, tenant_id, *" : "id, org_id, *";

        const { data, error } = await sbDb
          .from("geofences")
          .select(selectCols)
          .eq("id", id)
          .maybeSingle();

        if (error) {
          return send(res, 500, {
            ok: false,
            error: "supabase_error",

          });
        }

        if (!data?.id || !ownsRow(data, org_id)) {
          return send(res, 404, { ok: false, error: "not_found" });
        }

        const visible = await filterGeofenceRows({db:sbDb,context:ctx,rows:data?[data]:[]});
        if(!visible.ok)return send(res,visible.status,{ok:false,error:visible.error});
        if(!visible.items.length)return send(res,404,{ok:false,error:'not_found'});
        return ok(res, { ok: true, item:visible.items[0] });
      }

      return send(res, 400, { ok: false, error: "invalid_action" });
    }

    return send(res, 405, {
      ok: false,
      error: "method_not_allowed",
      method: req.method,
    });
  } catch (err) {
    return send(res, err?.publicStatus || 500, {
      ok: false,
      error: err?.publicCode || "server_error",

    });
  }
}

