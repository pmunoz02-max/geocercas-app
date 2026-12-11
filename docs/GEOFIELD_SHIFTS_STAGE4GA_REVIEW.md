# 4G-A — Base cerrada de revisión administrativa

Preparada localmente el 10 de diciembre de 2026. SQL NO aplicado en Preview. Alcance siguiente: API4G-B y UI4G-C después de autorizar/verificar esta fundación.

## Semántica

Cada revisión es un evento inmutable de una jornada publicada o cancelada. Decisiones: accepted_declaration (aceptar la declaración recibida, no certificar asistencia), needs_clarification (solicitar aclaración), not_accepted (no aceptar la declaración) y reopened (reabrir revisión). Todas exigen motivo de1–1000 caracteres. Reabrir exige revisión anterior. Aceptar requiere al menos un recibo; no exige par completo ni autoriza inferir horas trabajadas. Los avisos del informe4F son informativos y no se convierten automáticamente en decisiones.

No se editan ni eliminan fichajes, horarios publicados o revisiones anteriores. No hay conceptos de nómina, remuneración, sanción o ausencia automática. No se usan GPS, velocidad, geocerca ni condición de peatón/vehículo para decidir asistencia. El flujo seguirá siendo administrativo explícito por owner/admin, sujeto a membresía actual y módulo habilitado.

## Persistencia y seguridad

Nueva tabla operation_shift_reviews, RLS activa sin políticas ni privilegios directos para PUBLIC/anon/authenticated/service_role. Sin RPC ni API nueva. Dos triggers invoker privados con search_path vacío y sin EXECUTE cliente/service_role. Acceso futuro únicamente por RPC mínima con actor derivado del servidor; nunca con actor libre enviado por el cliente.

Trigger de inserción reutiliza authorize existente, bloquea la misma fila de jornada que las capturas y asigna revisión secuencial/antecesor/fecha de recepción. Congela estado/versión de plan, contexto publicado y recibos existentes con UUID, hash y tiempos. Excluye coordenadas/precisión del snapshot de recibos. Calcula SHA256 de fuente y de decisión; sobrescribe campos de autoridad inyectados. La cadena se serializa por jornada. FKs compuestas RESTRICT impiden atribuir antecedentes a otra organización/jornada o borrar referencias.

Un recibo posterior no modifica una revisión previa: API4G-B deberá comparar fuente actual y fuente revisada y señalar revisión desactualizada. Esta fundación NO ofrece todavía recuperación/replay HTTP ni conflictos de expected_revision/expected_source_sha256: serán obligatorios en4G-B antes de habilitar escritura pública. UUID de operación único por organización prepara la idempotencia, pero por sí solo no la implementa.

La tabla conserva el historial completo, con índice por organización/jornada/revisión e índice de recepción para lectura futura paginada. Inmutabilidad de aplicación, no protección frente al propietario de infraestructura que cambie DDL. Reversión separada sin CASCADE, solo con tabla vacía; con historial falla y requiere diseño conservador.

## Validación

45 controles PostgreSQL locales aprobados en base desechable con red none. Dependencias mínimas sintéticas, authorize existente real y base de capturas4EA real: motivos/decisiones inválidos, fuente congelada, versión de recibo preservada al cancelar plan, cambio de fuente al llegar recibo, secuencia/antecesor/recepción impuestas, campos falsificados, denegaciones tracker/otra organización/membresía revocada/gestor inactivo/módulo apagado,15 accesos directos denegados, RLS sin políticas, UPDATE/DELETE/TRUNCATE rechazados, UUID duplicado, dos inserciones concurrentes serializadas y reversión vacía/reaplicación/rechazo con historial. No equivalen a piloto autenticado remoto.

Preflight remoto solo lectura: cuatro jornadas y cuatro recibos; tabla nueva ausente. No se hicieron cambios remotos ni despliegue, ni se actualizaron APK/GPS. Referencias oficiales consultadas: https://supabase.com/docs/guides/database/postgres/row-level-security.md y https://supabase.com/changelog.md; no cambio pertinente de SDK aplicado.

## Autorización pendiente

Archivo exacto outputs/GEOFIELD_SHIFTS_STAGE4GA_REVIEW.sql.
SHA256: b26166bf4ffed1e259b1d5dac38e1f38b99c8c4fb9657cdaedce15d90ad83d6e
Exclusivamente Supabase Preview mujwsfhkocsuuahlrssn. No habilita revisiones reales hasta entregar API/UI y piloto posteriores. El archivo de reversión requiere autorización independiente si se necesitara.
