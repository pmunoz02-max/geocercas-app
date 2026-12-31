export const config = { runtime: "nodejs" };

import crypto from "node:crypto";
import { checkGpsWithdrawal } from "../server/api-lib/gps-retirement.js";
import { ingestGps3B } from "../server/api-lib/gps-ingestion.js";
import { gpsNumber, readGpsSample } from "../lib/gps-sample.js";
import { isActiveAssignment } from "../server/api-lib/assignment-eligibility.js";

const SUPABASE_URL =
  process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;

const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

function isFiniteNumber(value) {
  return gpsNumber(value);
}

function getHeader(req, name) {
  const value = req.headers?.[name.toLowerCase()] || req.headers?.[name];
  return Array.isArray(value) ? value[0] : value;
}

async function readBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}

function sha256Hex(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export async function resolveRuntimeSession(token, {touch = true} = {}) {
  if (!token || !SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return null;

  const baseUrl = SUPABASE_URL.replace(/\/$/, "");
  const accessTokenHash = sha256Hex(token);
  const url = `${baseUrl}/rest/v1/tracker_runtime_sessions?select=*&access_token_hash=eq.${accessTokenHash}&active=eq.true&limit=1`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        Accept: "application/json",
      },
    });

    if (!response.ok) {
      if (!touch) throw new Error("runtime_authorization_unavailable");
      const text = await response.text().catch(() => "");
      console.warn("[api/send-position] runtime_session_lookup_not_ok", {
        status: response.status,

      });
      return null;
    }

    const rows = await response.json();

    if (Array.isArray(rows) && rows.length > 0) {
      const session = rows[0];
      if (session.revoked_at || !Number.isFinite(Date.parse(session.expires_at)) || Date.parse(session.expires_at) <= Date.now()) return null;
      const membership = await fetchSupabaseRows(`memberships?select=user_id&org_id=eq.${session.org_id}&user_id=eq.${session.tracker_user_id}&role=eq.tracker&revoked_at=is.null&limit=1`, "runtime_membership");
      if (!membership.length) return null;

      const patchUrl = `${baseUrl}/rest/v1/tracker_runtime_sessions?id=eq.${session.id}`;
      if (touch) await fetch(patchUrl, {
        method: "PATCH",
        headers: {
          apikey: SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify({
          last_seen_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }),
      });

      return session;
    }
  } catch (error) {
    if (!touch) throw new Error("runtime_authorization_unavailable");
    console.warn("[api/send-position] runtime_session_lookup_error", {
      error: "lookup_unavailable",
    });
  }

  return null;
}

function supabaseRestHeaders() {
  return {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    Accept: "application/json",
  };
}

async function fetchSupabaseRows(queryPath, logLabel) {
  const baseUrl = SUPABASE_URL.replace(/\/$/, "");
  const response = await fetch(`${baseUrl}/rest/v1/${queryPath}`, {
    method: "GET",
    headers: supabaseRestHeaders(),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error("[api/send-position] supabase_lookup_failed", {
      lookup: logLabel,
      status: response.status,

    });
    throw new Error(`${logLabel}_lookup_failed`);
  }

  const rows = await response.json();
  return Array.isArray(rows) ? rows : [];
}

function uniq(values = []) {
  return Array.from(
    new Set(
      values
        .filter(Boolean)
        .map((value) => String(value).trim())
        .filter(Boolean)
    )
  );
}

async function resolvePersonalIdForTracker({ orgId, userId }) {
  const params = new URLSearchParams({
    select: "id",
    org_id: `eq.${orgId}`,
    user_id: `eq.${userId}`,
    limit: "1",
  });

  const rows = await fetchSupabaseRows(`personal?${params.toString()}`, "personal");
  return rows?.[0]?.id ? String(rows[0].id) : null;
}

async function loadActiveAssignments({ orgId, userId, capturedAt = null }) {
  const personalId = await resolvePersonalIdForTracker({ orgId, userId });

  const params = new URLSearchParams({
    select:
      "id,org_id,user_id,personal_id,geofence_id,geocerca_id,status,estado,is_deleted,start_time,end_time,start_date,end_date",
    org_id: `eq.${orgId}`,
  });

  if (personalId) {
    params.set("or", `(user_id.eq.${userId},personal_id.eq.${personalId})`);
  } else {
    params.set("user_id", `eq.${userId}`);
  }

  const rows = await fetchSupabaseRows(`asignaciones?${params.toString()}`, "assignments");
  return rows.filter((row) => {
    if (!isActiveAssignment(row)) return false;
    if (capturedAt == null) return true;
    // Preauthorization must be valid NOW and for the original acquisition instant.
    for (const key of ['start_time','end_time']) if (row[key] && !Number.isFinite(Date.parse(row[key]))) return false;
    for (const key of ['start_date','end_date']) if (row[key]) {
      const day=String(row[key]).slice(0,10),date=new Date(day+'T00:00:00Z');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==day)return false;
    }
    return isActiveAssignment(row,new Date(capturedAt));
  });
}

