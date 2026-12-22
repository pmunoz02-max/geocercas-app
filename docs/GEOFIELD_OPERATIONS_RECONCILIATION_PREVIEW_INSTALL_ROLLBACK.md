# Reconciliación Operations — instalación y rollback exclusivos de Preview

Procedimiento preparado en FIX-02G.4C.6. **Instalación ejecutada y verificada exclusivamente en Preview por FIX-02G.4D (versión 20261222125900); rollback no requerido ni ejecutado.** [Resultados reales](changes/2026-12-22-fix02g4d-preview-applied.md). Debe respetarse el dictamen y los bloqueos del informe final antes de autorizar/aplicar nada. No equivale a autorización de publicación del endpoint ni de cambios acumulados de UI/cola.

## Artefactos exactos

- Instalación: [20261221053000_operations_reconciliation_fix02g4a_preview.sql](../supabase/migrations/20261221053000_operations_reconciliation_fix02g4a_preview.sql).
  SHA256 `3785d8fdce114b07511bdebcf17517099af05be68ba7810cc00629124139beac`.
- Inspección posterior de solo lectura: [validate.sql](../supabase/verification/operations_reconciliation_fix02g4a/validate.sql).
- Preflight de rollback de solo lectura: [rollback-preflight.sql](../supabase/verification/operations_reconciliation_fix02g4c5/rollback-preflight.sql).
- Rollback físico: [rollback.sql](../supabase/verification/operations_reconciliation_fix02g4a/rollback.sql).
  SHA256 `31f125b6c81f91ad7c543e121353d44fb7297b153d53bfd201cebfc45793eb2f`.

No sustituir por SQL de bootstrap, scripts de corrupción, run-local.py, run-regressions.py ni fixtures del laboratorio. Esos archivos escriben datos sintéticos y no son paquetes de instalación.

## Instalar, cuando exista GO y autorización explícita

1. Seleccionar el proyecto Supabase **Preview `mujwsfhkocsuuahlrssn`** y comprobar su referencia en la interfaz/conexión. `current_database()='postgres'` no identifica un proyecto y no sirve como comprobación suficiente. No usar un enlace global, una rama main ni una conexión de Producción.
2. Verificar SHA256 de instalación y rollback en local con `Get-FileHash -Algorithm SHA256 -LiteralPath <archivo>` y comparar con los valores anteriores. Conservar ambos archivos y sus huellas fuera del editor SQL como respaldo del artefacto, sin exportar filas ni secretos.
3. Usar una sesión administrativa autorizada del propietario `postgres`. Confirmar que existen las dependencias ya instaladas de Operations core/execution/device/photo/crew, extensions.digest/pgcrypto y las tablas referenciadas. No instalar las dependencias desde los bootstrap mínimos del laboratorio ni conceder privilegios adicionales para simularlas.
4. Ejecutar **el archivo de instalación completo**, de BEGIN a COMMIT, una sola vez. No ejecutar selecciones parciales ni editar el guard de reinstalación. El archivo crea únicamente cuatro funciones nuevas y cierra sus ACL. No escribe filas de negocio, no modifica tablas/RLS ni las RPC escritoras existentes.
5. Si las cuatro firmas no existen, el guard permite instalación nueva. Si existen idénticas, permite reinstalación idempotente. Si existe un estado parcial, un cuerpo/propietario/configuración distinto o dependencia ausente, abortar y conservar el diagnóstico administrativo. Si queda una transacción fallida en la sesión, ejecutar `ROLLBACK;`. No arreglar automáticamente el estado ni saltarse el guard.
6. Tras COMMIT satisfactorio, ejecutar `validate.sql` completo, que es una transacción READ ONLY. Comprobar las **cuatro firmas exactas** siguientes, no sobrecargas ajenas:

```text
public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb)
public.operations_reconciliation_receipt_valid(uuid,uuid,uuid,text,jsonb,jsonb)
public.operations_reconciliation_entity(uuid,text,uuid)
public.operations_reconciliation_prerequisites(uuid,uuid,text,jsonb)
```

Resultado esperado: propietario postgres; volatilidad STABLE (`s`) en las cuatro; search_path vacío; SECURITY DEFINER solo en read_operations_reconciliation, helpers SECURITY INVOKER. anon/authenticated/PUBLIC sin EXECUTE. service_role con EXECUTE únicamente sobre el lector; helpers privados sin EXECUTE para service_role y sin grants heredados ajenos. `validate.sql` expone ACL efectivas pero no imprime propietarios: si se necesita comprobar propietario, inspeccionar pg_proc.proowner de esas firmas, sin leer filas de negocio.

