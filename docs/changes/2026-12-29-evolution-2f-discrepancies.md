# Evolution 2F — Discrepancias pendientes e impacto vigente

## Decisión

**NO-GO para cerrar todavía la Fase2 como libre de discrepancias materiales.** Cinco pares explícitos presentan inconsistencias que bloquean administración. **GO para revisar una propuesta mínima de regularización descendente de una representación vigente**; cuatro pares activos requieren decisión administrativa explícita. No se ejecuta ninguna regularización.

Exclusivamente Preview `mujwsfhkocsuuahlrssn` confirmado ACTIVE_HEALTHY/host db.mujwsfhkocsuuahlrssn.supabase.co, PostgreSQL17.6. Rama preview, base04b48a2e9f0ddb2565769d0a576b6d3c40e6e198; workspace limpio al inicio. Dos consultas `BEGIN READ ONLY`, sin llamadas al escritor ni ensayos con cambios revertidos. Sin Producción/main/DEMO, commit, push o deploy.

## Evidencias reutilizadas

Inventario de tablas/puentes de DB_SCHEMA_MAP.md y pendientes2A conservados en EVOLUTION_GEOFENCE_AUTHORIZATION_CONTRACT.md: ocho mapas ausentes y discrepancia de estado, sin reparar durante2B. No se localizó un informe independiente2A en /docs; se reutilizan esas referencias persistidas y se contrasta solo su lista pendiente con datos actuales, no se repite la auditoría global.

2B: autorización/RLS y aislamiento certificados. 2C: catálogo compuesto conserva legacy sin fuente única y círculos. 2D: escritor canónico y proyección, guardas conservadoras sin reparar datos anteriores. 2E: detalle por modelo/org/actor; sin usos activos del mapa como sustituto de source. Las pruebas y pilotos de esos cierres no se repiten.

## Resultado acotado, consulta inicial 2026-12-29 02:31:59 UTC

| Pendiente | Cantidad | Impacto actual / decisión |
| --- | ---: | --- |
| Pares explícitos sin fila de mapa |8| No bloquea los consumidores vigentes: source único es suficiente y el escritor valida el mapa solo si existe. No completar por limpieza cosmética |
| Legacy sin source canónico |6| Sin referencias en asignaciones por su UUID legacy; catálogo2C conserva lectura. No hay correspondencia demostrada: no vincular ni generar canónicas automáticamente |
| Flags legacy contradictorios |6| Cinco tienen source explícito único y cuatro de ellos canónica activa; la sexta fila es legacy sin vínculo y no entra en propuesta |
| Estado efectivo legacy frente a canónica |1| Canónica inactiva y legacy efectiva activa: bloquea todas las escrituras del par con review_required |
| Fuente ausente/ajena o duplicada |0| Ninguna reparación |
| Mapa con extremos inválidos/ajenos |0| Ninguna reparación |
| Diferencia geométrica en pares explícitos |0| Solo comprobación de integridad; nunca prueba para emparejar entidades |

Los seis flags y los ocho mapas ausentes ya estaban preservados al cierre2D.2. No son una regresión funcional nueva de2E. Un par histórico comparte UUID entre modelos, pero la correspondencia queda acreditada por source explícito/org, nunca por la coincidencia de PK.

### Cinco pares que sí afectan a la administración

Todos pertenecen a organizaciones activas/no suspendidas; cada source es explícito y único y su última versión geométrica observada coincide con el estado canónico actual. Esto acredita la representación actual, no el motivo histórico de la divergencia ni la intención de reactivar.

| Canónica | Legacy explícita | Canónica / active-activa-activo legacy | Impacto |
| --- | --- | --- | --- |
|4b658f8a-9176-4029-8d6e-fa09c6fc21e8|a312146b-8258-4d6d-a644-0675eb3a507d|true / true-true-false|Estado/baja bloqueados;0 referencias de asignación |
|c40ea0ce-0091-4113-88c4-ddaaa5d31696|65e661a5-48a3-4e99-911c-dec45f969b41|true / true-true-false|Estado/baja bloqueados;4 referencias de asignación |
|14e83ef7-37cc-402a-a1dc-0090a721ad23|fc575e8e-9126-4ac3-a4c3-19dde9dcd655|true / true-true-false|Estado/baja bloqueados;1 referencia de asignación |
|e62e7026-8e37-46bd-b299-ee6d19f26431|6f4658d8-494e-452d-8458-34d669a66bed|false / true-true-false|Toda escritura bloqueada;24 referencias de asignación |
|2018c077-9df3-4e54-a313-425482eb04ec|55bf08a1-cb47-4a78-a3fe-bb03484b0289|true / true-true-false|Estado/baja bloqueados;2 referencias de asignación |

