import {forgetFormsIdentity,formsOfflineIdentity} from "@/lib/formsOfflineShell";
import {clearIncidentCaptures} from "@/lib/incidentResponseOffline";
import {forgetIncidentIdentity,incidentOfflineIdentity} from "@/lib/incidentResponseOfflineShell";
// src/context/AuthContext.jsx
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useCallback,
  useState,
  useRef,
} from "react";
import { useLocation } from "react-router-dom";
import { supabase } from "@/lib/supabaseClient.js";
import { formsTrackerOrg, formsOrgKey } from "@/lib/formsOrgSelection";
import { isTrackerGpsPath } from "@/lib/trackerFlow";
import {resolveOrganizationContext, readClientOrganizationContext, trackerOrganizationHint, organizationFailure} from '@/lib/organizationContext';

/**
 * AuthContext UNIVERSAL (TWA/WebView safe)
 * Fuente: /api/auth/session (cookie HttpOnly tg_at)
 * Multi-tenant safe
 * Reset-password safe
 *
 * FIX 2026-02-28:
 * - Evitar contaminación de org global por roles tracker (multi-rol owner+tracker)
 * - localStorage tg_current_org_id solo aplica a orgs NO-tracker
 *
 * FIX 2026-04-22:
 * - currentOrgId SIEMPRE debe pertenecer a la lista real de organizaciones resueltas
 * - si serverOrgId o localStorage apuntan a una org inválida, hacer fallback a la primera org válida
 * - preferencias locales nunca conceden membresía; errores no activan fuentes legacy
 */

const AuthContext = createContext(null);
const LS_ORG_KEY = "tg_current_org_id";

/* =========================
   FINGERPRINT (diagnóstico)
========================= */


const AUTH_CTX_INSTANCE_ID = `AUTHCTX_${Math.random().toString(16).slice(2)}_${Date.now()}`;
const DEBUG_AUTH_CTX = import.meta.env.DEV;
function authCtxDebug(...args) {
  if (DEBUG_AUTH_CTX) console.log(...args);
}
try {
  if (typeof window !== "undefined") {
    window.__TG_AUTHCTX_IDS = window.__TG_AUTHCTX_IDS || [];
    window.__TG_AUTHCTX_IDS.push(AUTH_CTX_INSTANCE_ID);
    window.__TG_AUTHCTX_LAST = AUTH_CTX_INSTANCE_ID;
    authCtxDebug("[AUTHCTX] module instance:", AUTH_CTX_INSTANCE_ID);
  }
} catch {}

/* =========================
   UTILIDADES
========================= */

function isPublicAuthPath(pathname) {
  const p = String(pathname || "/").toLowerCase();

  if (p === "/login") return true;
  if (p === "/reset-password") return true;
  if (p.startsWith("/auth/")) return true;
  if (isTrackerGpsPath(p)) return true;

  return false;
}

function isTrackerUiPath(pathname) {
  const p = String(pathname || "/").toLowerCase();
  return p === "/tracker" || p.startsWith("/tracker");
}

async function fetchJson(url, opts = {}) {
  const res = await fetch(url, {
    credentials: "include",
    headers: { "cache-control": "no-cache", pragma: "no-cache" },
    ...opts,
  });

  const raw = await res.text();

  let data = null;
  try {
    data = raw ? JSON.parse(raw) : null;
  } catch {
    data = null;
  }

  return { ok: res.ok, status: res.status, data, raw };
}

async function fetchSession() {
  return fetchJson("/api/auth/session");
}

async function ensureContextServerSide() {
  return fetchJson("/api/auth/ensure-context", { method: "POST" });
}

function normalizeRole(v) {
  if (!v) return null;
  return String(v).trim().toLowerCase();
}

function toBoolLoose(v) {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v === 1;
  if (typeof v !== "string") return false;
  const s = v.trim().toLowerCase();
  return s === "1" || s === "true" || s === "yes" || s === "on";
}

function extractCanSwitchOrganizations(data) {
  const direct =
    data?.can_switch_orgs ??
    data?.canSwitchOrgs ??
    data?.can_switch_organizations ??
    data?.canSwitchOrganizations ??
    data?.internal_multi_org_admin ??
    data?.is_internal_multi_org_admin ??
    null;

  if (toBoolLoose(direct)) return true;

  const user = data?.user || null;
  const appMeta = user?.app_metadata || {};
  const userMeta = user?.user_metadata || {};

  return toBoolLoose(
    appMeta?.can_switch_orgs ||
      appMeta?.internal_multi_org_admin ||
      userMeta?.can_switch_orgs ||
      userMeta?.internal_multi_org_admin
  );
}

function isNonTrackerRole(role) {
  const r = normalizeRole(role);
  return r && r !== "tracker";
}

