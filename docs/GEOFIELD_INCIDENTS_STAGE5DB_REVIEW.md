# Incidencias 5D-B — API compatible e idempotente de captura con catálogo

2026-11-30. Rama Preview y Supabase `mujwsfhkocsuuahlrssn`. SQL propuesto **NO aplicado**; requiere autorización del archivo exacto. 5D-A ya está instalada y mantiene cero selecciones. No se añade selector/UI ni APK; no se crea una incidencia remota para probar antes de autorizar SQL.

## Contrato HTTP

Se reutiliza `/api/incidents`. POST `action=create` con `data.catalog_selection` usa `create_incident_with_catalog`. Sin ese campo conserva `save_incident_core` y su contrato anterior, incluidos UUID, fotos, observaciones, medidas y transiciones existentes. No hay migración de colas ni reescritura de pendientes. La característica nueva exige VERCEL_ENV=preview y URL exacta de Supabase Preview, incluso si la ruta legacy está disponible en Producción; otras configuraciones devuelven404 antes de crear el cliente.

```json
{
  "org_id": "<UUID organización>",
  "operation_id": "<UUID estable del envío>",
  "action": "create",
  "data": {
    "id": "<UUID incidencia>",
    "geofence_id": "<UUID geocerca>",
    "title": "Neumático revisado",
    "category": "other",
    "severity": "low",
    "lat": 0,
    "lng": 0,
    "accuracy_m": 0,
    "location_source": "gps",
    "captured_at": "2026-11-30T15:00:00Z",
    "observed_at": "2026-11-30T15:00:00Z",
    "note": "Ejemplo de contrato, no registro real",
    "catalog_selection": {
      "category_id": "<UUID categoría>",
      "category_version": 1,
      "subcategory_id": "<UUID subcategoría opcional>",
      "subcategory_version": 1
    }
  }
}
```

La subcategoría y su versión se omiten conjuntamente o son ambas null. No se aceptan etiquetas, snapshots, actor ni propiedades desconocidas. category=other es un valor de compatibilidad del campo legacy; no significa que el catálogo se traduzca a una categoría agrícola. La selección universal es el snapshot adicional. Campos visit_id, accuracy_m y note conservan su carácter opcional con tipos definidos. Cero en coordenadas/precisión es válido. Ubicación GPS declarada sigue sin acreditar presencia o trabajo.

GET `?org_id=<UUID>&catalog=1`, con id opcional para detalle, devuelve `catalog_selection:{category,subcategory,received_at}` o null para una incidencia legacy. Lista/detalle preservan severidad, estado, observaciones, eventos y evidencias privadas; no incluyen auditoría administrativa del catálogo. `report=1&catalog=1` continúa siendo exclusivo de owner/admin y devuelve esos snapshots en los datos de informe. Esto no añade todavía columnas al CSV/UI antiguos. Fotos se firman como antes, sin exponer object_path. Sin catalog=1 se conserva el lector antiguo.

El lector nuevo ordena recepción DESC e ID DESC, con cursor exclusivo before/before_id y límite100. La integración detectó que el lector antiguo usa ID ASC dentro de una condición de cursor descendente; con empates puede repetir filas. Se corrige exclusivamente en la RPC nueva y se cubre con106 filas/fechas iguales; el arreglo del lector legacy queda fuera de esta entrega.

## Persistencia e idempotencia

Dos RPC públicas nuevas con EXECUTE solo service_role y search_path cerrado; helper invoker en el esquema privado existente. Ningún grant de tablas se amplía. Actor siempre verificado por Auth/runtime en backend, con cabecera de identidad esperada existente; nunca se toma del cuerpo. La RPC comprueba organización activa/no suspendida, org_members activo y memberships no revocado con roles coherentes. Owner/admin/tracker pueden crear; GPS, geocerca, visita y asignación vigente los valida el core existente. Lecturas limitadas al autor tracker o al administrador de la organización; historial accesible con el módulo desactivado, pero toda creación y replay exigen módulo activo.

El journal sigue siendo incident_operations por organización/actor/operation_id. Hash SHA256 canónico de action=create/body incluye la selección original. Bloqueo organizacional de incidencias antes de consultar el journal. Si existe, mismo hash devuelve exactamente respuesta/snapshots/observation_id originales, sin volver a consultar versiones/estado del catálogo; contenido distinto devuelve PT409 operation_conflict. Revocación de membresías, suspensión o módulo apagado se comprueban antes del replay. UUID de un envío legacy no puede reaprovecharse para catálogo ni al revés. La repetición del mismo request no altera el historial.

Si es nuevo, invoca el core sin catalog_selection, inserta selección5D-A y sustituye hash/respuesta del journal dentro de una sola transacción. Un fallo de padre/estado/versión revierte incidencia, observación, evento, journal y selección; no quedan incidencias incompletas. El trigger5D-A obtiene los nombres del servidor bajo el mismo bloqueo que el editor5B, no de etiquetas del cliente. No se adjunta catálogo retroactivamente a una incidencia existente. Snapshots permanecen inmutables tras editar/desactivar el catálogo.