El primer par está en pruebatugeo ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a; los otros cuatro en org5b03d60f-b312-4cd0-b2bc-365a84237d79. Los conteos anteriores son referencias, **no certificación de asignaciones hoy elegibles**: incluyen periodos pasados y registros sin fechas. Los cuatro tracker_assignments del par inactivo tienen fin entre abril y mayo2026; el del par c40ea tiene fin junio2026. No se deduce una necesidad de reactivar GPS ni se cambian sus periodos.

Impacto determinado por las guardas del contrato2D: `canonical.active != legacy_effective` rechaza cualquier escritura; flags divergentes rechazan intención active/delete. El endpoint legacy de activas filtra activo=true, de modo que esos cuatro pares activos tampoco coinciden con el catálogo canónico de activas. No se invocó una escritura remota para provocar esos errores: los datos vigentes satisfacen exactamente los predicados certificados de rechazo.

Las únicas funciones públicas cuyo cuerpo consulta el mapa, fuera del escritor/readiness, son dos ensure_geofence_for_geocerca; sin EXECUTE para anon/authenticated/service_role. No se habilitan ni se ejecutan. Los consumidores vigentes2B–2E usan source/UUID/org; no hay justificación material para insertar los ocho mapas faltantes.

## Propuesta mínima y decisiones pendientes

[Propuesta SQL no implementada](../sql-proposals/EVOLUTION_2F_PROJECTION_REGULARIZATION_PROPOSAL.md).

Candidata **solo para el par inactivo e62e… / 6f465…**: bajar los tres aliases legacy a false, preservando canónica inactiva, is_deleted actual, geometrías, UUID, tenant, mapas y referencias. La autoridad canónica y su observación histórica ya están en false; no se usa geometría/nombre como identidad. La corrección sería de la representación vigente; jamás de eventos, versiones o hechos anteriores. Requiere un mecanismo explícito y auditado porque el escritor normal2D rechaza correctamente la discrepancia.

Los cuatro pares canónicamente activos quedan fuera de cualquier lote automático: poner activo=true haría visible una representación que hoy declara false; no se presume esa intención. Su administrador debe decidir expresamente el estado deseado. Una futura desactivación autorizada debe pasar por la autoridad canónica y registrar un evento nuevo, nunca cambiar los hechos anteriores. La normalización ascendente no forma parte de esta propuesta.

Los seis legacy sin correspondencia permanecen intactos, incluido el que tiene aliases divergentes. No usar nombres, geometría similar o UUID coincidente para completar relaciones. Tampoco es necesario insertar los ocho mapas para reparar el único candidato descendente.

## Alcance y verificación

Evidencias: outputs/2F_DISCREPANCIES.json y outputs/2F_IMPACT.json. Consultas reproducibles: docs/sql-proposals/EVOLUTION_2F_INSPECTION_READ_ONLY.sql. Ningún dato de negocio, estado, historial, permiso o esquema fue modificado; no se escriben before/after históricos retrospectivos. No corresponde ejecutar tests/build ni pilotos manuales: solo diagnóstico/documentación, reutilizando los cierres acreditados.

La Fase2 no se propone cerrada sin migraciones porque persisten bloqueos materiales. Próximo paso: revisar la propuesta y obtener decisiones por organización; después implementar/probar localmente únicamente el contrato aprobado. No aplicar SQL remoto ni publicar desde este diagnóstico.

## Revisión posterior solicitada: detalle y SQL puntual

[Los cinco casos por nombre y UUID](2026-12-29-evolution-2f-administrative-decisions.md). Se retira la necesidad de migración/RPC/tabla nuevas; una transacción de mantenimiento explícitamente aprobada puede reutilizar autorización2B y capacidades2D. El SQL exacto para el único par inactivo está preparado, sin ejecutar. No se elige actor automáticamente ni se incluyen los cuatro pares activos.


## Cierre posterior autorizado
Los cinco ajustes fueron autorizados y completados en una transacción. El NO-GO anterior queda sustituido por el cierre GO documentado en [cierre Fase 2](2026-12-29-evolution-2f-phase2-close.md). Se conservan aquí los resultados previos como antecedentes.
