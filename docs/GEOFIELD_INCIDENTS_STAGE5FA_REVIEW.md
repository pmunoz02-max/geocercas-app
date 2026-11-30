# Incidencias 5F-A: prioridad y responsable

2026-11-30. SQL autorizado y aplicado exclusivamente en Supabase Preview `mujwsfhkocsuuahlrssn` como migracion `20261130163004`. La preparacion previa se conserva como referencia. SHA256 exacto del SQL: `B4CB71092E26F97BC325EADBF316115D6EE66E7F25782B14E6424E0CE1A1E98B`.

## Comportamiento previsto

- Prioridad de gestión: `unassigned`, `low`, `normal`, `high`, `urgent` (Sin definir, Baja, Normal, Alta, Urgente). Independiente de `severity`; no se deduce de velocidad, GPS ni afectación.
- Responsable opcional: una ficha de `personal` de la misma organización, vigente, no eliminada, sin indicadores de inactividad y dentro de su intervalo de fechas. Puede ser personal sin cuenta de acceso. Las fechas de vigencia se comprueban según fecha UTC del servidor.
- Se conserva la etiqueta de nombre/apellido que tenía la persona al asignarla; sin correo, teléfono, documento ni credenciales. Cambiar nombre o desactivar a la persona posteriormente no reescribe el historial ni la desasigna automáticamente.
- Cambiar solo prioridad mantiene la asignación histórica aunque la persona haya dejado de estar vigente. Cambiar a otra persona exige elegibilidad vigente. Se permite quitar responsable y volver a Sin definir de forma explícita y auditada.
- Asignar responsable no modifica el autor ni concede acceso adicional. Un tracker sigue leyendo solamente sus incidencias; no puede administrar prioridad/responsable ni consultar el directorio de responsables.
- Incidencias existentes sin fila de gestión se presentan como Sin definir/sin responsable, versión 0. No hay backfill ni cambios en registros existentes.

## SQL y permisos

Tres tablas aditivas: `incident_triage`, `incident_triage_events`, `incident_triage_operations`. Todas con RLS habilitado, sin políticas públicas y sin acceso directo de PUBLIC, anon, authenticated o service_role. Referencias compuestas org/incidencia y org/personal impiden referencias cruzadas. Índices para organización, prioridad, responsable y claves foráneas. Auditoría y journal rechazan UPDATE/DELETE mediante triggers invoker; esto no pretende impedir administración deliberada por un superusuario.

Tres RPC disponibles únicamente para `service_role`, con `search_path` vacío y límites de bloqueo/ejecución:

- `save_incident_triage`: propietario/administrador vigente en ambos modelos de membresía, organización activa/no suspendida y módulo habilitado. Motivo obligatorio hasta 2.000 caracteres. La API futura deberá obtener actor desde sesión verificada, no desde el cuerpo ni desde identidad proporcionada por el cliente; runtime tracker no administrará.
- `read_incident_triage`: solo administrador de la organización o autor permitido por las reglas existentes; puede consultar historia con módulo apagado e incidencia cerrada. Historial por versión descendente, 100 por página, cursor exclusivo y señal `has_more`.
- `list_incident_responsibles`: solo propietario/administrador. Directorio vigente con ID/nombre/apellido, 100 por página y cursor UUID exclusivo. No implica permiso para leer incidencias.

La versión de gestión es independiente de `incidents.version`. Cada escritura exige ambas versiones esperadas, bloquea la fila de incidencia y rechaza incidencias cerradas. Esto permite convivir con las API legacy sin modificar sus contratos. Prioridad, responsable, auditoría y respuesta idempotente se guardan en una transacción. Misma operación/cuenta/organización y payload JSONB devuelve respuesta original antes de revisar la vigencia actual del responsable; intención diferente exige otro UUID. Conflictos de negocio usan PT409, evitando reintentos automáticos de serialización por PostgREST. El contrato de errores HTTP y la interfaz corresponden a 5F-B/5F-C.

## Verificación y límites

87 comprobaciones en PostgreSQL 17 aislado, contenedor sin red y datos sintéticos. Usa las migraciones reales de incidencias y catálogo como base. Incluye cierre de permisos aun con grants por defecto amplios; membresías revocadas/inactivas; tracker/organización ajena; elegibilidad; nombres históricos; responsable sin login; quitar asignación; módulo apagado; incidencia cerrada; payloads inválidos; concurrencia entre gestores, reenvíos idénticos y cambio legacy de versión; 105 eventos con paginación; directorio con más de 100 personas; no duplicación ni cambios en datos/RPC anteriores. Reversión vacía y reaplicación probadas.

Inspección remota SOLO LECTURA: proyecto Preview ACTIVE_HEALTHY, dos incidencias, tres eventos legacy, una selección de catálogo, nueva tabla ausente. Hash de incidencias `da67fe7a4f2f554ff6b0ab9696777a7a`; settings `4414ebbf42467ec9e970265d52e75261`. Asesores consultados para registrar el estado preexistente; no certifican un esquema propuesto que aún no está aplicado. No se hicieron escrituras remotas ni se consultó Producción.

El archivo de reversión se niega si existe cualquier estado, evento u operación de gestión. No borra datos ni usa CASCADE. Es una propuesta separada, sin autorización para ejecutarla.

Esta entrega prepara SQL/RPC y pruebas. Aún no publica el endpoint ni la interfaz. Tras autorización del archivo exacto: aplicar/verificar únicamente Preview; después 5F-B API de sesión/permisos y 5F-C interfaz/filtros/CSV/piloto autenticado. Sin cambios en APK, GPS, Auth, billing ni Producción. Fase 5 permanece parcial.

Referencias técnicas consultadas: [funciones y privilegios de Supabase](https://supabase.com/docs/guides/database/functions), [changelog de Supabase](https://supabase.com/changelog).

## Aplicacion autorizada y verificacion remota

2026-11-30: archivo exacto autorizado, SHA256 B4CB71092E26F97BC325EADBF316115D6EE66E7F25782B14E6424E0CE1A1E98B. Migracion incidents_triage_stage5fa_preview / 20261130163004 aplicada correctamente. Tres tablas RLS, cero politicas abiertas y cero permisos SELECT/INSERT/UPDATE/DELETE/TRUNCATE directos para anon, authenticated o service_role. Tres RPC con search_path cerrado y ejecucion solo para service_role.

Las dos incidencias existentes se consultaron con propietario vigente: prioridad unassigned, sin responsable, version0 y auditoria vacia. Directorio limitado a ID/nombre/apellido; actor no autorizado rechazado. Sin escritura de gestion ni fixtures remotos: tablas de estado, eventos y operaciones siguen vacias. Se mantienen dos incidencias, tres eventos previos y una seleccion de catalogo. Hashes de incidencias/settings y de seis RPC previas sin cambios. Asesores seguridad: seis hallazgos preexistentes antes/despues, ninguna advertencia nueva. Las pruebas de mutacion y concurrencia siguen respaldadas por las 87 comprobaciones locales, no por un piloto HTTP o interfaz ya desplegados.

Resultado: base SQL/RPC 5F-A aplicada y verificada. Pendientes 5F-B API y 5F-C interfaz/piloto; sin APK, Auth nuevo ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5FA_APPLIED.json.
