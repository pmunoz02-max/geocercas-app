# GeoField 5G-B: RPC/API de acciones correctivas

2026-11-30. Exclusivamente rama Preview y proyecto mujwsfhkocsuuahlrssn. Base5G-A instalada; SQL5G-B NO aplicado. No hay interfaz nueva en esta entrega.

## Contrato de escritura

POST /api/incident-actions, JSON con org_id, operation_id, action="save" y data. Data exige id de acción generado por el cliente, incident_id, expected_version (0 al crear), expected_incident_version, title, description, status, responsible_id (UUID o null), due_at/due_timezone (ambos null o instante UTC ISO y zona), resolution_note y reason. No acepta actor, nombres históricos, timestamps de servidor ni campos adicionales. Título y motivo se recortan en la API; UUID se normaliza a minúsculas. Límites: título200, descripción4000, resolución4000 y motivo2000 caracteres Unicode; cuerpo64KiB. Vencimiento admite hasta6 decimales UTC Z/+00:00, fechas de calendario válidas y zona reconocida; no interpreta horas locales ambiguas.

Solo sesión web verificada de owner/admin con membresías vigentes y organización activa. Deniega tracker y runtime antes de consultar RPC; el servidor deriva el actor de la sesión. Se valida otra vez organización, rol y módulo en SQL, sin confiar en user_metadata. X-incident-actions-user permite rechazar cambios de identidad esperada. Se reutiliza la función Vercel api/auth mediante rewrite, sin nueva función serverless. Activación exclusivamente VERCEL_ENV=preview y URL exacta del proyecto autorizado.

save_incident_corrective_action autoriza, serializa por org/actor/operación y devuelve respuesta guardada si el hash de solicitud coincide. Un UUID de operación reutilizado con otro payload devuelve409. No reintenta automáticamente ni sustituye UUID. Después bloquea incidencia, acción y nueva persona en orden consistente con5F; comprueba las dos versiones esperadas. Crear exige acción pendiente v1. Edición aumenta versión propia; iniciar/completar/cancelar siguen las reglas5G-A. Completada/cancelada exige explicación y después es inmutable. Rechaza cambios sin efecto. Motivo obligatorio en cada operación.

Escritura de acción, evento before/after y journal de respuesta ocurre en la misma transacción. Un fallo de auditoría deja cero acción/journal parcial. Snapshot y horas provienen del trigger5G-A. Una nueva asignación exige persona no eliminada, vigente, activa y dentro de sus fechas en la misma organización; no requiere login. Si se conserva la persona, se mantiene el nombre histórico aunque después se renombre o desactive.

No modifica incidents.version, afectación, prioridad ni responsable general; no cierra automáticamente una incidencia. Una incidencia cerrada rechaza comandos nuevos; un replay exacto ya confirmado devuelve su respuesta original incluso tras cierre/cambio de versión, siempre que la autorización actual de escritura y el módulo sigan vigentes. Cerrar una incidencia no cancela sus acciones pendientes; las acciones quedan consultables, sin escritura en esa incidencia cerrada. La futura interfaz deberá advertir esta condición.

## Lecturas y errores

GET /api/incident-actions?org_id=...&incident_id=... lista por UUID ascendente, máximo100 y candidato101, cursor exclusivo after. mode=detail añade id y before_version opcional: acción actual e historial máximo100 por versión descendente. Cada lectura bloquea la incidencia en modo compartido durante la consulta para mantener coherencia con escrituras de esta API. Páginas distintas no constituyen una instantánea única: una acción nueva con UUID anterior al cursor puede aparecer en una actualización posterior, no se promete exportación íntegra bajo inserciones concurrentes.

mode=responsibles reutiliza list_incident_responsibles de5F con cursor after y directorio mínimo, sin duplicar SQL/directorio. Todas las lecturas requieren gestor; asignar una persona no concede acceso. Gestores pueden consultar historial con módulo desactivado, sin permitir nuevas escrituras.

La API valida scope, identidades, estados, versiones, timestamps UTC, snapshots, orden, tamaño y señales de fin de respuestas. Escritura verifica operación, versión siguiente e incidencia esperada. No-store/private, timeout25s y respuesta máxima1MB. No devuelve detalles SQL. Mapea conflictos409, permisos403, validación400/422 y espera503; funciones aún ausentes devuelven503 actions_not_ready. Una página excesiva se rechaza, no se trunca silenciosamente.

## SQL, validación y límites

