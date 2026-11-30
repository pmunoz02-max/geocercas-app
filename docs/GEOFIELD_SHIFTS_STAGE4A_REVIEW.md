# Fase 4A — base cerrada de jornadas planificadas

Fecha local: 2026-11-29. Destino exclusivamente Supabase Preview mujwsfhkocsuuahlrssn. APLICADA con autorización explícita: 20261130014021. SHA256 6AFD029A84FC7BB16866E12578FCE616E7F4C2584863B3F6B9C9D7D7AE5B0D5F.

## Estado y evidencia

El usuario confirmó el piloto 3C: cuadrícula, huella y resoluciones. Se cierra ese alcance visual en Preview; no se declara resuelta la atribución GPS histórica por cuadrilla/labor, la geometría histórica inmutable ni toda la Fase 3 futura.

Revisión viva del proyecto Preview: ACTIVE_HEALTHY, PostgreSQL17.6.1.063. Metadatos y conteos únicamente, sin escrituras ni lectura de registros personales. Tabla asistencias sin org_id, con inserted_at/updated_at y usuario/fecha/entrada/salida; su helper attendance.js filtra e inserta org_id, y el servicio asistencia.js consulta created_at inexistente. La página Asistencia.jsx llama al helper sin organización. Estos archivos no se modifican ni se conectan a jornadas nuevas en 4A. AttendancePanel muestra posiciones GPS; no certifica asistencia.

Existen también attendances, attendance_events y geofence_events. attendance_events y geofence_events no tienen org_id; attendances sí lo tiene. En la consulta, las cuatro tablas tenían cero registros; se confirmó el mismo conteo al terminar. No se presume que esas tablas representen todo el historial GPS ni que no haya datos en otras fuentes. Las políticas de attendances/geofence_events incluyen permisos amplios de lectura/inserción; se registran sin extenderlos al nuevo módulo ni certificar acceso HTTP efectivo, que depende además de grants. La nueva base no consume estas tablas como evidencia validada.

Asesores remotos: INFO RLS sin políticas 51; WARN search_path 85, extensiones public 3, definer ejecutable anon 286/authenticated 293, protección contraseñas 1. Sin cambios remotos y sin afirmar una auditoría limpia. Referencias de remediación: https://supabase.com/docs/guides/database/database-linter y https://supabase.com/docs/guides/database/postgres/row-level-security .

## Entrega exacta

Una tabla public.operation_shift_plans: organización, persona, orden opcional, título, zona, inicio/fin planificados, descanso planificado, tolerancia, estado, versión, autor y fechas de registro. Reutiliza organizations/personal/work_orders con claves compuestas ya existentes; no altera catálogos ni recrea actividades. FK de autor auth.users. Elimina referencias cruzadas de organización por constraints. Las referencias RESTRICT impedirán borrar personas/órdenes/organizaciones/autor referenciados una vez haya datos: conservación histórica intencional, sin CASCADE.

Zona horaria explícita validada con pg_timezone_names por trigger SECURITY INVOKER, search_path vacío, en schema privado nuevo sin USAGE/EXECUTE cliente. Solo UTC o nombres de zona con /; no abreviaturas ambiguas. Instantes timestamptz finitos, duración 1 min–36 h, descanso entero 0–720 min inferior a duración, tolerancia 0–180 min, título 1–160 caracteres, versión positiva. Turnos nocturnos soportados por instantes, no por restar etiquetas horarias. timestamptz conserva instantes, no la zona original; se guarda time_zone aparte. Referencia: https://www.postgresql.org/docs/17/datatype-datetime.html .

RLS activo, sin políticas y revocación de todos los privilegios PUBLIC/anon/authenticated/service_role. No RPC, API, activaciones por organización, seed, backfill, UI ni APK. No se añaden triggers a tablas existentes. No se modifica el pipeline GPS, Operations, formularios, precios ni Producción.

Contrato puro lib/shift-plans.js valida creación con campos permitidos, UUIDs, UTC canónico y zona explícita; no acepta actor/estado/aprobación/horas trabajadas enviados por cliente. El resumen es exclusivamente horario planificado bruto/descanso/neto. No convierte GPS o sesiones Operations en asistencia ni horas trabajadas. No se publica ninguna métrica de ausencias, retrasos o nómina.

## Puertas antes de habilitar escritores (4B)

Actor del servidor y membresías activas, aislamiento organizacional, idempotencia, control versionado y auditoría atómica; no autorizar por metadata editable. Bloqueo por persona para comprobar solapamientos de jornadas publicadas y modificaciones concurrentes. La tabla cerrada por sí sola no evita solapamientos ni implementa transiciones de estado. Publicación debe validar persona vigente, identidad aplicable y que sea participante de la orden cuando corresponda; las FKs actuales solo garantizan pertenencia estructural a organización. Deben congelarse contexto de persona/orden/zona y revisión histórica antes de publicar; no atribuir cuadrillas por membresía actual.

Capturas manuales futuras: UUID estable, hora declarada separada de recepción, cola durable, revocación y reintentos; revisión administrativa separada e historial inmutable. Falta de señal nunca marca ausencia automática. Entrada sin salida o salida sin entrada quedan incompletas. Correcciones con motivo y versiones, no sobrescritura silenciosa. Locales ambiguos/no existentes por DST requieren offset explícito; servidor y base serán autoridad de zona/tzdata.

4C: interfaz y piloto físico online/offline con ES/EN/FR, zonas, nocturnos, correcciones y conciliación. 4D: clasificación GPS como estimaciones con umbrales/confianza, desconocidos y huecos; sin equiparar estático a inactividad laboral ni prometer caminar/rondar/vehículo sin validación de campo.

## Pruebas y reversión

42 comprobaciones SQL locales PostgreSQL17 con fixtures mínimos: compilación, RLS/grants, definer/search_path, referencias cruzadas, UTC/nocturnos, límites, zonas, actualización y reversión. Contenedor retirado. No equivalen a integración con todos los triggers remotos. 36 pruebas de código/contrato y cuadrícula aprobadas; build Preview configurado correcto. No hay nueva pantalla que requiera piloto visual 4A.

ROLLBACK_EMPTY_ONLY.sql toma bloqueo exclusivo y rechaza si existen filas. Sin CASCADE; si aparecen datos o dependencias nuevas se diseña reversión conservadora. No aplicar este rollback sin revisión específica. Propuesta generada con supabase migration new y guardada en preview-releases, fuera del conjunto de migraciones ejecutables automáticamente. No se ejecutó db push ni apply_migration remoto.

SQL concreto autorizado, aplicado y verificado solo en Preview. Siguiente: 4B API de jornadas con publicación/auditoría y control de conflictos; no iniciada por esta aplicación.

2026-11-29 — SQL 4A exacto autorizado y aplicado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn: operations_shifts_foundation_stage4a_preview / 20261130014021. Hash 6AFD029A84FC7BB16866E12578FCE616E7F4C2584863B3F6B9C9D7D7AE5B0D5F. Tabla vacía, RLS activo/cero políticas, cliente y service_role sin privilegios; tres lecturas reales rechazadas con 42501. Trigger invoker privado con search_path vacío, restricciones e índices verificados. Conteos conservados: cuatro fuentes asistencia/eventos en cero y posiciones GPS 26.644. Asesores WARN sin cambios; INFO RLS sin políticas 51→52 por la nueva tabla cerrada intencionalmente. Sin UI/API nueva, APK ni Producción. 4A validada para fundación; siguiente 4B, no iniciada en este cierre. Evidencia GEOFIELD_SHIFTS_STAGE4A_APPLIED.json.
