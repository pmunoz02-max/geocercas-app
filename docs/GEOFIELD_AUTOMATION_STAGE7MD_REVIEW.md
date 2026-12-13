# 7M-D: origen de plantilla en el historial central

Preparación local, 2026-12-13. Complementa 7M-C: consultar el recibo original desde el historial central de informes, también por otro administrador vigente, sin depender del comando de un navegador. No habilita recuperación de operaciones ajenas ni modifica los endpoints de 7M-B/C.

Una RPC nueva de servicio, GET HTTP y sección ES/EN/FR en el detalle del informe. Autorización administrativa vigente en ambas membresías; lectura de la revisión inmutable usada al solicitar. Retirar/renombrar la plantilla o revocar al solicitante no reinterpreta ese origen. El lector debe conservar sus propios permisos. Un job existente sin vínculo devuelve explícitamente origen no registrado; job desconocido o de otra organización no encontrado. No inferir ni rellenar procedencias antiguas.

Sin tablas nuevas, escrituras, ejecución, generación, ubicación, cron o Producción. SQL exacto y publicación pendientes de autorización. Reversión elimina solo la RPC de lectura y conserva toda la historia. Autorización y commit final pendientes.

## Verificación local

29 controles PostgreSQL17.12 nativos aprobados: otro administrador, aislamiento de organización, denegación tracker/roles públicos, claim de servicio, revocación concurrente del lector, retirada/renombrado, revocación del solicitante original, ausencia explícita en solicitudes antiguas, reversión/reaplicación conservando historia y huellas de datos sin cambios. Tres respuestas SQL reales locales verificadas con el contrato JavaScript (creador, otro gestor y legado).

Pruebas JS/React, build Preview y revisión visual Chrome sintética ES/EN/FR aprobados. Inspección en contenedor angosto: versión original, formatos/parámetros guardados, hora local y mensaje de ausencia; sin llamadas remotas ni datos reales. Cantidad final de pruebas consignada en la hoja de ruta. La fecha etiquetada como recepción de la solicitud usa requested_at, separada de la fecha del vínculo.

Evidencias privadas outputs/GEOFIELD_AUTOMATION_STAGE7MD_NATIVE_TESTS.json, GEOFIELD_AUTOMATION_STAGE7MD_NATIVE_FIXTURE.json, GEOFIELD_AUTOMATION_STAGE7MD_CONTRACT_TESTS.json, GEOFIELD_AUTOMATION_STAGE7MD_TESTS.json y GEOFIELD_AUTOMATION_STAGE7MD_BUILD.log.

## Contrato y límites

La RPC read_template_operation_origin requiere servicio y autorización administrativa actual de quien lee. Usa los índices org/job existentes; retorna metadatos originales ya conservados, no el estado actual de la plantilla o del trabajador. Solo esta lectura permite a otro gestor ver la procedencia; recuperar o repetir una operación por UUID sigue limitado al solicitante en 7M-B/C. No reconstruye el contenido del informe ni concede acceso a Storage.

La lectura toma FOR SHARE en autorización y requiere transacción normal READ COMMITTED, no BEGIN READ ONLY. Función SECURITY DEFINER con search_path vacío; EXECUTE solo service_role; tabla/helpers permanecen cerrados. GET autentica y revalida al usuario antes de devolver el recibo; no acepta identidad desde el cuerpo. Consulta bajo demanda, abortos y eliminación de estado visible tras cambio de cuenta/organización/solicitud u offline.

Piloto remoto propuesto exclusivamente de lectura en Test Limite Org: abrir la solicitud 7M-C existente y comprobar v1 original pese a plantilla retirada, y una solicitud antigua sin vínculo. Sin solicitudes nuevas, ejecución, generación ni ubicación.