7. Refrescar el catálogo de PostgREST con `NOTIFY pgrst, 'reload schema';` en ese mismo proyecto. Es una señal de catálogo; no activa trabajadores, cron, automatización permanente ni informes. Si el servicio aún no reconoce la firma, el endpoint debe fallar seguro como 503; no conceder acceso directo al navegador para compensarlo.
8. Guardar evidencia de las cuatro firmas/ACL y del resultado transaccional, sin tokens, recibos de terceros ni volcados. La instalación de SQL no publica ni habilita llamadas desde la UI. La publicación futura del endpoint requiere autorización separada y el conjunto compatible de módulos de 5C.1–5C.5, incluido el body parser raw dedicado.

No hay prueba escritora, envío de operaciones, generación de recibos o acceso Storage requerido para instalar. Las pruebas locales de 5C.6 ya cubren el contrato; no se abre otra ronda de escenarios.

## Rollback lógico inmediato — cortar la entrada nueva

El lector es solo lectura y no necesita una restauración de filas. Ante un problema, detener primero los consumidores de la ruta nueva; no tocar otras rutas de Operations, sus colas ni sus recibos. Si el endpoint no se publicó, no hay consumidor HTTP que revertir.

En el **mismo proyecto Preview confirmado** y con autorización de reversión, ejecutar como propietario:

```sql
BEGIN;
SET LOCAL lock_timeout='5s';
SET LOCAL statement_timeout='30s';
REVOKE EXECUTE ON FUNCTION public.read_operations_reconciliation(uuid,uuid,boolean,uuid,text,jsonb) FROM service_role;
COMMIT;
NOTIFY pgrst, 'reload schema';
```

Esto deshabilita la entrada backend sin borrar datos ni funciones. No ampliar permisos a anon/authenticated/PUBLIC ni a los helpers. Las llamadas ya iniciadas deben finalizar/detenerse antes de la limpieza física; REVOKE no cancela retroactivamente una consulta activa. La API puede devolver un error seguro de permiso/indisponibilidad; ningún resultado permite reenvío automático.

## Rollback físico conservador

1. Mantener el lector deshabilitado y detener sus consumidores. Crear una ventana de mantenimiento del proyecto con las demás conexiones de cliente detenidas; usar una sola sesión administrativa y ninguna sentencia preparada. El guard rechaza incluso otros clientes que parecen ajenos. No basta con que no haya tráfico visible en la UI.
2. Ejecutar `rollback-preflight.sql` de solo lectura para identificar consumidores directos/indirectos y rutinas dinámicas/opacas no evaluadas. Es informativo: no demuestra ausencia de clientes futuros ni sustituye el guard transaccional.
3. Conservar o retirar explícitamente los consumidores legítimos mediante una decisión autorizada; no borrarlos para desbloquear la reversión de forma automática. Supabase gestionado puede contener conexiones de plataforma, extensiones o rutinas dinámicas que impidan demostrar una reversión física segura.
4. Si se cumplen las condiciones, ejecutar **rollback.sql completo**, de BEGIN a COMMIT, sin modificarlo. Verifica definiciones, propietario, lenguaje, search_path y firmas; toma locks de catálogo y aplica cuatro DROP FUNCTION exactos con RESTRICT, nunca CASCADE. Mantiene tablas, filas, recibos, fotos, eventos, UUID, RLS, RPC anteriores y sobrecargas ajenas.
5. Si aborta por conexiones, permisos de locks de catálogo, consumidores, SQL dinámico/opaco, sentencias preparadas o definición diferente, ejecutar `ROLLBACK;` si la sesión sigue en transacción fallida. **Conservar el rollback lógico deshabilitado y las cuatro funciones inertes; no forzar eliminación ni debilitar guards.** Es una salida segura prevista, no una promesa de que Supabase gestionado permitirá la eliminación física inmediata.
6. Tras eliminación completa, ejecutar `NOTIFY pgrst, 'reload schema';` y comprobar con to_regprocedure las cuatro firmas exactas: deben ser NULL. Las sobrecargas ajenas no se eliminan. El endpoint no debe inventar ausencias ni confirmaciones cuando la RPC no existe.

## Reinstalar después de revertir

Repetir la instalación del **mismo archivo y hash** bajo autorización y en Preview. El guard permite estado ausente o cuatro funciones idénticas. Si solo se realizó rollback lógico, el mismo instalador restablece el único EXECUTE de service_role y mantiene helpers cerrados. No usar un GRANT general ni reenviar operaciones para recuperar recibos.

No se garantiza detectar estáticamente SQL dinámico arbitrario, código opaco o aplicaciones futuras; el mecanismo aborta ante incertidumbre conocida. Estos límites y los del protocolo SQL privilegiado se mantienen documentados; ADV-08 sigue aceptado como cerrado en la frontera HTTP pública local.
