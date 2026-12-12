# 3K-D: API HTTP de lectura histórica por cuadrilla

Preparada localmente el 12 de diciembre de 2026, America/Guayaquil. Sin SQL nuevo ni publicación. Usa los tres RPC instalados por3K-C; no lee pertenencias actuales para sustituir historia.

GET /api/coverage, exclusivamente Preview, sesión web administrativa. Requiere actor manager por identificación existente y membresía owner/admin no revocada; vuelve a comprobar mismo actor/organización después del RPC. Las funciones SQL verifican además claim de servicio y ambas membresías administrativas. Clave de servicio solo servidor. Bloquea credenciales runtime Android. Cache-Control: no-store, private.

| mode | Parámetros adicionales | RPC |
|---|---|---|
| crew_history_setup | ninguno | read_crew_membership_history (catálogo) |
| crew_history | membership, at | read_crew_membership_history (detalle) |
| crew_context | user, at | read_user_observed_crews |
| position_crew_context | position, accuracy opcional1–1000(default50), position_hash opcional | read_gps_observed_crew_context |

Siempre org_id. Rechaza parámetros repetidos/no string y ajenos al modo, actor suministrado por cliente, UUID inválido, fechas imposibles/futuras y umbrales no canónicos. at acepta instante ISO con hasta seis decimales y offset, normaliza UTC sin perder microsegundos. UUID normalizado minúscula. position_hash conserva conflicto409 si cambia huella de la observación; no congela todas las versiones históricas ni constituye snapshot entre solicitudes.

Contratos exactos: catálogo ordenado/único, límites2.000, detalle con huella/versión/intervalo y motivo unknown coherentes; origen bigint decimal en texto. Reconstruye elegibilidad, IDs distintos de cuadrilla, contadores de desconocidos/contradicciones y estado final. Composición valida lector GPS previo, identidad/instante y snapshot común; contextos independientes sin atribución de trabajo a órdenes. Nunca entrega coordenadas dentro de estos contratos.

Plazo25s por solicitud, cancelación de petición/cierre y comprobación de señal; los modos nuevos acotan también identificación inicial/final y RPC aunque implementación ignore AbortSignal. Fetch Supabase conserva abort signal. Máximo una consulta simultánea por actor/organización y cuatro por instancia (no cuota distribuida); libera bloqueo al terminar. Resultado RPC máximo2.500.000 bytes. Las denegaciones se sanitizan:400 solicitud,401 sesión ausente,403 permiso,404 ausencia,409 huella,413 presupuesto,422 rechazo de datos SQL,429 concurrencia,503 preparación/contrato/servicio,504 plazo.

Validación:352 pruebas/8 archivos,99 nuevas, todas aprobadas. Incluye cuatro modos, validadores y estados/candidatas múltiples, microsegundos, bigint, aislamiento de identidad, revocación, calidad, huella, tamaño, tres fases de timeout, resultado tardío/bloqueo, regresiones de cobertura e historial. Cinco contratos reales guardados de3K-C pasan validadores (catálogo,dos detalles,pertenencia resuelta y composición unknown anterior a activación). Es evidencia remota previamente guardada; no prueba HTTP publicada ni muestra espacial positiva nueva. Sintaxis Node y git diff --check aprobados. Sin cambio UI/dependencias; no se requiere build de frontend para esta entrega de servidor.

Evidencias locales outputs/GEOFIELD_COVERAGE_STAGE3KD_TESTS.json y GEOFIELD_COVERAGE_STAGE3KD_CONTRACT_EVIDENCE.json. Pendiente autorización de publicación del commit de entrega, despliegue READY y piloto HTTP con sesión administrativa real en Test Limite Org, solo lectura/sin enviar ubicación. Después3K-E interfaz y mapa contextual. Sin push, cambio remoto, APK o Producción.
