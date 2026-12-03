# 7L-F-A — Base cerrada del disparador periódico

2026-12-03, America/Guayaquil. SQL autorizado, aplicado y verificado exclusivamente en Supabase Preview mujwsfhkocsuuahlrssn. Ver cierre al final. No hay ejecutor, cron, activación ni nueva delegación.

## Entrega

Cinco tablas en el esquema nuevo operation_automation_trigger_private: control global, organizaciones admitidas, eventos de configuración, ticks terminales y posición global. Ninguna fila inicial. RLS en las cinco, sin políticas ni grants/USAGE para anon/authenticated/service_role. Seis funciones de trigger SECURITY INVOKER, search_path vacío y EXECUTE revocado a todos los roles de API. Sin nuevas funciones públicas ni cambios en helpers existentes.

La base A prohíbe enabled=true, admitted=true y ticks completed. Esas prohibiciones son intencionales: ninguna escritura de configuración puede hacer operativa una base sin ejecutor. La futura B deberá sustituirlas explícitamente después de validar el contrato; A no es una implementación de ejecución periódica.

Versiones monotónicas y timestamps de configuración generados por servidor, snapshot exacto por versión y rol PostgreSQL registrado. Ventanas nuevas hasta30min. Topes piloto almacenados de máximo2 ciclos y1 materialización; B aplicará el consumo atómico. Los campos por sí solos no consumen ni hacen cumplir presupuestos de ejecución.

Ticks terminales sin texto libre de error ni tokens: un slot UTC por minuto, códigos acotados, referencias de organización/actor/ciclo con FK, límites de cantidades y tiempos finitos. No hay estado running parcial en el journal A. Cursor global exige revisión creciente y tick nuevo de la organización correspondiente; no modifica el cursor de reglas7L-E.

Actualizaciones/borrados de historial y truncado de todas las tablas rechazados; configuración y cursor tampoco se borran. Reversión vacía toma bloqueo exclusivo y rechaza cualquier fila antes de DROP sin CASCADE. No es una estrategia de reversión que borre auditoría.

## Verificación

- **126 controles PostgreSQL17.12 aprobados**, cero fallos, contenedor local con network=none y base desechable geofield_stage7lfa_test.
- Incluyen compilación/reversión/reaplicación; activación y admisión rechazadas; límites/ventanas/versiones; auditoría exacta e inmutable; rechazo de historial falso, borrado, truncado conjunto y retroceso de cursor.
- **75 intentos DML/lectura/truncado** para los tres roles de API sobre cinco tablas rechazados. Se concedió USAGE solo dentro de cada transacción local revertida para comprobar también la denegación de tabla. Ningún grant persiste.
- Dos sesiones reales compitieron por el mismo slot: un commit y una violación única, sin doble tick.
- **4 comprobaciones de integración adicionales**: compilación sobre tablas locales de migraciones anteriores, script de verificación remota ejecutado localmente, rollback completo de la compilación y huella de funciones anteriores intacta.
- La suite principal usa dependencias mínimas sintéticas; la integración adicional compila FK/objetos sobre el esquema anterior real local. No certifica ejecución del cron, rendimiento ni adaptación de identidad del futuro runner.

Evidencia en outputs/GEOFIELD_AUTOMATION_STAGE7LFA_SQL_TESTS.json, GEOFIELD_AUTOMATION_STAGE7LFA_INTEGRATION.json y GEOFIELD_AUTOMATION_STAGE7LFA_REVIEW.json. Scripts reproducibles en supabase/preview-releases/automation-stage7lfa/.

## Lectura de preparación remota

Solo lectura el3 de diciembre17:20:58Z: esquema propuesto ausente; cero running; política14 deshabilitada sin delegado/vencimiento; solicitudes9, programaciones12, ocurrencias5, ejecuciones4. Huella de definiciones public/operation_automation_private: c5967dccf33813df24c26e320198878a. No se escribió en Preview ni se consultó Producción.

Antes de aplicar: repetir preflight del proyecto, ausencia del esquema y estado operativo; detener ante divergencia. El SQL falla si el esquema existe, no sobrescribe objetos existentes ni incluye IF NOT EXISTS para ocultar diferencias.

## Archivo exacto y siguiente puerta

outputs/GEOFIELD_AUTOMATION_STAGE7LFA_REVIEW.sql, SHA256 **b579548bf9e88b4f548abbd7b82923909219613ba8e58b06b6a9bca40abd4f23**. Es copia byte a byte de proposed.sql. La aplicación de ese archivo requiere autorización exacta conforme al plan maestro.

Después de autorizar: registrar migración usando la CLI, aplicar solo en Preview, ejecutar remote-readonly-checks.sql y comprobar objetos cerrados/vacíos, huellas previas y datos conservados. No instalar job ni conceder permisos de ejecución. La reversión disponible solo admite base completamente vacía.

Siguiente7L-F-B: ejecutor transaccional, presupuestos y recuperación/deduplicación, aún sin cron. Más adelante lectura/UI compatible, instalación inicialmente inactiva y piloto con autorización temporal separada.

## Cierre de aplicación

2026-12-03 — 7L-F-A exacta autorizada/aplicada exclusivamente en Preview, migración20261203172513_automation_stage7lfa_preview.sql, SHA256b579548bf9e88b4f548abbd7b82923909219613ba8e58b06b6a9bca40abd4f23. Cinco tablas privadas vacías, seis helpers invoker cerrados y cero grants de API verificados;75 intentos remotos reales denegados y prueba de auditoría/activación bloqueada revertidos completamente. Política14 deshabilitada sin delegado y cero running; solicitudes9/programaciones12/ocurrencias5/ejecuciones4, hashes previos de datos y funciones intactos. Cinco INFO RLS sin políticas intencionales para tablas internas cerradas.130 controles locales conservados. Sin ejecutor, cron ni Producción. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7LFA_APPLIED.json. Siguiente7L-F-B: ejecutor transaccional y límites sin instalar cron.

Los cinco avisos INFO son esperados: no añadir políticas para silenciarlos. Referencia: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy.
