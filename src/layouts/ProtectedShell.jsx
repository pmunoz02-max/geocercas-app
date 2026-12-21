import RelatedModules from "../components/RelatedModules";
import {buildTabs,navigationTab,resolveResourcesPath} from '../lib/navigationCatalog';
// src/layouts/ProtectedShell.jsx
import { Outlet, useLocation } from "react-router-dom";
import { useRef } from "react";
import { useAuth } from "@/context/auth.js";
import { useTranslation } from "react-i18next";
import AppHeader from "../components/AppHeader.jsx";
import TopTabs from "../components/TopTabs.jsx";

/**
 * ProtectedShell — Tabs
 * - Tab "Geocerca" abre el MAPA (ruta /geocerca)
 * - La pantalla hub/listado queda en /geocercas (sin tab)
 * - Billing / Pricing visibles solo para perfiles de gestión
 * - Tracker debe quedar junto a "Invitar tracker"
 * - Recursos debe quedar al extremo derecho; Pricing y Billing quedan antes de Recursos
 */

export default function ProtectedShell() {
  const { i18n } = useTranslation();
  const {
    loading,
    user,
    currentRole,
    role,
    currentOrgId,
    currentOrg,
    orgId,
    isAppRoot,
    isAdmin,
  } = useAuth();
  const location = useLocation();
  const bypassLoggedRef = useRef(false);

  const isTrackerRoute =
    location.pathname.startsWith("/tracker") || location.pathname.startsWith("/tracker-gps");

  if (isTrackerRoute && user) {
    if (!bypassLoggedRef.current) {
      console.warn("[tracker-auth-bootstrap] source=ProtectedShell");
      console.warn("[tracker-auth-bootstrap] bypassed");
      console.warn("[ROOT-BYPASS] tracker flow unblocked at root");
      bypassLoggedRef.current = true;
    }
  }

  if (loading) return null;
  if (!user) return null;

  // Determinar rol y organización efectivos
  const effectiveRole = String(currentRole || role || "").toLowerCase().trim();
  const effectiveOrgId = String(currentOrgId || currentOrg?.id || orgId || "").trim();
  const resourcesPath = resolveResourcesPath(i18n?.resolvedLanguage || i18n?.language);

  const hasMissingContext = user && (!effectiveRole || !effectiveOrgId);

  const tabs = hasMissingContext
    ? [navigationTab('inicio')]
    : buildTabs({ role: effectiveRole, isAppRoot, isAdmin, resourcesPath });

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader />
      <TopTabs tabs={tabs} />

      <main className="max-w-7xl mx-auto px-4 py-6">
        <RelatedModules tabs={tabs} tracker={effectiveRole === "tracker"} />
        <Outlet context={{ navigationTabs: tabs }} />
      </main>
    </div>
  );
}
