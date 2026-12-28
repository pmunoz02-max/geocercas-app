// src/pages/Geocercas.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/auth.js";
import GeoMap from "@/components/GeoMap";
import OrgSelector from "@/components/OrgSelector";
import { readGeocercasCatalog, catalogState, catalogMapShape } from "@/lib/geocercasScreenCatalog";
import { geocercasCatalogWords } from "@/lib/geocercasCatalogWords";

export default function GeocercasPage() {
  const { user, role, currentOrg, activeOrgId, organizations, loading } = useAuth();
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const words = geocercasCatalogWords(i18n.language);

  const canEdit = role === "owner" || role === "admin";
  const orgId = useMemo(() => activeOrgId || null, [activeOrgId]);

  const [geocercas, setGeocercas] = useState([]);
  const [catalogError, setCatalogError] = useState(false);
  const [catalogScope, setCatalogScope] = useState(null);
  const [loadingGeocercas, setLoadingGeocercas] = useState(false);
  const [selectedGeocercaIdsUI, setSelectedGeocercaIdsUI] = useState([]);
  const [selectedGeocercaIdsApplied, setSelectedGeocercaIdsApplied] = useState([]);
  const [newGeocercaName, setNewGeocercaName] = useState("");

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const load = async () => {
      setGeocercas([]);
      setCatalogError(false);
      setCatalogScope(null);
      setLoadingGeocercas(false);
      setSelectedGeocercaIdsUI([]);
      setSelectedGeocercaIdsApplied([]);

      if (!orgId) return;

      try {
        setLoadingGeocercas(true);

        const rows = await readGeocercasCatalog({ orgId, actorId:user.id, signal:controller.signal });

        if (cancelled) return;

        const safeRows = Array.isArray(rows) ? rows : [];
        setGeocercas(safeRows);
        setCatalogScope(`${orgId}:${user.id}:${role}`);
      } catch (err) {
        console.error("[GeocercasPage] load error:", err);
        if (!cancelled) {
          setCatalogError(true);
        }
      } finally {
        if (!cancelled) setLoadingGeocercas(false);
      }
    };

    if (!loading && user) load();

    return () => {
      cancelled = true;
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orgId, user?.id, role, loading]);

  const handleMostrar = () => {
    setSelectedGeocercaIdsApplied(selectedGeocercaIdsUI.map(String));
  };

  if (loading || !user) return null;

  if (!orgId) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
        <h2 className="text-lg font-semibold">
          {t("geocercas.manage.noOrgTitle", { defaultValue: "Geocercas" })}
        </h2>
        <p className="text-sm">
          {t("geocercas.manage.noOrgBody", {
            defaultValue: "Selecciona una organización para gestionar geocercas.",
          })}
        </p>
        <button
          onClick={() => navigate("/seleccionar-organizacion")}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-white"
          type="button"
        >
          {t("geocercas.manage.selectOrgButton", {
            defaultValue: "Seleccionar organización",
          })}
        </button>
      </div>
    );
  }

  const currentOrgName =
    currentOrg?.name ||
    currentOrg?.org_name ||
    organizations?.find((o) => o.id === orgId)?.name ||
    "Sin nombre";

  const visibleRows = catalogScope === `${orgId}:${user.id}:${role}` ? geocercas : [];
  const geocercasForMap =
    selectedGeocercaIdsApplied.length === 0
      ? visibleRows
      : visibleRows.filter((g) => selectedGeocercaIdsApplied.includes(String(g.catalog_key)));

  const geocercasForMapSafe = Array.isArray(geocercasForMap) ? geocercasForMap : [];

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          {t("geocercas.manage.headerTitle", {
            orgName: currentOrgName,
            defaultValue: `Geocercas · ${currentOrgName}`,
          })}
        </h2>
        <OrgSelector />
      </div>

      <div className="flex gap-3 items-center">
        <input
          type="text"
          className="flex-1 rounded-lg border px-3 py-2"
          placeholder={t("geocercas.manage.newNameLabel", {
            defaultValue: "Nombre de nueva geocerca",
          })}
          value={newGeocercaName}
          onChange={(e) => setNewGeocercaName(e.target.value)}
        />

        <button
          onClick={handleMostrar}
          className="rounded-lg bg-blue-600 px-4 py-2 text-white"
          disabled={loadingGeocercas}
          type="button"
        >
          {loadingGeocercas
            ? t("geocercas.manage.loading", { defaultValue: "Cargando…" })
            : t("geocercas.manage.show", { defaultValue: "Mostrar" })}
        </button>
      </div>

      {catalogError && <p role="alert">{words.error}</p>}
      {!loadingGeocercas && !catalogError && visibleRows.length === 0 && <p>{words.empty}</p>}
      <section aria-label={words.title} className="grid gap-2 md:grid-cols-2">
        {visibleRows.map(row => <label key={row.catalog_key} className="rounded border p-3">
          <input type="checkbox" checked={selectedGeocercaIdsUI.includes(row.catalog_key)} onChange={event => setSelectedGeocercaIdsUI(ids => event.target.checked ? [...ids,row.catalog_key] : ids.filter(id => id !== row.catalog_key))} />
          <span className="ml-2">{row.name || row.nombre || row.id}</span>
          <small className="block">{row.catalog_unmapped ? words.legacy : words.canonical} · {words[catalogState(row)]}</small>
          <small className="block">{row.id}</small>
          {!catalogMapShape(row) && <small className="block">{words.geometry}</small>}
        </label>)}
      </section>
      <GeoMap
        preserveCatalogGeometry
        canEdit={canEdit}
        orgId={orgId}
        geocercas={geocercasForMapSafe}
        getNewFeatureMeta={() => ({
          nombre: newGeocercaName.trim(),
          org_id: orgId,
          created_by: user?.id ?? null,
          is_deleted: false,
        })}
      />
    </div>
  );
}