Los pendientes con versiones antiguas reciben409 category_version_conflict/subcategory_version_conflict o unavailable; no se actualizan silenciosamente ni se crea otro UUID. La futura interfaz deberá conservar el envío, explicar conflicto y permitir una decisión expresa. Un timeout/respuesta perdida no prueba que la escritura falló: reintentar el mismo cuerpo/UUID. Límite16 KiB para nuevas capturas, whitelist, máximo1 MB de lectura, Cache-Control no-store y abort de RPC nueva a25 s. Errores SQL sanitizados;503 incident_catalog_not_ready si faltan RPC/tablas,503 retry_later para bloqueos/timeout,403 permisos,409 conflictos,422 validación. No hay nuevos SDK ni endpoints Vercel.

## Validación y límites

52 comprobaciones PostgreSQL17 locales, fixture sintético con migraciones reales core/evidencias/5A/5B/5D-A y red Docker deshabilitada: compilación, cuatro RPC antiguas intactas, tracker asignado, creación atómica, replay idéntico después de renombrar/desactivar, conflicto de contenido, privacidad por autor/org, estados/versiones/padre, rollback de fallos, GPS/asignación, etiquetas falsas, revocación/roles/módulo, compatibilidad legacy y conflicto de UUID entre caminos, duplicados simultáneos con una sola incidencia/observación/evento/journal/selección, paginación, ACL cerradas y rollback protegido/reaplicación.

92 pruebas Node/API/cola/transporte aprobadas después de añadir el límite de tiempo de la RPC nueva. Build Preview correcto (2578 módulos). Sin cambios visuales: no se atribuye piloto de interfaz o Android a estas pruebas. HTTP/identidad de pruebas Node simulados; no se ha probado HTTP autenticado5D-B contra Preview ni se ha instalado SQL.

Baseline remoto de solo lectura: cero selecciones, una incidencia, writer/reader nuevos ausentes. Hash incidents ba2b5930c475fb16d17c9a630872a47f y settings4414ebbf42467ec9e970265d52e75261. Sin datos nuevos remotos, Auth nuevo, GPS, planes/facturación, APK o Producción. La API publicada queda preparada y responde not_ready en el camino nuevo hasta aplicar el SQL autorizado; el cliente actual conserva el camino legacy.

## Archivo exacto y reversión

SHA256 SQL **6C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8**. Archivo generado con Supabase CLI migration new y conservado en preview-releases/incidents-stage5db, fuera de migraciones automáticas. Copia exacta outputs/GEOFIELD_INCIDENTS_STAGE5DB_REVIEW.sql. No usar db push.

Rollback separado elimina solo funciones5D-B, nunca datos ni tablas. Se bloquea y rechaza si ya existe una selección: el código/API y la persistencia utilizados requieren otra revisión compatible, conservando historia. Autorización de instalación no autoriza rollback. Tras aplicar: verificar ACL/metadata, pruebas RPC/permisos acotadas, hashes legacy y conciliación; luego piloto autenticado y selector5D-C. No declarar Fase5 completa.

Referencias verificadas: [funciones de base de datos Supabase](https://supabase.com/docs/guides/database/functions) y [changelog](https://supabase.com/changelog.md). No se actualizó CLI/SDK como parte de esta implementación.

Cierre de preparación5D-B: runtime9a332184dd0956e766d334f3ed5679321d64d253 desplegado en Preview con Vercel success. HTTP real sin credenciales devuelve401 authentication_required, sin acceso a datos; no equivale a piloto autenticado. Prueba adicional real de concurrencia local entre configure legacy y captura valida orden de bloqueos y rechazo module_disabled después de esperar, sin deadlock. Total final52 controles SQL y92 pruebas Node/API/cola/transporte; build correcto. SQL definitivo NO aplicado, SHA2566C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8. Instalación pendiente de autorización exacta; no habilitar selector antes de verificar RPC remotas.

2026-11-30 — SQL5D-B exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn: incidents_catalog_capture_stage5db_preview /20261130151634. SHA2566C38C6C643E540869B0477B8BB9B3145581E4147C2C5F861BC35C8654D9AF4B8 confirmado. Dos RPC públicas EXECUTE solo service_role; helper privado invoker, search_path cerrado; tabla5D-A sigue RLS/cero políticas/sin grants directos. Pasaron27 comprobaciones reales RPC/permisos en transacción revertida: creación atómica con selección, replay idéntico, conflicto de payload, renombrado/desactivación sin cambiar respuesta histórica, detalle, rechazo de categoría inactiva sin incidencia parcial, una selección/journal, cuatro denegaciones RPC cliente y quince denegaciones de tabla/helper. Fixtures sintéticos con manager/geocerca existentes, sin crear Auth; no quedaron filas nuevas. Una incidencia/un evento antiguo/cero selecciones finales; hashes incidents/settings y cuatro RPC antiguas intactos. Asesores seguridad idénticos antes/después. Conservadas52 pruebas SQL locales y92 API/cola/transporte previas; no se confunde RPC SQL con piloto HTTP autenticado ni prueba GPS física. API Preview ya publicada; SQL5D-B aplicado/verificado. Siguiente5D-C selector y piloto autenticado, no iniciado en este cierre. Sin APK ni Producción. Evidencia GEOFIELD_INCIDENTS_STAGE5DB_APPLIED.json.
