# 3J-B: API autenticada de atribución histórica paginada

Preparada el 11 de diciembre de 2026, America/Guayaquil. Reutiliza exclusivamente la RPC3J-A ya aplicada/autorizada en Supabase Preview mujwsfhkocsuuahlrssn. Sin SQL nuevo, interfaz, publicación, APK ni Producción.

## HTTP

GET /api/coverage?org_id=<uuid>&mode=attribution_page&user=<uuid>&from=<ISO-UTC-ms>&to=<ISO-UTC-ms>&accuracy=50&limit=10[&cursor=<token>]. from/to canónicos con milisegundos/Z, intervalo semiabierto máximo24h y fin no futuro; UUID normalizados, precisión entera canónica1–1000, límite1–10. Parámetros cerrados; no se admiten cursor/límite en modos anteriores, ni p_cutoff/before_at/actor suministrados por el cliente. route, si existe por el enrutador, debe ser coverage. No invoca análisis ni aplica filtros actuales a la historia.

Bearer web administrativo, identidad derivada por servidor, doble membresía vigente mediante identifyCoverageActor y rechazo de x-tracker-runtime. Antes de responder vuelve a identificar permisos y el mismo actor. El SQL también verifica acceso. El modo nuevo realiza una RPC por página, sin acceso directo a tablas, acumulación automática ni reintentos. Respuesta exacta3J-A validada, más next_cursor firmado o null; next conserva el puntero informativo crudo del SQL, pero no es aceptado como continuación HTTP.

## Cursor y consistencia

HMAC-SHA256 con dominio exclusivo y subclave derivada de SUPABASE_SERVICE_ROLE_KEY existente solo en servidor. Sin nueva variable ni secreto en clientes. El token no está cifrado: contiene UUID de cuenta/org/persona, intervalo, calidad, límite, corte y puntero; no coordenadas. Cambiar secreto invalida los cursores y exige iniciar consulta nueva explícita.

Caduca quince minutos después de la primera página. Continuar NO extiende la caducidad. Firma/base64url canónicos, forma cerrada, versión, UUID, tiempo/cursor dentro del intervalo y coincidencia exacta de actor/org/persona/from/to/precisión/límite. Conserva microsegundos originales del corte/puntero. Pequeña tolerancia de reloj entre servidores de5s en emisión/corte; no se extiende la expiración. Tamper, cambio de filtros, otro actor, vencimiento y rotación producen400 sanitizado sin RPC ni sustitución automática. No funciona como autorización: se comprueban permisos de nuevo.

Validador compartido comprueba contrato completo, versión/política, identidad/ventana/calidad/límite, corte conservado, orden descendente por tiempo con microsegundos y UUID, duplicados, recepción anterior al corte, snapshot compartido de cada diagnóstico, todas las invariantes3I-A, conteos exactos por estado y puntero igual al último elemento. Primera página debe usar corte igual a snapshot; siguientes conservan el corte original. Datos inesperados o resultados parciales no se publican. Cinco estados explícitos, sin contar unknown/excluded como trabajo.

Cada página es consistente en su sentencia. El corte de recepción no congela filas, historias o permisos entre páginas; NO se promete snapshot transversal ni total íntegro inmutable. No agregación por cuadrilla actual, horas, hectáreas o actividad certificada.

## Límites y errores

Cache-Control:no-store, private en todas las respuestas. Plazo total25s, AbortController y espera acotada tanto de identificación inicial/final como RPC: termina con504 aun si una dependencia ignora abort y nunca resuelve. Desconexión cancela, libera bloqueo y descarta datos tardíos. Un actor/org por proceso (org normalizada), cuatro consultas Coverage simultáneas por proceso; no es un limitador distribuido. El cliente Supabase de servidor propaga signal a fetch real; no garantiza cancelación inmediata del trabajo SQL remoto. Lector3J-A conserva sus propios límites.

400 consulta/cursor inválidos;401 sin sesión;403 rol/runtime/permisos;404 fuera de Preview;405 método;413 tamaño;422 rechazo de parámetros SQL;429 concurrencia;503 contrato/migración/fuente/configuración no disponible;504 plazo/cancelación. Nunca devuelve texto SQL ni credenciales. Clave ausente impide leer la página y devuelve503.

## Validación y siguiente puerta

338 pruebas distintas en9 archivos aprobadas (120 nuevas). Resultados consolidados en outputs/GEOFIELD_COVERAGE_STAGE3JB_RESULT.json. Pruebas de contrato, HMAC, vencimiento/scope, paginación, permisos/revocación, plazos incluso dependencias colgadas, desconexión, concurrencia, errores y regresión Coverage. Recorrido HTTP→PostgreSQL17.5 WASM con lectores reales/operador espacial sintético: once escenarios verifican cinco filas sin duplicados, corte conservado, exclusiones, página vacía, scope rechazado antes de SQL, rechazo nativo por org/permisos y recuperación. Identidad HTTP inyectada en pruebas locales, no sesión real. Cuatro páginas nativas guardadas de la verificación3J-A pasan también el nuevo validador. Compilación2719 módulos aprobada. Sin cambios de dependencias.

Publicación del commit exacto a preview pendiente de autorización. Después piloto con sesión administrativa real exclusivamente Test Limite Org: primera/segunda página, calidad1m, cursor alterado/otro filtro, petición anónima y no-store, sin escrituras de negocio ni ubicación nueva. Sus puntos siguen anteriores a la base histórica; unknown esperado, no prueba positiva resolved. Interfaz3J-C posterior.
