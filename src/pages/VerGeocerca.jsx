import React from "react";
import { useParams, useLocation, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAuth } from "@/context/auth.js";
import { readGeofenceDetail } from "../lib/geofenceDetail";
import { catalogMapShape } from "../lib/geocercasScreenCatalog";
import { geocercasCatalogWords } from "../lib/geocercasCatalogWords";
import { MapContainer, TileLayer, GeoJSON, Circle, Polygon, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import iconUrl from "leaflet/dist/images/marker-icon.png";
import icon2xUrl from "leaflet/dist/images/marker-icon-2x.png";
import shadowUrl from "leaflet/dist/images/marker-shadow.png";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl: icon2xUrl, shadowUrl });

function FitBounds({ shape }) {
  const map = useMap();
  React.useEffect(() => {
    try {
      const layer = shape.type==='circle' ? L.circle(shape.center,{radius:shape.radius})
        : shape.type==='polygon' ? L.polygon(shape.latlngs) : L.geoJSON(shape.geometry);
      // Circle needs a map projection for bounds: use its geodesic radius around center.
      const bounds = shape.type==='circle' ? L.latLng(shape.center).toBounds(shape.radius*2) : layer.getBounds();
      if (bounds?.isValid?.()) map.fitBounds(bounds.pad(0.2));
    } catch {}
  }, [shape, map]);
  return null;
}

export default function VerGeocerca() {
  const { id } = useParams();
  const { pathname } = useLocation();
  const { user, activeOrgId, role, loading:authLoading } = useAuth();
  const { t, i18n } = useTranslation();
  const model = pathname.startsWith('/geocercas/') ? 'geocercas' : 'geofences';
  const scope = `${activeOrgId || ''}:${user?.id || ''}:${role || ''}:${model}:${id}`;
  const words = geocercasCatalogWords(i18n.language);

  const tr = React.useCallback(
    (key, fallback, options = {}) => {
      try {
        const value = t(key, { defaultValue: fallback, ...options });
        if (typeof value !== "string") return fallback;
        const normalized = value.trim();
        if (!normalized || normalized === key) return fallback;
        return value;
      } catch {
        return fallback;
      }
    },
    [t]
  );

  const [result, setResult] = React.useState({scope:null,item:null,error:false});
  const current = result.scope===scope && !authLoading;
  const item = current ? result.item : null;
  const loading = authLoading || !current;
  const errorMsg = current && result.error;
  const shape = React.useMemo(() => item ? catalogMapShape(item) : null, [item]);

  React.useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    setResult({scope:null,item:null,error:false});
    if (authLoading) return () => controller.abort();
    if (!user?.id || !activeOrgId) {
      setResult({scope,item:null,error:true});
      return () => controller.abort();
    }
    readGeofenceDetail({id,model,orgId:activeOrgId,actorId:user.id,signal:controller.signal})
      .then(item => { if (!cancelled) setResult({scope,item,error:false}); })
      .catch(() => { if (!cancelled) setResult({scope,item:null,error:true}); });
    return () => { cancelled=true;controller.abort(); };
  }, [id,model,activeOrgId,user?.id,role,authLoading,scope]);

  if (loading) {
    return (
      <div className="p-4 text-sm text-slate-700">
        {tr("common.actions.loading", "Cargando…")}
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="p-4 space-y-3">
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {tr("geocercas.errorLoad", "No se pudo cargar la geocerca.")}
        </div>
        <Link to="/geocercas" className="text-sm text-blue-700 underline">
          {tr("common.actions.back", "Volver")}
        </Link>
      </div>
    );
  }

  if (!item) {
    return (
      <div className="p-4 text-sm text-slate-700">
        {tr("geocercas.errorLoad", "No se pudo cargar la geocerca.")}{" "}
        <Link to="/geocercas" className="text-blue-700 underline">
          {tr("common.actions.back", "Volver")}
        </Link>
      </div>
    );
  }

  return (
    <div
      style={{ display: "grid", gridTemplateColumns: "320px 1fr", gap: 16 }}
      className="p-4"
    >
      <section>
        <h3>{item.name || item.nombre}</h3>
        <p>{item.catalog_model==='geofences' ? words.canonical : words.legacy}</p>
        <p>
          <Link to="/geocercas">
            ← {tr("common.actions.back", "Volver")}
          </Link>
        </p>
        <p>
          <b>{tr("reports.table.start", "Inicio")}:</b>{" "}
          {item.created_at ? new Date(item.created_at).toLocaleString() : "—"}
        </p>
        <pre
          style={{
            background: "#f6f6f6",
            padding: 8,
            maxHeight: 300,
            overflow: "auto",
          }}
        >
{JSON.stringify(item.geojson || item.polygon_geojson || item.geometry || item.polygon, null, 2)}
        </pre>
      </section>

      <section>
        {!shape && <p role="status">{words.geometry}</p>}
        <MapContainer
          center={[-0.18, -78.47]}
          zoom={14}
          style={{ width: "100%", height: "80vh", borderRadius: 12 }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {shape?.type==='geojson' && <GeoJSON key={scope} data={shape.geometry} style={{color:'#16a34a'}} />}
          {shape?.type==='circle' && <Circle key={scope} center={shape.center} radius={shape.radius} pathOptions={{color:'#16a34a'}} />}
          {shape?.type==='polygon' && <Polygon key={scope} positions={shape.latlngs} pathOptions={{color:'#16a34a'}} />}
          {shape && <FitBounds shape={shape} />}
        </MapContainer>
      </section>
    </div>
  );
}
