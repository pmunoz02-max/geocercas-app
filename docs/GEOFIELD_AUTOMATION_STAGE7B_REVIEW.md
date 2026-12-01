# Fase 7B — API de solicitudes, repetición y conflictos

2026-12-01. Exclusivamente Preview mujwsfhkocsuuahlrssn. SQL exacto autorizado y aplicado; ver cierre abajo. Producción sin cambios.

## Resultado y límites

POST /api/automation registra una solicitud productivity_export con operation_id estable. Repetir el mismo ID, actor y contenido canónico devuelve el documento original sin otra fila ni evento. Reutilizarlo con otro contenido o actor devuelve409 operation_conflict. Primero se verifican los permisos actuales; después se recupera una solicitud existente antes de consultar versiones vivas. Una solicitud nueva con fuentes obsoletas devuelve409 source_version_conflict. No se actualizan versiones automáticamente.

No ejecuta exportaciones: execution_enabled=false y status=requested. No hay trabajador, cron, programación, entregas, Storage, cambios de APK/GPS ni integración de proveedores. Los reintentos son de la misma petición HTTP; los intentos de ejecución pertenecen a una fase posterior.

## Contrato HTTP

- Bearer de sesión web verificada y owner/admin vigente. Se niega cualquier cabecera x-tracker-runtime; el actor se deriva de la sesión y no del cuerpo. Comprobación adicional en SQL de organización activa y membresías canónica/legacy vigentes. No se concede acceso directo a tablas.
- POST JSON exacto: org_id, operation_id y request. Request conserva el contrato7A: schema_version1, format csv/xlsx, group_by order/person/crew/activity/geofence, language es/en/fr, time_zone válida, from/to nulos o período explícito y orders1–50 con id y version bigint textual. Máximo65536 bytes HTTP; sin campos/destinos adicionales.
- GET ?org_id=UUID lista páginas de50, fecha descendente e ID descendente. next_cursor opaco vinculado a org/usuario y punto de corte temporal UTC con seis decimales; se devuelve en cursor para continuar. Es paginación de registros inmutables por fecha de solicitud, no una instantánea MVCC conservada entre transacciones: una transacción concurrente aún sin confirmar puede hacerse visible en una página posterior.
- GET ?org_id=UUID&mode=request&id=UUID recupera por ID; mode=operation recupera por operation_id para conciliar una respuesta perdida.
-200 tanto al crear como al repetir;401 sin sesión;403 sin permisos;404 ausente/no disponible fuera de Preview;409 conflictos;422 rechazo SQL de contrato;503 automation_not_ready mientras falten las RPC.
- Ante timeout/fallo incierto de POST:503 con retry_same_operation=true. Conservar ID y contenido, consultar por operation_id o repetir exactamente. No generar otro ID automáticamente. Un conflicto requiere una decisión explícita sobre una solicitud nueva.
- Una sola llamada RPC por petición, sin reintentos automáticos internos. no-store/private, plazo HTTP20s y lock_timeout SQL2s. No se envían errores internos al cliente. El DTO se valida antes de responder: organización/actor, evento, versiones textuales, hash, cursor y estado.

## SQL y seguridad

Migración generada por CLI:20261201110013_automation_stage7b_preview.sql. SHA256 exacto590d5e5fc8b4ee6351b6c2143f5c30e9f7664755ad5b858e07e70dd38d575eae. Copias proposed.sql y outputs/GEOFIELD_AUTOMATION_STAGE7B_REVIEW.sql idénticas.

Añade dos RPC SECURITY DEFINER con search_path vacío, EXECUTE exclusivo service_role; tres helpers privados invoker sin EXECUTE cliente/servicio. La elevación es necesaria para acceder al registro7A cerrado, después de verificar claims y permisos. Un bloqueo transaccional por org/operation_id serializa reintentos concurrentes; UNIQUE7A conserva la garantía de unicidad. El INSERT sigue pasando por los triggers7A y crea referencias/evento atómicamente. No altera los cuatro helpers7A ni permisos de tablas o filas existentes.

