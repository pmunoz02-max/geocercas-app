# FIX-02G.4C.6 — Auditoría final acotada

## Dictamen

**GO para instalar exclusivamente la migración de lectura en Supabase Preview `mujwsfhkocsuuahlrssn`.** No se hallaron bloqueos de seguridad, aislamiento, integridad ni compatibilidad en el alcance revisado. Es un GO técnico para el SQL aditivo; no autoriza su ejecución en este turno ni publicación de código, UI, colas, Prod o main.

Se acepta ADV-08 como cerrado en la frontera HTTP pública local, según 5C.6. Los dos fallos del protocolo SQL privilegiado siguen documentados y **no se reabren como bloqueos**. No se declara 598/598.

`npm test` **no quedó verde como comando**: exit 1 por un archivo vacío preexistente, con cero aserciones funcionales fallidas. Se considera pendiente de higiene del runner, **no bloqueante para instalar este SQL de solo lectura y sin publicar la aplicación**, porque las 6569 aserciones ejecutadas pasan y el único fallo es la colección de un archivo de cero bytes. No debe presentarse como CI global aprobado ni eliminarse silenciosamente para fabricar un resultado verde. Si una política de publicación exige exit 0, ese pendiente debe resolverse antes de publicar, mediante cambio separado.

## Alcance ejecutado

Leídos ROADMAP, PROGRESS, STAGE1D, el informe 5C.6, sus evidencias y los contratos vigentes. Revisados el diff acumulado tracked y los módulos funcionales untracked: historial/exportación/recibos/dependencias/cola, integración puntual de exportación en OperationsPanel, router exterior, ruta raw dedicada, identidad/validación/parser/transporte/validador de respuesta, migración/validación/preflight/rollback. `git diff` solo no incluye archivos untracked: se revisaron también estos por lectura y mediante las huellas anteriores.

La auditoría no modifica código funcional, pruebas, SQL, IndexedDB ni recibos. No añade escenarios ni rondas SQL/HTTP. Solo ejecuta el `npm test` completo y `npm run build` pedidos. No consulta Supabase, Auth, Storage ni Producción. Rama local preview; sin commit, push o deploy.

## Verificaciones acotadas

| Área | Conclusión | Evidencia |
|---|---|---|
| Seguridad y aislamiento | Conforme | Guard Preview/proyecto exacto; actor/runtime de identidad verificada; membresías/rol canónico/revocación; autorización final por entidad en SQL; ledger por organización/actor/operación; errores públicos fijos |
| Privilegios SQL | Conforme | Lector STABLE SECURITY DEFINER, propietario postgres, search_path vacío; helpers STABLE SECURITY INVOKER privados; EXECUTE del lector solo postgres/service_role; sin ampliar tablas/RLS/RPC existentes |
| Integridad | Conforme | 17 acciones y C/W/E/D/P; body raw, UUID/fechas/números/hashes originales; recibo histórico separado de entidad/prerrequisitos actuales; sin confirmación por response/código coincidente; can_dispatch:false |
| Ausencia de escrituras reconciliando | Conforme | Cadena API permite solo lecturas de identidad y read_operations_reconciliation; lector y helpers sin DML ni bloqueos explícitos; evidencia HTTP/SQL real de 5C.6 preservada |
| Fotos | Conforme al contrato | Ninguna operación Storage API/helper/URL/bytes; SELECT del catálogo para disponibilidad no acredita integridad binaria |
| Historial local acumulado | Conforme al alcance revisado | Normalización pura, cuarentena ambigua, archivado por UUID/scope exactos y revisión, decisiones locales distintas de confirmación; exportación persistida versionada con binarios; no integración automática de lectura remota a la cola |
| Compatibilidad migración/endpoint | Conforme | Firma exacta de seis parámetros; tipos UUID/boolean/text/jsonb y contrato 1; mismas 17 acciones/estados; transporte lossless al único lector; ACL de servicio coherente; fallback seguro ante RPC ausente |
| Instalación y reversión | Preparadas | Transacciones/guards/huellas, reinstalación idéntica o ausencia; rollback lógico y físico conservador; sin CASCADE ni eliminación de filas |

Los 41 artefactos anteriores comprobados en 5C.6 conservan su SHA256 después de esta auditoría. Esto permite reutilizar sus 349 comprobaciones HTTP reales y 598 SQL sin repetirlas. El detalle del diff revisado queda en reviewed-files.json; las huellas, en integrity-results.json.

## Comandos solicitados

| Comando | Resultado real |
|---|---|
| `npm test` | Exit **1**. **6569/6569 aserciones aprobadas**, 271 suites aprobadas y una suite vacía fallida, de 272. Duración 538.88 s |
| `npm run build` | Exit **0**. Build local correcto, 21.33 s |

Único fallo de colección:

