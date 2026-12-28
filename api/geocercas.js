import { readGeofenceBody, writeGeofenceRequest } from '../server/api-lib/geofence-write.js';
import { authorizeGeofenceRequest, filterGeofenceRows } from '../server/api-lib/geofence-authorization.js';
// api/geocercas.js
import { createClient } from "@supabase/supabase-js";

const VERSION = "geocercas-api-evolution-2b5a";

/* =========================
   Cookies + Headers
========================= */

function setHeaders(res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  res.setHeader("Cache-Control", "private, no-store, no-cache, max-age=0, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  res.setHeader("CDN-Cache-Control", "no-store");
  res.setHeader("Surrogate-Control", "no-store");

  res.setHeader("Vary", "Cookie");
  res.setHeader("X-Api-Version", VERSION);
}

function send(res, status, body) {
  setHeaders(res);
  res.statusCode = status;
  res.end(JSON.stringify({ ...body, version: VERSION }));
}

function ok(res, body) {
  return send(res, 200, body);
}

function getEnv(nameList) {
  for (const n of nameList) {
    const v = process.env[n];
    if (v && String(v).trim()) return String(v).trim();
  }
  return null;
}

function getQuery(req) {
  try {
    const url = new URL(req.url, "http://localhost");
    const q = {};
    url.searchParams.forEach((v, k) => (q[k] = v));
    return q;
  } catch {
    return {};
  }
}

function normalizeBoolFlag(v, defaultValue) {
  if (v === undefined || v === null || v === "") return defaultValue;
  const s = String(v).toLowerCase();
  if (["1", "true", "yes", "y", "on"].includes(s)) return true;
  if (["0", "false", "no", "n", "off"].includes(s)) return false;
  return defaultValue;
}

async function resolveContext(req, {payload} = {}) {
  return authorizeGeofenceRequest({req,payload,createClient,
    url:getEnv(['SUPABASE_URL','VITE_SUPABASE_URL','NEXT_PUBLIC_SUPABASE_URL']),
    anonKey:getEnv(['SUPABASE_ANON_KEY','VITE_SUPABASE_ANON_KEY','NEXT_PUBLIC_SUPABASE_ANON_KEY'])});
}

/* =========================
   Handler
========================= */

export default async function handler(req, res) {
  try {
    // CORS preflight / OPTIONS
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

    const payload = req.method === "POST" ? (await readGeofenceBody(req)) || {} : null;
    const ctxRes = await resolveContext(req, { payload });
    if (!ctxRes.ok) {
      return send(res, ctxRes.status, { ok: false, error: ctxRes.error });
    }

    const { ctx, sbDb, user, env } = ctxRes;
    const org_id = String(ctx.org_id);
    const tenant_id = String(ctx.tenant_id || ctx.org_id);
    const user_id = String(user.id);
    if (req.method === "POST") {
      const result=await writeGeofenceRequest({context:ctx,createClient,url:env.supabase_url,serviceKey:process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SERVICE_KEY,raw:payload,model:'geocercas'});
      return send(res,result.status,result.body);
    }

    // GET
    if (req.method === "GET") {
      const q = getQuery(req);
      const action = String(q.action || "list");

      // =========================
      // ENV CHECK (SAFE) - Preview only
      // =========================
      if (action === "env") {
        if(!ctx.manager)return send(res,403,{ok:false,error:'forbidden'});
        const token = String(req.headers["x-envcheck-token"] || "");
        const expected = getEnv(["ENVCHECK_TOKEN"]);
        if (!expected || token !== expected) {
          return send(res, 401, { ok: false, error: "Unauthorized env check" });
        }

        // Read marker from app_settings (json/jsonb)
        const { data: markerRow, error: markerErr } = await sbDb
          .from("app_settings")
          .select("key,value")
          .eq("key", "env_marker")
          .maybeSingle();

        const supabaseHost = (() => {
          try {
            return new URL(env?.supabase_url || "").host || null;
          } catch {
            return null;
          }
        })();

        const guess =
          supabaseHost && supabaseHost.includes("mujwsfhkocsuuahlrssn")
            ? "mujwsfhkocsuuahlrssn"
            : supabaseHost && supabaseHost.includes("wpaixkvokdkudymgjoua")
            ? "wpaixkvokdkudymgjoua"
            : null;

        return ok(res, {
          ok: true,
          supabase_url_host: supabaseHost,
          project_ref_guess: guess,
          has_service_role: Boolean(env?.has_service_role),
          env_marker: markerErr ? null : markerRow?.value ?? null,
          vercel_env: process.env.VERCEL_ENV || null,
          node_env: process.env.NODE_ENV || null,
        });
      }

      if (action === "list") {
        const onlyActive = normalizeBoolFlag(q.onlyActive, true);
        const limit = Math.min(Number(q.limit || 2000), 2000);

        let query = sbDb
          .from("geocercas")
          .select("id,nombre,name,nombre_ci,org_id,tenant_id,activo,updated_at,is_deleted")
          .eq("org_id", org_id)
          .order("nombre", { ascending: true })
          .limit(limit);

        if (onlyActive) query = query.eq("activo", true);

        const { data, error } = await query;
        if (error) {
          return ok(res, { ok: false, items: [], error: "Supabase error" });
        }

        const visible=await filterGeofenceRows({db:sbDb,context:ctx,rows:data||[],legacy:true});
        if(!visible.ok)return send(res,visible.status,{ok:false,error:visible.error});
        return ok(res,{ok:true,items:visible.items});
      }

      if (action === "get") {
        const id = q.id ? String(q.id) : null;
        if (!id) return send(res, 400, { ok: false, error: "id is required" });

        const { data, error } = await sbDb
          .from("geocercas")
          .select("*")
          .eq("org_id", org_id)
          .eq("id", id)
          .maybeSingle();

        if (error) return send(res, 500, { ok: false, error: "Supabase error" });

        const visible=await filterGeofenceRows({db:sbDb,context:ctx,rows:data?[data]:[],legacy:true});
        if(!visible.ok)return send(res,visible.status,{ok:false,error:visible.error});
        return ok(res,{ok:true,item:visible.items[0]||null});
      }

      return send(res, 400, { ok: false, error: "Unsupported action", action });
    }

    res.setHeader("Allow", "GET,POST,OPTIONS,HEAD");
    return send(res, 405, { ok: false, error: "Method not allowed" });
  } catch (e) {
    return send(res, e?.publicStatus || 500, { ok: false, error: e?.publicCode || "Server error" });
  }
}
