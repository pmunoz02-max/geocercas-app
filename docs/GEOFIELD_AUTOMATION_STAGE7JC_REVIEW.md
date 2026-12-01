# 7J-C — API HTTP autenticada de lectura y proyección

2026-12-01. Exclusivamente Preview mujwsfhkocsuuahlrssn. GET /api/automation-recurrences, carga lazy en el router existente. No requiere SQL nuevo ni cambia RPC7J-B. No añade interfaz, creación/activación de reglas, materialización, cron o ejecución.

Bearer verificado mediante identifyOperationsActor existente (Auth y membresía activa); exige manager owner/admin, bloquea runtime tracker y comprueba x-automation-user si se proporciona. El actor para RPC se deriva de la identidad verificada, nunca de parámetros del cliente. Las RPC vuelven a comprobar organización y ambas membresías vigentes. Fuera del entorno/project Preview exacto devuelve404. GET solamente, otros métodos405/Allow: GET. No crea DB antes de validar método, token, runtime y consulta. Respuestas no-store/private, no-cache y nosniff; errores sin mensajes internos ni tokens.

Consultas cerradas:

- org_id obligatorio. mode=list por defecto; after UUID opcional y limit1–25, default25.
- mode=detail, id UUID obligatorio; rechaza parámetros de proyección/paginación.
- mode=projection, id y from con zona explícita obligatorios; normaliza a UTC preservando microsegundos. days1–7, default7; limit1–10, default10. Mismo intervalo admitido por7J-B. Rechaza parámetros extra, arrays, actor/worker/operaciones, formatos numéricos ambiguos y URLs mayores de2048 caracteres.

Una petición hace una sola RPC de lectura/proyección, sin reintentos. Deadline total25s incluye Auth y DB; abort por timeout/desconexión. Transporte que ignore AbortSignal no mantiene abierta la respuesta ni inicia una RPC después de completar Auth tardíamente. La respuesta SQL se limita a250KB y se valida antes de devolverla: ámbito/usuario, esquema/banderas, claves exactas, reglas, versiones bigint textuales, fechas, estados, paginación/orden y cursor. Detalle exige auditoría consecutiva y última instantánea igual a la regla. Proyección exige horizonte, conteos, truncamiento, fechas locales ordenadas/no duplicadas, día semanal, tiempos UTC dentro del intervalo y vencimiento por minutos transcurridos. Se preservan banderas informativas de creador/fuente; no se interpretan como autorización de ejecución. No recalcula tzdata en JavaScript: la RPC es autoridad temporal.

237 pruebas aprobadas en tres archivos (API/contratos nuevos y regresión7I-B/7I-D-B). Fixtures JSON obtenidas de PostgreSQL local real. Incluye errores de consulta/respuesta, permisos, estados informativos bloqueados, métodos, Preview, errores DB, tamaño, timeout/abort y promesas tardías. Cinco recorridos API→RPC real contra PostgreSQL17 local sin red: lista/detalle/proyección200 y tracker/organización ajena403. Identidades sintéticas inyectadas explícitamente en esos recorridos; no es piloto HTTP autenticado remoto. Build2641 módulos aprobado, advertencias conocidas de tamaño/Browserslist.

Evidencia: outputs/GEOFIELD_AUTOMATION_STAGE7JC_TESTS.json y GEOFIELD_AUTOMATION_STAGE7JC_LOCAL_API.json. Runtime6221834701e3d0d9e845deb14507d25237507d73 publicado, Vercel success. HTTP real anónimo GET401 y POST405/Allow GET, ambos no-store/private. Preview conserva reglas/eventos0/0, solicitudes9/programaciones7/artefactos3. Evidencia final outputs/GEOFIELD_AUTOMATION_STAGE7JC_RESULT.json. Ninguna credencial o sesión de navegador extraída. UI/piloto de sesión real pertenecen a una entrega posterior.