async function loadAssignedActiveGeofences({ orgId, assignments }) {
  const geofenceIds = uniq(assignments.map((row) => row.geofence_id));
  const sourceGeocercaIds = uniq(assignments.map((row) => row.geocerca_id));
  const rows = [];

  if (geofenceIds.length > 0) {
    const params = new URLSearchParams({
      select:
        "id,org_id,name,geojson,polygon_geojson,lat,lng,radius_m,active,source_geocerca_id",
      org_id: `eq.${orgId}`,
      active: "eq.true",
      id: `in.(${geofenceIds.join(",")})`,
    });

    rows.push(...(await fetchSupabaseRows(`geofences?${params.toString()}`, "geofences_by_id")));
  }

  if (sourceGeocercaIds.length > 0) {
    const params = new URLSearchParams({
      select:
        "id,org_id,name,geojson,polygon_geojson,lat,lng,radius_m,active,source_geocerca_id",
      org_id: `eq.${orgId}`,
      active: "eq.true",
      source_geocerca_id: `in.(${sourceGeocercaIds.join(",")})`,
    });

    rows.push(...(await fetchSupabaseRows(`geofences?${params.toString()}`, "geofences_by_source")));
  }

  const seen = new Set();
  return rows.filter((row) => {
    const id = row?.id ? String(row.id) : null;
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (Number(value) * Math.PI) / 180;
  const earthRadiusM = 6371000;
  const dLat = toRad(lat2) - toRad(lat1);
  const dLng = toRad(lng2) - toRad(lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusM * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
}

function isPointInsideCircle({ lat, lng, geofence }) {
  if (
    !isFiniteNumber(lat) ||
    !isFiniteNumber(lng) ||
    !isFiniteNumber(geofence?.lat) ||
    !isFiniteNumber(geofence?.lng) ||
    !isFiniteNumber(geofence?.radius_m)
  ) {
    return false;
  }

  const radiusM = Number(geofence.radius_m);
  if (radiusM <= 0) return false;

  const distanceM = haversineDistanceMeters(
    Number(lat),
    Number(lng),
    Number(geofence.lat),
    Number(geofence.lng)
  );

  return distanceM <= radiusM;
}

function parseGeoJsonMaybe(value) {
  if (!value) return null;
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return value;
}

function pointInRing({ lng, lat, ring }) {
  if (!Array.isArray(ring) || ring.length < 3) return false;

  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const current = ring[i];
    const previous = ring[j];
    if (!Array.isArray(current) || !Array.isArray(previous)) continue;

    const xi = Number(current[0]);
    const yi = Number(current[1]);
    const xj = Number(previous[0]);
    const yj = Number(previous[1]);

    if (![xi, yi, xj, yj].every(Number.isFinite)) continue;

    const intersects =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / ((yj - yi) || Number.EPSILON) + xi;

    if (intersects) inside = !inside;
  }

  return inside;
}

function pointInPolygonCoordinates({ lng, lat, rings }) {
  if (!Array.isArray(rings) || rings.length === 0) return false;
  if (!pointInRing({ lng, lat, ring: rings[0] })) return false;

  for (let i = 1; i < rings.length; i += 1) {
    if (pointInRing({ lng, lat, ring: rings[i] })) return false;
  }

  return true;
}

function collectGeoJsonGeometries(value, geometries = []) {
  const parsed = parseGeoJsonMaybe(value);
  if (!parsed || typeof parsed !== "object") return geometries;

  if (parsed.type === "FeatureCollection" && Array.isArray(parsed.features)) {
    for (const feature of parsed.features) {
      collectGeoJsonGeometries(feature, geometries);
    }
    return geometries;
  }

  if (parsed.type === "Feature" && parsed.properties?.shape === "circle") {
    const props = parsed.properties;
    // Same explicit historical circle metadata used by the certified catalog.
    geometries.push({type:"Circle",lat:props.center?.lat,lng:props.center?.lng,radius_m:props.radius_m});
    return geometries;
  }
  if (parsed.type === "Feature" && parsed.geometry) {
    collectGeoJsonGeometries(parsed.geometry, geometries);
    return geometries;
  }

  if (parsed.type === "GeometryCollection" && Array.isArray(parsed.geometries)) {
    for (const geometry of parsed.geometries) {
      collectGeoJsonGeometries(geometry, geometries);
    }
    return geometries;
  }

  if (parsed.type === "Polygon" || parsed.type === "MultiPolygon") {
    geometries.push(parsed);
  }

  return geometries;
}

function isPointInsideGeoJson({ lat, lng, geojson }) {
  if (!isFiniteNumber(lat) || !isFiniteNumber(lng)) return false;

  const geometries = collectGeoJsonGeometries(geojson);
  for (const geometry of geometries) {
    if (geometry.type === "Circle" && isPointInsideCircle({lat,lng,geofence:geometry})) return true;
    if (geometry.type === "Polygon") {
      if (
        pointInPolygonCoordinates({
          lng: Number(lng),
          lat: Number(lat),
          rings: geometry.coordinates,
        })
      ) {
        return true;
      }
    }

    if (geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)) {
      for (const rings of geometry.coordinates) {
        if (
          pointInPolygonCoordinates({
            lng: Number(lng),
            lat: Number(lat),
            rings,
          })
        ) {
          return true;
        }
      }
    }
  }

  return false;
}

function isPointInsideGeofence({ lat, lng, geofence }) {
  if (isPointInsideCircle({ lat, lng, geofence })) return true;

  return (
    isPointInsideGeoJson({ lat, lng, geojson: geofence?.geojson }) ||
    isPointInsideGeoJson({ lat, lng, geojson: geofence?.polygon_geojson })
  );
}

export async function assertPositionInsideAssignedGeofence({ orgId, userId, lat, lng, capturedAt = null }) {
  const assignments = await loadActiveAssignments({ orgId, userId, capturedAt });

  if (!assignments.length) {
    return {
      allowed: false,
      reason: "no_active_geofence_assignment",
      assignmentsChecked: 0,
      geofencesChecked: 0,
    };
  }

  const geofences = await loadAssignedActiveGeofences({ orgId, assignments });

  if (!geofences.length) {
    return {
      allowed: false,
      reason: "no_active_assigned_geofence",
      assignmentsChecked: assignments.length,
      geofencesChecked: 0,
    };
  }

  const insideAnyAssignedGeofence = geofences.some((geofence) =>
    isPointInsideGeofence({ lat, lng, geofence })
  );

  return {
    allowed: insideAnyAssignedGeofence,
    reason: insideAnyAssignedGeofence ? null : "outside_assigned_geofence",
    assignmentsChecked: assignments.length,
    geofencesChecked: geofences.length,
  };
}
export default async function handler(req, res) {
  console.log("[api/send-position] proxy_start", {
    method: req.method,
    hasAuth: !!getHeader(req, "authorization"),
  });

  try {
    if (req.method !== "POST") {
      return res.status(405).json({ ok: false, error: "method_not_allowed" });
    }

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return res.status(500).json({ ok: false, error: "missing_supabase_env" });
    }

    const authHeader = getHeader(req, "authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ ok: false, error: "missing_bearer_token" });
    }


    const runtimeToken = authHeader.replace("Bearer ", "").trim();
    const body = await readBody(req);

    const session = await resolveRuntimeSession(runtimeToken);

    // Exigir sesión runtime válida y usar solo session.tracker_user_id y session.org_id
    if (!session?.tracker_user_id || !session?.org_id) {
      return res.status(401).json({
        ok: false,
        error: "invalid_runtime_session",
      });
    }

    const userId = session.tracker_user_id;
    const orgId = session.org_id;
    if ((body.org_id != null && body.org_id !== orgId) ||
        (body.user_id != null && body.user_id !== userId)) {
      return res.status(409).json({ ok: false, error: "session_identity_mismatch" });
    }

    // An old client must not turn an unidentified replay into a new capture
    // by relying on the server's clock, even while HTTP rollout is disabled.
    const stableAt = body.recorded_at ?? body.recordedAt ?? body.timestamp ?? body.at;
    if (SUPABASE_URL?.replace(/\/$/, "") === "https://mujwsfhkocsuuahlrssn.supabase.co" &&
        stableAt == null && body.client_position_id == null) {
      return res.status(400).json({ok:false,stored:false,error:"stable_capture_time_required"});
    }

    const sample = readGpsSample(body);
    if (sample.error) return res.status(400).json({ ok: false, error: sample.error });
    const { lat, lng } = sample;

    // Optional telemetry: preserve absence, including explicit null, as SQL NULL.
    const speed = body.speed ?? null;
    const heading = body.heading ?? null;
    if (speed !== null && (typeof speed !== "number" || !Number.isFinite(speed) || speed < 0)) {
      return res.status(400).json({ ok: false, error: "invalid_speed" });
    }
    if (heading !== null && (typeof heading !== "number" || !Number.isFinite(heading) || heading < 0 || heading >= 360)) {
      return res.status(400).json({ ok: false, error: "invalid_heading" });
    }

    // v21: stable per-sample UUID; optional for Android v20 and older clients.
    const clientPositionId = body.client_position_id ?? null;
    if (clientPositionId !== null &&
        (typeof clientPositionId !== "string" ||
         !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(clientPositionId))) {
      return res.status(400).json({ ok: false, error: "invalid_client_position_id" });
    }

    // Read-only authenticated withdrawal check precedes all historical replay.
    const withdrawal = await checkGpsWithdrawal({body,orgId,userId,runtimeToken});
    if (withdrawal) return res.status(withdrawal.status).json(withdrawal.body);

    // Additive, disabled-by-default local 3B integration. No fallback after activation.
    const transactional = await ingestGps3B({body,orgId,userId,runtimeToken});
    if (transactional) return res.status(transactional.status).json(transactional.body);

    // Lookup is identity-scoped and occurs before the geofence gate so an
    // already committed sample is acknowledged even if assignments changed.
    // The database unique index (not this lookup) handles concurrent writes.
    const findStoredPosition = async () => {
      const params = new URLSearchParams({
        select: "id",
        org_id: `eq.${orgId}`,
        user_id: `eq.${userId}`,
        client_position_id: `eq.${clientPositionId}`,
        limit: "1",
      });
      const rows = await fetchSupabaseRows(`tracker_positions?${params.toString()}`, "position_replay");
      return rows[0]?.id || null;
    };

    if (clientPositionId && await findStoredPosition()) {
      return res.status(200).json({ ok: true, stored: true, duplicate: true });
    }

    const geofenceGate = await assertPositionInsideAssignedGeofence({
      orgId,
      userId,
      lat: Number(lat),
      lng: Number(lng),
    });

    if (!geofenceGate.allowed) {
      console.log("[api/send-position] position_not_stored", {
        reason: geofenceGate.reason,
        assignments_checked: geofenceGate.assignmentsChecked,
        geofences_checked: geofenceGate.geofencesChecked,
      });

      return res.status(200).json({
        ok: true,
        stored: false,
        reason: geofenceGate.reason,
      });
    }

    // Insert directo a tracker_positions solo cuando el punto está dentro de una geocerca asignada activa
    const insertPayload = {
      org_id: orgId,
      user_id: userId,
      lat: Number(lat),
      lng: Number(lng),
      accuracy: sample.accuracy,
      speed,
      heading,
      recorded_at: sample.recorded_at,
      source: body.source || "tracker-native-android",
      created_at: new Date().toISOString(),
      ...(clientPositionId ? { client_position_id: clientPositionId } : {}),
    };

    const supabaseUrl = SUPABASE_URL.replace(/\/$/, "");
    const insertUrl = `${supabaseUrl}/rest/v1/tracker_positions`;

    const insertResponse = await fetch(insertUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
        Prefer: "return=representation",
      },
      body: JSON.stringify([insertPayload]),
    });

    const responseText = await insertResponse.text();
    let responseJson;
    try {
      responseJson = JSON.parse(responseText);
    } catch {
      responseJson = { raw: responseText };
    }

    let positionId = null;
    if (Array.isArray(responseJson) && responseJson.length > 0 && responseJson[0].id) {
      positionId = responseJson[0].id;
    }

    console.log("[api/send-position] insert_end", {
      insert_table: "tracker_positions",
      position_id: positionId,
      status: insertResponse.status,
      ok: insertResponse.ok,
    });

    if (insertResponse.ok && positionId) {
      // Preserve the exact legacy response for clients without the new ID.
      return res.status(200).json(clientPositionId
        ? { ok: true, stored: true, duplicate: false }
        : { ok: true });
    }

    // The partial unique index may return 23505 under parallel requests.
    // A confirmed matching row is required; never acknowledge an unrelated
    // constraint error or an unverified failed write.
    if (clientPositionId && !insertResponse.ok &&
        insertResponse.status === 409 && responseJson?.code === "23505") {
      const existingId = await findStoredPosition();
      if (existingId) {
        return res.status(200).json({ ok: true, stored: true, duplicate: true });
      }
    }

    if (responseJson?.code === "PT410" && responseJson.message === "gps_position_withdrawn") {
      return res.status(410).json({ok:false,stored:false,error:"gps_position_withdrawn",retryable:false});
    }

    // Privacy rejection is not an authentication failure; preserve the pending sample/session.
    if (responseJson?.code === "PT422") {
      return res.status(422).json({ok: false, stored: false, error: "gps_privacy_restricted"});
    }
    if (responseJson?.code === "PT503") {
      return res.status(503).json({ok: false, stored: false, error: "gps_privacy_unavailable"});
    }

    // Log seguro de error
    console.error("[api/send-position] tracker_position_insert_failed", {
      insert_table: "tracker_positions",
      status: insertResponse.status,

    });
    return res.status(500).json({ ok: false, error: "tracker_position_insert_failed" });
  } catch (error) {
    console.error("[api/send-position] request_failed");
    return res.status(500).json({
      ok: false,
      error: "send_position_proxy_failed",
    });
  }
}