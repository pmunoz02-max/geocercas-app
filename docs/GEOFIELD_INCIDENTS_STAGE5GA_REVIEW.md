# GeoField 5G-A: base cerrada de acciones correctivas

2026-11-30. Propuesta exclusivamente para Supabase Preview mujwsfhkocsuuahlrssn. SQL NO aplicado. El usuario pidió continuar el plan maestro después de 5F-D-B; se prepara esta base antes de API e interfaz.

## Alcance

Una incidencia puede tener varias acciones independientes. Cada una conserva título, descripción, responsable opcional de personal, nombre histórico al asignar, vencimiento opcional como instante UTC y zona explícita, estado y versión propia. No requiere que el responsable tenga cuenta de acceso. El responsable de una acción puede diferir del responsable general de la incidencia.

Estados: pending (pendiente), in_progress (en curso), completed (completada), cancelled (cancelada). Toda acción nace pendiente v1. Una pendiente puede iniciarse, completarse o cancelarse; una en curso puede completarse o cancelarse. Cambios de campos conservando estado requieren incremento de versión. No se retrocede de en curso a pendiente. Completar/cancelar exige explicación y fija recepción de servidor; las acciones terminales no se reabren ni editan en esta entrega. Su finalización no acredita ejecución física ni cierra la incidencia.

Vencimiento no es hora trabajada. La futura interfaz debe convertir la fecha local con zona explícita, resolver horas ambiguas/inexistentes y enviar el instante. No se añaden indicadores ni notificaciones automáticas. Los nombres originales se conservan si la persona se renombra o deja de estar vigente; una nueva asignación exige persona vigente y no desactivada de la misma organización.

## Diseño y permisos

Tres tablas nuevas: incident_corrective_actions, incident_corrective_action_events e incident_corrective_action_operations. FK compuestas mantienen organización/incidencia/acción; índices cubren consultas por incidencia, vencimientos abiertos y referencias de actores/personas. RLS activo, cero políticas y privilegios explícitamente revocados a PUBLIC, anon, authenticated y service_role. Es intencional: no hay lector/escritor habilitado todavía.

Dos funciones privadas SECURITY INVOKER con search_path vacío, sin EXECUTE ni acceso al esquema para clientes/service_role. Un trigger valida identidad, transiciones, versiones, snapshot y horas de servidor; otros impiden UPDATE/DELETE del historial y journal. No se crean RPC públicas ni se modifican funciones, filas, permisos o configuración anteriores. No hay seed ni reclasificación.

La API 5G-B deberá verificar sesión y rol owner/admin, módulo y organización, bloquear incidencia/acción/persona en orden consistente, comprobar versiones esperadas, escribir acción/evento/journal atómicamente y devolver replay idéntico por actor/org/operación. Esas garantías de autorización de escritura, auditoría atómica e idempotencia NO se presentan como implementadas por estas tablas. Sin API no debe habilitarse la interfaz. Captura offline, fotos/evidencias de acciones, reabrir terminales, formularios por incidencia e indicadores quedan fuera de 5G-A.

## Reversión

ROLLBACK_REVIEW.sql obtiene bloqueo exclusivo y rechaza si cualquiera de las tres tablas tiene datos; elimina únicamente esta base vacía. No ejecuta CASCADE ni borra historial poblado. Una reversión remota requeriría autorización separada y revisar dependencias añadidas después.

## Referencias

Se verificaron el [changelog de Supabase](https://supabase.com/changelog.md) y la documentación de [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security). La base permanece fuera del camino de migraciones automáticas, en supabase/preview-releases/incidents-stage5ga.

## Validación final

106 comprobaciones aprobadas en PostgreSQL17 local con red deshabilitada y fixtures sintéticos. Se aplicaron las migraciones reales previas de núcleo/evidencias para verificar compatibilidad; se simularon privilegios predeterminados amplios. Verificadas denegaciones reales de lectura y ausencia de SELECT/INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER para los tres roles, RLS/cero políticas, funciones privadas invoker, FK cruzadas, persona ajena/inactiva, estados iniciales, versiones, identidad inmutable, transiciones, plazo finito/zona, nota de resolución, horas de servidor, nombre histórico frente a renombrado/desactivación, bloqueo de edición/borrado terminal e historial y rollback poblado. Reversión vacía/reaplicación y hashes de datos/RPC legacy conservados. No es un piloto HTTP ni una validación física.

Inspección Preview de solo lectura: las tres tablas propuestas aún no existen; dos incidencias y gestión1/eventos2/operaciones2 conservados. Hash de incidencias da67fe7a4f2f554ff6b0ab9696777a7a y de gestión4c62de9354b0a614f870ef1b41a91568. No se aplicó SQL remoto, ni se cambió API/UI/APK/Producción. No se ejecutó build de aplicación porque no cambia código runtime.

SHA256 del SQL exacto: 5C1500C9A38EA549625214FD031A2F875FEC08B309E5D19207B78CFDD59E57DD. Archivo de revisión: GEOFIELD_INCIDENTS_STAGE5GA_REVIEW.sql. Aplicación pendiente de autorización concreta según documento maestro, líneas14–15. Siguiente entrega después de aplicar/verificar:5G-B RPC/API atómica y permisos; después5G-C interfaz/piloto.

## Aplicación autorizada y verificada

2026-11-30: SQL exacto autorizado y aplicado exclusivamente en Preview mujwsfhkocsuuahlrssn, migración20261130173619 incidents_corrective_actions_stage5ga_preview. SHA2565C1500C9A38EA549625214FD031A2F875FEC08B309E5D19207B78CFDD59E57DD. Este cierre sustituye el estado inicial de propuesta NO aplicada.

Tres tablas vacías, RLS activo/cero políticas/sin grants directos; dos funciones privadas invoker/search_path vacío sin EXECUTE de clientes/service_role.36 denegaciones reales SELECT/INSERT/UPDATE/DELETE para anon/authenticated/service_role comprobadas en transacción revertida. Hashes de incidencias, gestión y todas las funciones públicas iguales antes/después; dos incidencias conservadas. Asesores WARN idénticos; INFO RLS sin políticas62→65 esperado por tablas cerradas.106 pruebas locales previas conservadas, no equivalen a piloto HTTP. Sin API/interfaz nueva, APK ni Producción. Siguiente5G-B, API/RPC de escritura atómica, auditoría y replay. Evidencia GEOFIELD_INCIDENTS_STAGE5GA_APPLIED.json.
