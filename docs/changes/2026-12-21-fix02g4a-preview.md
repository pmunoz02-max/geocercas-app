# FIX-02G.4A — lectura de reconciliación Operations (Preview)

ID: GEO-2026-12-21-fix02g4a. Objetivo: inspeccionar solicitudes históricas y referencias sin reenviarlas ni modificar datos. Autorización del usuario: preparar migración independiente, validación, rollback y pruebas locales; prohibida ejecución remota, API/UI/IndexedDB, commit, push y deploy.

## Resultado por entorno

| Entorno | Implementación | Pruebas | Publicación |
|---|---|---|---|
| Local | Completada, nueva RPC y tres helpers privados | Superadas: 127/127 comprobaciones SQL nativas; PostgreSQL 17.11 | No realizada |
| Supabase Preview mujwsfhkocsuuahlrssn | SQL preparado, no aplicado | No ejecutadas remotamente | No realizada |
| Producción | No aplica; sin acceso ni cambios | No ejecutadas | No realizada |

GO local para revisión del archivo exacto. NO implica aplicación ni validación HTTP en Preview. La siguiente puerta es autorizar específicamente la instalación en Preview; API/transportes/UI/reconciliación aplicada a la cola continúan fuera de esta etapa.

## Archivos entregados

- Instalación: `supabase/migrations/20261221053000_operations_reconciliation_fix02g4a_preview.sql`.
- Validación de catálogo de solo lectura: `supabase/verification/operations_reconciliation_fix02g4a/validate.sql`.
- Reversión exacta sin CASCADE: `supabase/verification/operations_reconciliation_fix02g4a/rollback.sql`.
- Ensayo reproducible: `supabase/verification/operations_reconciliation_fix02g4a/run-local.py`.
- Resultados y contrato: `local-results.json` y `README.md` en la misma carpeta.

SHA-256 del archivo de instalación probado: `ab82e737ac7652cfa1cb7ec21125844fc7037fec410f5c9415ef83b3cb714a94`.

## Comportamiento

`read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)` usa SECURITY DEFINER, propietario postgres, search_path vacío y STABLE. EXECUTE solo postgres/service_role; helpers privados. No concede SELECT ni altera RPC, tablas, RLS, triggers o permisos existentes. Se probó conservación de un overload preexistente con el mismo nombre y cierre de grants heredados de defaults personalizados exclusivamente en las cuatro firmas nuevas.

Reproduce autorización canónica por organización y rol sin llamar a helpers que bloquean filas. p_actor/p_runtime son aserciones del backend confiable, igual que en RPC existentes: Auth/runtime token, expiración y memberships de compatibilidad siguen perteneciendo a la API y no se simulan como autenticación SQL.

Verifica C/W/E/D/P exactamente mediante los documentos JSONB aprobados. Dispositivo exige ledger base y work_device_events, ambos hashes y relaciones de acción/sesión/versión/avance/fecha. Detecta variantes con/sin captured_at. Recibo histórico y entidad actual se devuelven separados; la existencia de un código kg/tm o una versión superior no confirma una solicitud. No reescribe UUID, versiones ni recibos.

Las lecturas son MVCC no bloqueantes, usando el snapshot del statement. No hay bloqueos explícitos de filas/advisory ni llamadas de escritura; se probaron dentro de transacciones READ ONLY y con un escritor concurrente. Esto no elimina los bloqueos de relación ordinarios de PostgreSQL. La autorización es válida para ese snapshot, no una delegación permanente.

Prerrequisitos por UUID/org, actividad/estado/vigencia, versión esperada y pertenencia. Reglas temporales de asignación y cualquier admisión restante se dejan explícitamente unknown: esta consulta no sustituye validaciones del escritor ni autoriza despacho (can_dispatch=false).

En fotos solo se inspeccionan metadatos SQL y presencia en catálogo Storage, marcada catalog_only. No hay subida, descarga, URLs firmadas ni comprobación remota de bytes. El recibo fotográfico permanece separado de la existencia actual del objeto; el cliente conservará su verificación asíncrona de bytes en una fase posterior.

## Evidencia de pruebas

- Las 17 acciones y las cinco variantes con captured_at, con recibos producidos por los escritores originales.
- Hashes de las cinco familias; cambios de payload, null/ausencia y escala numérica JSONB conservada.
- Roles, runtime, organización, actor, revocación de miembro/persona/participante y reasignación de personal.
- Deshabilitar módulo o completar/revisar una entidad no destruye confirmaciones históricas autorizadas.
- Captura faltante o inconsistente, recibo truthy inválido y objeto Storage ausente.
- Casos sintéticos equivalentes a kg/tm: mismo código, UUID diferente, sin recibo y dependientes sin prerrequisito exacto.
- Cero escrituras de las lecturas, datos/metadatos existentes intactos, permisos cerrados, snapshot concurrente y ausencia de espera por bloqueo de fila.
- Rollback conservando historia y posterior reinstalación recuperando el recibo existente.

El laboratorio usa un único contenedor temporal de imagen cacheada, sin red ni puertos/montajes del host, con límites de recursos y datos inventados. Las fotos son catálogo sintético: no se probó el servicio Storage real. Se eliminó únicamente el contenedor creado por el ensayo. Los conflictos reales kg/tm no se consultaron ni modificaron.

No se repitieron suites JavaScript: no se cambió API, UI, transporte o cola. Las 538/538 pruebas de FIX-02A–F son el antecedente previo, no una ejecución nueva en esta entrega. FIX-02A/fixtures permanecen idénticos. Los cambios de usuario ya presentes en el checkout se conservaron.