Tres RPC públicas SECURITY DEFINER con search_path vacío, timezone UTC y límites de bloqueo2s/consulta15s. EXECUTE exclusivo service_role, sin grants directos a tablas, sin funciones previas sustituidas ni seeds/backfill. Son entradas privilegiadas para la API confiable, con autorización interna y validación estricta; no se exponen a anon/authenticated.

55 comprobaciones PostgreSQL17 local aislado/sin red: migraciones previas reales, roles, versión de incidencia/acción, snapshot, rechazo de cierre, replay normal/terminal/después del cierre, payload distinto, carreras reales de dos operaciones idénticas y dos ediciones distintas, rollback atómico por fallo de auditoría,105 revisiones y105 acciones paginadas100/5, lectura histórica con módulo desactivado, hashes previos y rollback/reaplicación de RPC conservando tablas pobladas. No se afirma piloto HTTP autenticado ni Android físico.

270 pruebas API/regresión aprobadas: contrato, permisos, identidad, campos forjados, límites, errores seguros, validación de respuesta y compatibilidad de5F/catálogos/captura/incidencias. Build2586 módulos aprobado; avisos existentes de Browserslist/chunks/plugins no impiden compilar. No hay cambios visuales, por lo que no se crea fixture visual nuevo.

Inspección remota solo lectura: tres RPC5G-B ausentes y tablas5G-A vacías; hashes incidents da67fe7a4f2f554ff6b0ab9696777a7a, triage4c62de9354b0a614f870ef1b41a91568 y funciones públicas ba7c89d71a1bb4da190d4d3d70b5e62f conservados. SQL exacto pendiente de autorización: SHA25646651C078A5EB010BCE8F190015DAC7F0B0001BC5C0A4F6F222BB1BA92968D90. Se mantiene fuera de migraciones automáticas en supabase/preview-releases/incidents-stage5gb.

ROLLBACK_REVIEW.sql retira únicamente las tres RPC nuevas, conserva todas las acciones, auditoría y operaciones; sin CASCADE. Después de instalar SQL autorizado deben verificarse grants/RPC/hash/advisores remotos. Piloto autenticado de escritura se realizará con interfaz5G-C; antes de SQL no habilitarla. No incluye fotos de acciones, offline/journal cliente, reapertura terminal, formularios por incidencia ni indicadores de resolución. Sin nuevos usuarios/sesiones Auth, APK, GPS, facturación ni Producción.

## Publicación y comprobación HTTP

Runtime375617ddbc2ac846142409cbdce3c1d077c05542 publicado en Preview; Vercel success confirmado. HTTP real sin credenciales: GET401 authentication_required, POST válido401 authentication_required y DELETE405 method_not_allowed. No equivale a piloto autenticado ni a aplicar RPC. Después de la comprobación, las tres RPC siguen ausentes, acciones/eventos/operaciones en cero y hashes de incidencias/triage/todas las funciones públicas idénticos. SQL NO aplicado. Evidencia GEOFIELD_INCIDENTS_STAGE5GB_PUBLICATION_RESULT.json y GEOFIELD_INCIDENTS_STAGE5GB_HTTP_RESULT.json.

## Aplicación autorizada y verificada

2026-11-30: SQL exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn, migración 20261130175456 incidents_corrective_actions_api_stage5gb_preview. SHA25646651C078A5EB010BCE8F190015DAC7F0B0001BC5C0A4F6F222BB1BA92968D90. Este cierre sustituye el estado inicial SQL NO aplicado.

Tres RPC verificadas con EXECUTE exclusivo service_role, search_path vacío, UTC, bloqueo2s y consulta15s; tablas5G-A mantienen RLS/cero políticas/sin grants directos.18 comprobaciones RPC reales dentro de transacción revertida: crear, replay idéntico, conflicto de payload y versión, iniciar/completar, lista/detalle/cursor, coherencia before/after, conteos atómicos, tracker denegado y seis denegaciones RPC de anon/authenticated. Sin nuevas sesiones Auth ni fixtures permanentes.

Conciliación posterior: acciones/eventos/operaciones en cero; dos incidencias y hashes incidents/triage/todas las funciones públicas previas intactos. Asesores de seguridad iguales antes/después, cero hallazgos nuevos. Se conservan55 comprobaciones SQL locales y270 API/regresión anteriores; no se confunden con piloto HTTP autenticado. API Preview ya publicada; interfaz/piloto5G-C pendientes. Sin APK ni Producción. Ver GEOFIELD_INCIDENTS_STAGE5GB_APPLIED.json.
