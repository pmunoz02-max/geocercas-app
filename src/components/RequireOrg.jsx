import {organizationContextWords} from '@/lib/organizationContextWords';
import React, { useEffect, useRef } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/auth.js";

function FullScreenLoader({ text }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white">
      <div className="px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-sm text-white/70">
        {text}
      </div>
    </div>
  );
}

/**
 * RequireOrg (UNIVERSAL, sin loops)
 *
 * Reglas:
 * - Si loading o no ready -> loader
 * - Si no isLoggedIn -> redirect a /login con next
 * - Si hay organizations pero falta currentOrg -> autocura con selectOrg(primera)
 * - Si no hay org -> redirect onboarding
 */
export default function RequireOrg({ children }) {
  const { t, i18n } = useTranslation();
  const {
    loading,
    ready,
    initialized,
    isLoggedIn,
    currentOrg,
    organizations,
    selectOrg,
    organizationStatus,
    refreshSession,
  } = useAuth();

  const location = useLocation();
  const initLoggedRef = useRef(false);
  const orgHydrationLoggedRef = useRef(false);

  // Autocuración: si está logueado y hay orgs pero falta currentOrg, selecciona la primera
  useEffect(() => {
    if (loading || !ready) return;
    if (!isLoggedIn) return;
    if (organizationStatus && organizationStatus !== "ready") return;

    if (!currentOrg?.id && Array.isArray(organizations) && organizations.length > 0) {
      const first = organizations.find((o) => o?.id)?.id;
      if (first) selectOrg(first);
    }
  }, [loading, ready, isLoggedIn, currentOrg?.id, organizations, selectOrg, organizationStatus]);

  // 1) Mientras se hidrata el contexto
  if (!initialized || loading || !ready || organizationStatus === "loading") {
    if (!initLoggedRef.current) {
      console.log("[RequireOrg] waiting for auth initialization", {
        path: location.pathname,
      });
      initLoggedRef.current = true;
    }
    return <FullScreenLoader text={t("auth.requireOrg.loading")} />;
  }

  // 2) Sin sesión -> login
  if (!isLoggedIn) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  // A denied/unavailable context must never redirect to organization creation.
  if (organizationStatus === 'denied' || organizationStatus === 'unavailable') {
    const language = String(i18n?.resolvedLanguage || i18n?.language || 'es').split('-')[0];
    const words = organizationContextWords[language] || organizationContextWords.es;
    return <div className="min-h-screen flex items-center justify-center p-6"><div role="alert">
      <p>{words[organizationStatus]}</p>
      <button type="button" className="mt-4 rounded border px-4 py-2" onClick={() => refreshSession?.()}>{words.retry}</button>
    </div></div>;
  }

  // 3) Tiene orgs pero todavía no se asentó currentOrg (1 render)
  if (!currentOrg?.id && Array.isArray(organizations) && organizations.length > 0) {
    if (!orgHydrationLoggedRef.current) {
      console.log("[RequireOrg] waiting for currentOrg resolution", {
        path: location.pathname,
        organizations: organizations.length,
      });
      orgHydrationLoggedRef.current = true;
    }
    return <FullScreenLoader text={t("auth.requireOrg.resolvingOrganization")} />;
  }

  // 4) Logueado pero sin organizaciones -> redirige al onboarding
  if (!currentOrg?.id) {
    return <Navigate to="/onboarding/create-org" replace />;
  }

  return children;
}

