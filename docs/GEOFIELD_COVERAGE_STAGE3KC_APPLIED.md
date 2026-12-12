# 3K-C aplicada y verificada en Preview

12 de diciembre de 2026, America/Guayaquil. SQL exacto autorizado GEOFIELD_COVERAGE_STAGE3KC_REVIEW.sql aplicado exclusivamente en mujwsfhkocsuuahlrssn. SHA256 3d8516632ee968f05e496d31df37643a8a145cc987c9accbac7dd9b1ac1d3207. Migración 20261212053235 coverage_crew_observed_context_stage3kc_preview.

Instalados tres lectores STABLE SECURITY DEFINER, search_path vacío, UTC, statement_timeout10s; EXECUTE denegado anon/authenticated y permitido service_role. Claim de servicio y actor administrativo actual obligatorios. Verificados rechazos nativos 42501 para anon, authenticated y claim authenticated.

Lectura real read-only Test Limite Org: catálogo de dos pertenencias, ambos detalles known en su instante inicial con huellas y bigint decimal en texto. Consulta actual del usuario tracker resolved: una pertenencia abierta y una cuadrilla; la pertenencia finalizada no se incluye. No se cambiaron fuentes para fabricar un resultado.

Composición real con PostGIS y lector GPS existente ejecutada sobre observación del 2 de diciembre: unknown/incomplete_observed_context, GPS incomplete_history y cuadrillas before_capture_activation. Comportamiento esperado; no se reconstruye pasado. Esta muestra no recorre el caso espacial positivo posterior a activación, todavía sin muestra real. Diagnósticos independientes, sin atribuir trabajo a una orden.

Antes/después: dos versiones y huella 93f794e783ea94c05504c9bc0759f99c intactas; huella cuadrillas afc709e358777b0598baee0169c4a845 y pertenencias 8b93c1db523dd2462abd0c1ca7b87a49 intactas.32.418 GPS conservados. Captura activa, activación 2026-12-12T05:17:09.233665+00:00 y baseline2 sin cambios. Asesores de seguridad idénticos tras retirar observed_at de recogida; ningún aviso nuevo.

Evidencia local outputs/GEOFIELD_COVERAGE_STAGE3KC_APPLIED.json. Sin mutaciones de negocio, ubicación nueva, parada, rollback, push, API HTTP/interfaz nueva, APK o Producción. Pruebas previas:25 controles nativos con stub GPS y16 de cadena SQL real WASM con fixture espacial, separados de esta verificación remota.

Siguiente3K-D: API HTTP autenticada de lectura histórica por cuadrilla, con validación estricta de contratos, aislamiento de organización/actor y plazos de consulta; luego interfaz y piloto.
