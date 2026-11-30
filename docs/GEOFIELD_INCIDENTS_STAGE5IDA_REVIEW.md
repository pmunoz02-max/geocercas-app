# 5I-D-A: base cerrada de respuestas versionadas por incidencia

Propuesta del 30 de noviembre de 2026. Exclusivamente Supabase Preview `mujwsfhkocsuuahlrssn`. SQL preparado, NO aplicado. Requiere autorización del archivo exacto `outputs/GEOFIELD_INCIDENTS_STAGE5IDA_REVIEW.sql`. SHA256 `85832d578757d97993efa545e6eb694a90152d93da2e98ece84d9d80aa382257`.

## Resultado previsto

Una tabla nueva `incident_form_responses`, separada de las respuestas de órdenes de trabajo. Cada respuesta conserva incidencia/revisión, vínculo/revisión, formulario/versión/hash, actor, UUID de operación, respuestas JSON y hash de respuestas, hora declarada de captura y recepción del servidor. Se reutilizan las definiciones publicadas existentes sin duplicarlas ni modificar los formularios de órdenes.

No se crea una asignación permanente por incidencia: cada respuesta congela la configuración utilizada al aceptarla. Así, si cambia el vínculo, una respuesta posterior podrá usar otra versión mientras las anteriores siguen referenciando la original. No hay cambios ni reclasificación de incidencias anteriores.

## Reglas de integridad

Las claves compuestas impiden cruzar organizaciones entre incidencia, vínculo y versión. Solo se admiten incidencias con clasificación del catálogo y estado distinto de cerrado, con revisión esperada exacta. No se rellenan automáticamente clasificaciones de incidencias legacy.

Se resuelve el vínculo activo vigente de la clasificación: subcategoría exacta tiene precedencia sobre categoría raíz; la raíz sirve de alternativa si no hay vínculo específico activo. Si un vínculo específico activo apunta a un formulario inactivo o una versión retirada, se rechaza la captura: no se cambia silenciosamente a otro formulario. Se exige categoría/subcategoría vigentes y formulario activo con versión publicada. Un cambio de revisión o hash obliga a refrescar el contexto.

El trigger deriva snapshots de vínculo y clasificación histórica, número de versión, hash JSONB de respuestas y recepción del servidor; ignora valores falsificados de esos campos. La clasificación histórica proviene del snapshot original de la incidencia, por lo que renombrar el catálogo no cambia las etiquetas ya capturadas. La hora declarada se conserva por separado y debe ser finita; no acredita horas trabajadas ni prueba el instante físico de captura.

Se bloquean las filas relacionadas y se reutilizan los bloqueos de catálogo/ámbito de5B/5I-B al insertar. El UUID de operación es único por organización/actor; esto impide duplicar sobres, pero NO implementa aún un replay idempotente de API. Las respuestas no admiten UPDATE ni DELETE; una corrección necesitará un mecanismo explícito posterior, sin sobreescritura silenciosa.

Índices para lectura por incidencia/recepción/UUID, vínculo, versión y actor. RLS habilitado, cero políticas y todos los privilegios directos revocados a PUBLIC, anon, authenticated y service_role. Trigger invoker en esquema privado, search_path vacío, ejecución revocada. No se añade ninguna RPC pública ni SECURITY DEFINER. Se siguen las [reglas de RLS y acceso de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Límite de esta entrega

Esta base NO habilita la captura. El trigger valida integridad y tamaño del objeto JSON (64KiB), pero NO interpreta tipos, preguntas obligatorias, condiciones o límites de cada definición. Una futura API deberá reutilizar el motor existente de validación de formularios, autorizar sesión/actor/organización/módulo y acceso a la incidencia, validar la hora declarada, y comprobar replay antes de evaluar el catálogo vigente. Sin esa API no se concede acceso a clientes o servicio.

No hay interfaz de respuestas, fotos, Storage, offline, Android, reportes ni creación de avances de trabajo en esta etapa. La configuración5I-C continúa operativa. No se modifican RPC, tablas o filas anteriores.

## Validación y conservación

68 comprobaciones locales PostgreSQL17 aislado con `--network none`, datos sintéticos y prerrequisitos reales aprobadas. Incluyen privilegios aun con defaults amplios, referencias entre organizaciones, clasificación requerida, incidencia cerrada/revisión, precedencia de subcategoría y alternativa raíz, hashes/snapshots del servidor, tamaño y tiempos finitos, historial ante renombrado/desactivación/cambio de versión, unicidad concurrente, inmutabilidad, rollback y conservación de incidencias/RPC previas. Evidencia `GEOFIELD_INCIDENTS_STAGE5IDA_TEST_RESULT.json`.

Preview inspeccionado solo lectura: tabla propuesta ausente; incidencias2, respuestas de órdenes8, vínculos1/eventos3/operaciones3. Hash incidencias `da67fe7a4f2f554ff6b0ab9696777a7a`, respuestas de órdenes `310c4eab207d372e7b68e4fbe6337482`, vínculos `711aa645e816493c7e5f19cfd0df7704`, funciones públicas `eeb6372d9d927f4eb50361999de1194c`.

Rollback revisable: bloqueo exclusivo y rechazo si existe cualquier respuesta. Conserva la configuración5I-A/5I-B y todas las tablas anteriores. Propuesta fuera de `supabase/migrations`, sin aplicación automática. Siguiente entrega:5I-D-B, API de captura con permisos, validación e idempotencia; después interfaz/piloto. Fase5 sigue parcial. Producción sin cambios.

2026-11-30 - SQL5I-D-A exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migracion20261130201130. SHA256 85832d578757d97993efa545e6eb694a90152d93da2e98ece84d9d80aa382257. Tabla de respuestas vacia con RLS/cero politicas, siete indices, cuatro FKs y trigger privado invoker/search_path vacio verificados.21 privilegios y ejecucion del trigger denegados; seis intentos reales de lectura/insercion anon/authenticated/service_role rechazados sin filas nuevas.2 incidencias/8 respuestas de orden/1 vinculo/3 eventos/3 operaciones y hashes incidents/order_responses/bindings/funciones publicas intactos. Cero advertencias nuevas; un INFO esperado de RLS sin politicas para tabla cerrada.68 comprobaciones locales previas conservadas. Captura aun no habilitada; siguiente5I-D-B API con validacion de preguntas/permisos/idempotencia. Sin APK ni Produccion. Evidencia GEOFIELD_INCIDENTS_STAGE5IDA_APPLIED.json.
