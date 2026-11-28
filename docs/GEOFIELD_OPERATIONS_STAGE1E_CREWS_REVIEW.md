# Cuadrillas 1E-B — SQL para autorización

Destino exclusivo propuesto: Supabase Preview **mujwsfhkocsuuahlrssn**. SQL **no aplicado**. SHA256: **368FBDB33F8E7CC2C90D4CD689DB8440994BB6FF0B242E507CF7BA5CB7B79D06**.

## Cambios concretos

- `work_crews`: nombre único por organización, estado y versión optimista.
- `work_crew_memberships`: intervalos de pertenencia con fechas del servidor. Salir cierra un intervalo; volver crea otro. Una persona puede pertenecer a varias cuadrillas.
- `work_participant_crews`: una atribución por participante de orden, con membresía y nombre de cuadrilla conservados. El participante y sus avances existentes se reutilizan; no se copian ni multiplican.
- Dos RPC nuevas: escritura idempotente `save_operations_crew` y lectura paginada `read_operations_crews`. Amplía el CHECK de tipos de evento existente para admitir `crew` y reutiliza su auditoría y ledger de operaciones.

La instalación no activa organizaciones, no crea datos de negocio y no cambia personas, asignaciones GPS, avances, facturación o planes. No modifica las RPC anteriores ni requiere una nueva APK.

## Reglas y compatibilidad

Solo owner/admin de una organización activa y no suspendida puede usar las nuevas funciones, a través del backend con service_role. Tracker no obtiene permisos por pertenecer a una cuadrilla. Las tres tablas tienen RLS habilitada, sin políticas abiertas y sin GRANT directo para anon, authenticated o service_role. Solo las dos RPC nuevas conceden EXECUTE a service_role; helpers siguen cerrados y las funciones fijan search_path vacío. El patrón combina RLS y permisos explícitos según la [documentación de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security).

Las relaciones compuestas impiden cruces de organización. La escritura comparte el bloqueo por organización de Operations, valida versiones y registra operación y evento atómicamente. Los conflictos de negocio usan PT409 para evitar los reintentos automáticos observados con 40001. Revocación y suspensión se comprueban antes del replay.

La atribución solo puede fijarse, cambiarse o quitarse mientras la orden está en borrador. Se exige participante activo, referencias válidas y membresía vigente al vincular. Publicada la orden, queda congelada. El nombre es una instantánea tomada al vincular: renombrar o desactivar una cuadrilla, o terminar una membresía, no reclasifica trabajo anterior ni elimina al participante de la orden. Para cambiar una atribución antes de publicar se debe ejecutar expresamente otra vinculación.

Este incremento no añade participantes en bloque: vincula una cuadrilla a participantes ya existentes de la orden. Conserva el límite y las validaciones existentes de participantes. La interfaz y la integración del informe por cuadrilla se implementarán después de aplicar y verificar este SQL autorizado; aún no aparecen en la aplicación.

## Inspección y pruebas

Se inspeccionaron columnas, constraints, índices, triggers, GRANT, políticas y ACL de las tablas y funciones relacionadas en Preview. No se encontró un catálogo de cuadrillas reutilizable. Se conservan las políticas existentes de personal sin ampliarlas.

Validación en PostgreSQL 17 aislado con dependencias mínimas de 1A/1B/1C: **39 comprobaciones**, incluyendo roles, referencias cruzadas, replay, suspensión/revocación, membresías múltiples, instantánea histórica, congelación tras publicar, dos ediciones concurrentes con un solo ganador, 122 intervalos paginados y un avance contado una sola vez. Resultado en `GEOFIELD_OPERATIONS_STAGE1E_CREWS_LOCAL_RESULT.json`.

Ensayo adicional: reversión de instalación vacía aprobada; reversión con historial rechazada. Esto no sustituye las pruebas HTTP y de integración real en Supabase, pendientes de autorización. La propuesta no se ejecutó remotamente, ni siquiera como ensayo con ROLLBACK.

## Reversión y siguiente paso

Instalación transaccional con lock_timeout de 5 s y statement_timeout de 30 s. Cualquier error revierte todo. La ampliación del CHECK de eventos requiere bloqueo y validación; si no obtiene bloqueo a tiempo, aborta.

`GEOFIELD_OPERATIONS_STAGE1E_CREWS_ROLLBACK.sql` solo elimina la nueva estructura si no contiene historial y restaura el CHECK anterior. Si ya hay datos, conservarlos y retirar la integración UI/API; no borrar evidencia para forzar rollback. El script de reversión es solo revisable y no se ejecutará por autorizar la instalación.

Tras autorización del SQL exacto: aplicar únicamente en mujwsfhkocsuuahlrssn, verificar esquema y permisos, probar fixtures sintéticos aislados, luego integrar interfaz administrativa e informe sin alterar las órdenes del piloto. Producción y main quedan fuera de alcance.