```text
FAIL src/test/auth-router.test.js
Error: No test suite found in file .../src/test/auth-router.test.js
Test Files 1 failed | 271 passed (272)
Tests 6569 passed (6569)
```

El archivo tiene cero bytes y ya existía antes de este encargo. No se borró, rellenó ni excluyó. La ejecución completa se dejó terminar; no se canceló ni se sustituyó por las quince suites focalizadas. Los mensajes private diagnostic de las pruebas de ErrorBoundary son fixtures intencionales; el resumen no registra fallos de esas aserciones.

El build advierte de chunks grandes, datos Browserslist antiguos, opciones esbuild/oxc y coste de plugins. No falla la compilación y no se ejecutan actualizadores ni se abre trabajo de optimización.

Se conserva la evidencia anterior: 1337/1337 focalizadas, 349/349 HTTP reales, **SQL 596 aprobadas y dos fallidas de 598**. Son antecedentes de 5C.6, no pruebas reejecutadas ahora ni sumadas otra vez.

## Riesgos residuales no bloqueantes para esta instalación SQL

1. **Runner global no verde:** la suite vacía impide exit 0 aunque las 6569 aserciones pasen. No afecta los permisos o el comportamiento del lector. Pendiente separado antes de una publicación que exija CI verde.
2. **Entorno gestionado no inspeccionado:** GoTrue, el proxy/body parser cloud y permisos/conexiones reales de Preview no se certifican con el laboratorio. La instalación autorizada debe comprobar proyecto, dependencias y ACL; no se inventa una validación remota ni se concede acceso al navegador para solventar incompatibilidades.
3. **Rollback físico puede abortar:** Supabase puede mantener clientes, rutinas dinámicas/opaque o restricciones de locks de catálogo. El guard debe fallar cerrado. La salida prevista es revocar EXECUTE del nuevo lector, conservando funciones inertes y filas intactas, hasta disponer de una ventana apropiada. No se promete DROP inmediato en un catálogo gestionado desconocido.
4. **Límites históricos conservados:** objetos huérfanos, bytes de fotos no verificados, evidencia incompleta y registros legacy ambiguos siguen representándose como tales. No hay reparaciones, importación o reenvíos automáticos.
5. **Warnings del build:** rendimiento del bundle y actualización de Browserslist permanecen pendientes ordinarios, sin ampliar esta auditoría.

No se añaden nuevas campañas de pruebas por supuestos de bajo impacto/probabilidad. Los riesgos anteriores son límites operativos ya conocidos y visibles, no nuevos bloqueos teóricos.

## Procedimiento exacto

Consultar [Instalación y rollback exclusivos de Preview](../GEOFIELD_OPERATIONS_RECONCILIATION_PREVIEW_INSTALL_ROLLBACK.md). Incluye:

1. Confirmación inequívoca del proyecto `mujwsfhkocsuuahlrssn` y autorización de aplicación separada.
2. Hash exacto del instalador, ejecución integral BEGIN/COMMIT y abortos conservadores ante deriva o estado parcial.
3. Inspección posterior READ ONLY de cuatro firmas/ACL/propietario/configuración y recarga de catálogo PostgREST.
4. Reversión lógica exacta mediante REVOKE EXECUTE del lector a service_role, sin tocar otros módulos.
5. Reversión física con preflight, ventana de mantenimiento y cuatro DROP FUNCTION exactos RESTRICT; aborto sin forzar si hay incertidumbre.
6. Reinstalación del mismo artefacto sin reenviar operaciones ni alterar recibos.

Instalador: `supabase/migrations/20261221053000_operations_reconciliation_fix02g4a_preview.sql`, SHA256 `3785d8fdce114b07511bdebcf17517099af05be68ba7810cc00629124139beac`.

Rollback: `supabase/verification/operations_reconciliation_fix02g4a/rollback.sql`, SHA256 `31f125b6c81f91ad7c543e121353d44fb7297b153d53bfd201cebfc45793eb2f`.

## Evidencias

[Resultado estructurado](../../supabase/verification/operations_reconciliation_fix02g4c6/audit-results.json), [npm test completo](../../supabase/verification/operations_reconciliation_fix02g4c6/npm-test.log), [build](../../supabase/verification/operations_reconciliation_fix02g4c6/npm-build.log), [integridad](../../supabase/verification/operations_reconciliation_fix02g4c6/integrity-results.json), [archivos revisados](../../supabase/verification/operations_reconciliation_fix02g4c6/reviewed-files.json), [antecedente 5C.6](2026-12-22-fix02g4c5c6-preview.md).

**GO técnico de instalación SQL Preview, con la salvedad del runner documentada; ninguna aplicación remota realizada.** No autoriza publicación del diff acumulado, Producción ni cambios en cobros/automatización.