export function AuthProvider({ children }) {
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [initialized, setInitialized] = useState(false);

  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [currentRole, setCurrentRole] = useState(null);
  const [isAppRoot, setIsAppRoot] = useState(false);
  const [canSwitchOrganizations, setCanSwitchOrganizations] = useState(false);

  const [organizations, setOrganizations] = useState([]);
  const [currentOrg, setCurrentOrg] = useState(null);
  const [resolvedOrgId, setResolvedOrgId] = useState(null);
  const [resolvedRole, setResolvedRole] = useState(null);
  const [switchingOrg, setSwitchingOrg] = useState(false);
  const [organizationStatus, setOrganizationStatus] = useState('loading');
  const [contextScope, setContextScope] = useState(null);
  const contextRunRef = useRef(0);
  const actorRef = useRef(null);


  const location = useLocation();
  const path = location.pathname;
  const routeScope = location.pathname + location.search;

  const persistCurrentOrgServer = useCallback(async (orgIdToSelect, isCurrent = () => true) => {
    try {
      const {data, error} = await supabase.auth.getSession();
      if (!isCurrent()) return {ok: false, status: 'unavailable'};
      if (error) return {ok: false, status: organizationFailure(error)};
      if (!data?.session?.access_token) {
        // Existing cookie-authenticated contract; absence of an SDK session is not a denial.
        const saved = await fetchJson('/api/auth/session', {method: 'POST',
          headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'set_org', org_id: orgIdToSelect})});
        if (!isCurrent()) return {ok: false, status: 'unavailable'};
        if (!saved.ok) return {ok: false, status: organizationFailure(null, saved.status)};
        return saved.data?.authenticated === true && saved.data?.user?.id === actorRef.current && saved.data?.current_org_id === orgIdToSelect
          ? {ok: true} : {ok: false, status: 'unavailable'};
      }
      if (data.session.user?.id !== actorRef.current) return {ok: false, status: 'denied'};
      const result = await supabase.functions.invoke('set-current-org', {
        body: {org_id: orgIdToSelect}, headers: {Authorization: 'Bearer ' + data.session.access_token}
      });
      if (!isCurrent()) return {ok: false, status: 'unavailable'};
      if (!result.error) return result.data?.ok === false ? {ok: false, status: 'denied'} : {ok: true};
      // Compatibility fallback only for a missing contract, never after rejection/outage.
      if (!['PGRST202','42883'].includes(result.error.code))
        return {ok: false, status: organizationFailure(result.error, result.error?.context?.status)};
      const fallback = await supabase.rpc('rpc_set_current_org', {p_org_id: orgIdToSelect});
      return fallback.error ? {ok: false, status: organizationFailure(fallback.error, fallback.status)} : {ok: true};
    } catch { return {ok: false, status: 'unavailable'}; }
  }, []);

  const clearResolvedAuthState = useCallback((status = 'absent') => {
    setCurrentRole(null); setResolvedRole(null); setIsAppRoot(false);
    setCanSwitchOrganizations(false); setOrganizations([]); setCurrentOrg(null); setResolvedOrgId(null);
    setOrganizationStatus(status); setContextScope(routeScope);
  }, [routeScope]);

  // Session, ensure-context and SDK hydration all use the same membership-scoped resolver.
  const applySessionData = useCallback((data, isCurrent = () => true) => {
    if (!isCurrent()) return;
    const actor = actorRef.current;
    const offlineIdentity = formsOfflineIdentity();
    if (offlineIdentity && offlineIdentity.user !== actor) forgetFormsIdentity();
    const incidentIdentity = incidentOfflineIdentity();
    if (incidentIdentity && incidentIdentity.user !== actor) forgetIncidentIdentity();
    let preferredOrgId = null, selectedOrgId = null;
    const livePath = location.pathname;
    try {
      preferredOrgId = localStorage.getItem(LS_ORG_KEY);
      const key = formsOrgKey(actor);
      const selected = key ? sessionStorage.getItem(key) : null;
      selectedOrgId = formsTrackerOrg(livePath, data?.organizations || [], selected || (offlineIdentity?.user === actor ? offlineIdentity.org : null))?.id;
    } catch {}
    const result = resolveOrganizationContext(data, {actorId: actor, preferredOrgId, selectedOrgId,
      trackerMode: isTrackerUiPath(livePath),
      trackerOrgId: trackerOrganizationHint(livePath, location.search)});
    if (result.status !== 'ready') { clearResolvedAuthState(result.status); return; }
    setOrganizationStatus(result.status); setContextScope(routeScope);
    setUser(data.user); setOrganizations(result.organizations); setCurrentOrg(result.currentOrg);
    setResolvedOrgId(result.currentOrg.id); setResolvedRole(result.role); setCurrentRole(result.role);
    setIsAppRoot(result.role !== 'tracker' && Boolean(data.is_app_root ?? data.isAppRoot ?? false));
    setCanSwitchOrganizations(extractCanSwitchOrganizations(data) || result.organizations.filter(o => isNonTrackerRole(o.role)).length > 1);
    if (isNonTrackerRole(result.role) && !isTrackerUiPath(livePath)) {
      try { localStorage.setItem(LS_ORG_KEY, result.currentOrg.id); } catch {}
    }
  }, [clearResolvedAuthState, location.pathname, location.search]);

  const applyEnsureContext = useCallback((payload, isCurrent, identity) => {
    const data = payload?.data ?? payload ?? {};
    applySessionData({...data, user: identity}, isCurrent);
  }, [applySessionData]);

  const hydrateClientContext = useCallback(async (sessionUser, isCurrent = () => true) => {
    const result = await readClientOrganizationContext(supabase, sessionUser?.id);
    if (!isCurrent()) return;
    if (result.status !== 'ready') { clearResolvedAuthState(result.status); return; }
    applySessionData({user: sessionUser, organizations: result.organizations}, isCurrent);
  }, [applySessionData, clearResolvedAuthState]);

  const selectOrg = useCallback(async (id) => {
    const found = organizations.find(o => o.id === id);
    if (!found || organizationStatus !== 'ready') return;
    if (found.role === 'tracker' && !formsTrackerOrg(location.pathname, organizations, id)) return;
    const run = ++contextRunRef.current;
    const actor = actorRef.current;
    const isCurrent = () => contextRunRef.current === run && actorRef.current === actor;
    if (found.role === 'tracker') {
      const selected = formsTrackerOrg(location.pathname, organizations, id);
      if (!selected) return;
      const key = formsOrgKey(actor);
      if (!key) return;
      try { sessionStorage.setItem(key, id); } catch {}
      setCurrentOrg(selected); setResolvedOrgId(id); setResolvedRole('tracker'); setCurrentRole('tracker');
      return;
    }
    setSwitchingOrg(true);
    clearResolvedAuthState('loading');
    try {
      const saved = await persistCurrentOrgServer(id, isCurrent);
      if (!isCurrent()) return;
      if (!saved.ok) { clearResolvedAuthState(saved.status); return; }
      const fresh = await fetchSession();
      if (!isCurrent()) return;
      if (!fresh.ok || fresh.data?.authenticated !== true) {
        clearResolvedAuthState(organizationFailure(null, fresh.status)); return;
      }
      // The preference is written only after a fresh, actor-bound membership check.
      const verified = resolveOrganizationContext(fresh.data, {actorId: actor, selectedOrgId: id});
      if (verified.status !== 'ready' || verified.currentOrg.id !== id) {
        clearResolvedAuthState(verified.status === 'ready' ? 'denied' : verified.status); return;
      }
      try { localStorage.setItem(LS_ORG_KEY, id); } catch {}
      applySessionData(fresh.data, isCurrent);
    } catch { if (isCurrent()) clearResolvedAuthState('unavailable'); }
    finally { if (isCurrent()) setSwitchingOrg(false); }
  }, [organizations, organizationStatus, location.pathname, applySessionData, clearResolvedAuthState, persistCurrentOrgServer]);

  const bootstrap = useCallback(async () => {
    const run = ++contextRunRef.current;
    const isCurrent = () => run === contextRunRef.current;
    setLoading(true); setSwitchingOrg(false); clearResolvedAuthState('loading');
    try {
      const {data, error} = await supabase.auth.getSession();
      if (!isCurrent()) return;
      if (error) { clearResolvedAuthState(organizationFailure(error)); return; }
      const currentSession = data?.session || null;
      actorRef.current = currentSession?.user?.id || null;
      setSession(currentSession); setUser(currentSession?.user || null);
      const response = await fetchSession();
      if (!isCurrent()) return;
      if (!response.ok) { clearResolvedAuthState(organizationFailure(null, response.status)); return; }
      if (response.data?.authenticated === false) {
        if (response.data.reason) { clearResolvedAuthState('denied'); return; }
        if (currentSession?.user) await hydrateClientContext(currentSession.user, isCurrent);
        else clearResolvedAuthState('absent');
        return;
      }
      if (response.data?.authenticated !== true || !response.data?.user?.id) {
        clearResolvedAuthState('unavailable'); return;
      }
      if (actorRef.current && actorRef.current !== response.data.user.id) {
        clearResolvedAuthState('denied'); return;
      }
      actorRef.current = response.data.user.id;
      setUser(response.data.user);
      applySessionData(response.data, isCurrent);
      // Preserve the existing no-membership ensure contract, never use it to mask failures.
      const context = resolveOrganizationContext(response.data, {actorId: actorRef.current});
      if (context.status === 'absent' && !isPublicAuthPath(path) && !isTrackerUiPath(path)) {
        const ensured = await ensureContextServerSide();
        if (!isCurrent()) return;
        if (!ensured.ok) { clearResolvedAuthState(organizationFailure(null, ensured.status)); return; }
        applyEnsureContext(ensured.data, isCurrent, response.data.user);
      }
    } catch { if (isCurrent()) clearResolvedAuthState('unavailable'); }
    finally {
      if (isCurrent()) { setLoading(false); setReady(true); setInitialized(true); }
    }
  }, [applySessionData, applyEnsureContext, clearResolvedAuthState, hydrateClientContext, routeScope]);

  useEffect(() => {
    void bootstrap();
    return () => { ++contextRunRef.current; };
  }, [bootstrap]);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange(() => {
      void bootstrap();
    });

    return () => {
      data?.subscription?.unsubscribe?.();
    };
  }, [bootstrap]);

  const logout = useCallback(async () => {
    ++contextRunRef.current; actorRef.current = null;
    forgetFormsIdentity();
    forgetIncidentIdentity();
    try { await clearIncidentCaptures(); } catch {}
    try {
      await supabase.auth.signOut();
    } catch {}

    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch {}

    try {
      localStorage.removeItem(LS_ORG_KEY);
    } catch {}

    setSession(null);
    setUser(null);
    clearResolvedAuthState();
    setLoading(false);
    setReady(true);
    setInitialized(true);

    authCtxDebug("[AUTHCTX] redirect: logout to /login");
    window.location.href = "/login";
  }, [clearResolvedAuthState]);

  const value = useMemo(() => {
    const resolvedUser = session?.user ?? user ?? null;
    const isAuthenticated = Boolean(resolvedUser?.id);
    const visibleStatus = contextScope === routeScope ? organizationStatus : 'loading';
    const visible = visibleStatus === 'ready';
    const exportedRole = visible ? normalizeRole(currentRole) || normalizeRole(resolvedRole) || null : null;
    const exportedOrgId = visible ? currentOrg?.id || resolvedOrgId || null : null;
    const r = exportedRole;
    const isAdmin = visible && (r === "owner" || r === "admin" || isAppRoot);

    return {
      loading,
      ready,
      initialized,
      session,
      isAuthenticated,
      authenticated: isAuthenticated,
      user: resolvedUser,
      isLoggedIn: isAuthenticated,

      currentRole: exportedRole,
      isAppRoot: visible && isAppRoot,
      isAdmin,
      canSwitchOrganizations: visible && canSwitchOrganizations,
      organizations: visible ? organizations : [],
      currentOrg: visible ? currentOrg : null,
      switchingOrg,
      organizationStatus: visibleStatus,
      selectOrg,

      role: exportedRole,
      activeOrgId: exportedOrgId,
      currentOrgId: exportedOrgId,
      orgId: exportedOrgId,

      refreshSession: bootstrap,
      logout,
    };
  }, [
    session,
    loading,
    ready,
    initialized,
    user,
    currentRole,
    resolvedRole,
    isAppRoot,
    canSwitchOrganizations,
    organizations,
    currentOrg,
    resolvedOrgId,
    switchingOrg,
    organizationStatus,
    contextScope,
    routeScope,
    selectOrg,
    bootstrap,
    logout,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/* =========================
   HOOKS
========================= */

const SAFE_FALLBACK = {
  loading: true,
  ready: false,
  initialized: false,
  session: null,
  isAuthenticated: false,
  authenticated: false,
  user: null,
  isLoggedIn: false,

  currentRole: null,
  isAppRoot: false,
  isAdmin: false,
  canSwitchOrganizations: false,
  organizations: [],
  currentOrg: null,
  switchingOrg: false,
  organizationStatus: "loading",
  selectOrg: () => {},

  role: null,
  activeOrgId: null,
  currentOrgId: null,
  orgId: null,

  refreshSession: async () => {},
  logout: async () => {},
};

export function useAuth() {
  const ctx = useContext(AuthContext);

  if (!ctx) {
    try {
      console.error("[AUTHCTX] useAuth() without provider!", {
        instance: AUTH_CTX_INSTANCE_ID,
        mountedProviderFor:
          typeof window !== "undefined" ? window.__TG_AUTH_PROVIDER_MOUNTED : null,
        seenInstances: typeof window !== "undefined" ? window.__TG_AUTHCTX_IDS : null,
        path: typeof window !== "undefined" ? window.location?.pathname : null,
      });
    } catch {}
    return SAFE_FALLBACK;
  }

  return ctx;
}

export function useAuthSafe() {
  const ctx = useContext(AuthContext);
  return ctx ?? SAFE_FALLBACK;
}