rollback.sql elimina solo las dos RPC y tres helpers nuevos, conserva solicitudes/referencias/eventos7A, y se probó con registros almacenados. No ejecutar rollback-empty7A.

## Verificación realizada

-79 comprobaciones en PostgreSQL17 local, contenedor sin red/puertos, datos sintéticos. Incluyen concurrencia idéntica y divergente, replay tras cambiar versión viva, membresías revocadas, tracker, org suspendida, fechas/formatos/versiones, cursor de segunda página, ACL reales de tres roles y reversión/reaplicación conservando solicitudes. Contenedor detenido al terminar.
-99 pruebas Vitest aprobadas:48 nuevas de automatización y51 de regresión API productividad. Se validan documentos y página emitidos por SQL real contra el handler; fixtures exclusivamente sintéticas versionadas en src/test/fixtures/automation.
-Vite build aprobado,2617 módulos; advertencias de tamaño de bundle y Browserslist antiguo. No se cambiaron dependencias.
-Antes de preparar: Preview con cero jobs/referencias/eventos7A;6 órdenes y5 avances. Hashes de fuentes93922c8f1f163bce621043652e507949 /9c75938eb945a82a6537748c476143b9; cuatro helpers7A59ff1de80cf955a94c8a1a089058d8c0. RPC7B ausentes. No se ejecutó SQL7B remoto ni piloto HTTP autenticado de creación.

Evidencia local en outputs/GEOFIELD_AUTOMATION_STAGE7B_SQL_TESTS.json y GEOFIELD_AUTOMATION_STAGE7B_API_TESTS.json. Código Preview publicado en f5cf713, Vercel success; guardas HTTP401/403/405 verificadas. Los resultados anteriores describen la preparación previa a la aplicación autorizada siguiente.

## Aplicación autorizada y verificación remota

2026-12-01: aplicado el archivo exacto autorizado, SHA256590d5e5fc8b4ee6351b6c2143f5c30e9f7664755ad5b858e07e70dd38d575eae, exclusivamente en mujwsfhkocsuuahlrssn. Historial remoto automation_stage7b_preview /20261201111634. No se modificó el SQL revisado ni sus copias.

RPC públicas ejecutables solo por service_role; tres helpers privados invoker sin EXECUTE para anon/authenticated/service_role. search_path vacío en cinco funciones; tres tablas7A conservan RLS, cero políticas y cero SELECT de esos roles.

Prueba real en transacción revertida: alta atómica, documento original al repetir, lectura por ID/operación, conflicto de contenido, conflicto de versión fuente, tracker denegado, claims incorrectos, ID ausente, campos/cursor no admitidos y49 denegaciones efectivas de tablas/helpers/RPC. Lectura vía service_role comprobada. La prueba inicial esperaba ver la fila recién creada en el listado del mismo bloque SQL; se corrigió esa expectativa porque statement_timestamp fija el corte antes de la creación. No fue necesario cambiar la migración. Paginación multipágina y concurrencia ya estaban probadas en PostgreSQL local con sentencias separadas.

Al finalizar: cero jobs/referencias/eventos;6 órdenes y5 avances. Hashes de fuentes y cuatro helpers7A idénticos al baseline. Asesores de seguridad sin cambio, incluidos hallazgos y cantidades. Evidencia GEOFIELD_AUTOMATION_STAGE7B_APPLIED.json y SQL de verificación reproducible GEOFIELD_AUTOMATION_STAGE7B_REMOTE_VERIFICATION.sql en outputs.

No se afirma piloto HTTP autenticado de escritura ni ejecución de exportaciones. La siguiente entrega7C corresponde al contrato revisable de ejecución, claim/lease, fencing, intentos limitados y conflictos de fuentes antes de ejecutar.
