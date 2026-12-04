# Archivo cron — exportación consistente y recibo local

4 de diciembre de 2026. Preparación local terminada; exportación real pendiente de autorización explícita. Ningún borrado o instalación remota forma parte de esta entrega.

## Exportación

`supabase/verification/automation_cron_retention_export_readonly.sql` deriva de la selección revisada: corte UTC de 90 días propuestos, hasta cien filas, identidad completa del job validada/inactiva, estados terminales y siete ejecuciones protegidas. Una sola sentencia obtiene selección, filas completas, metadatos y SHA256, evitando combinar cortes tomados en consultas separadas. READ ONLY, timeout 15 segundos, sin nueva función ni permiso.

La salida contiene texto JSON exacto de cada fila y su hash; también el texto JSON del job y su hash. Puede contener comandos y mensajes internos sensibles. Es una exportación privada de operador, no una respuesta apropiada para el navegador o una API de usuario. El snapshot no reserva las filas ni demuestra que no cambiarán después. La política de noventa días permanece sin aprobar/aplicar.

## Herramienta y recibo

`scripts/automation-cron-archive.py` valida proyecto, protocolo, identidad, corte, holds, orden, límite, correspondencia de campos y hashes. Usa el archivador local existente para crear un ZIP nuevo, lo verifica contra SHA256 y vuelve a leer el JSON desde el ZIP. Luego crea exclusivamente un recibo JSON local nuevo con corte, huella del job, lista exacta de run IDs y hashes, ancla del archivo y resultado de lectura. No sobrescribe archivos o recibos existentes.

El recibo registra `database_role_at_export`, no pretende atribuir la lectura a un usuario web. `purge_authorized=false` y `database_recovery_verified=false` son explícitos. Es un recibo local sin firma ni registro durable remoto: puede perderse junto con el equipo; no constituye autorización, respaldo redundante o prueba independiente. El ZIP tampoco cifra el contenido. No se sube a GitHub, Storage ni otro destino.

Comando previsto, tras autorización y guardado de una exportación privada:

```powershell
python -B scripts/automation-cron-archive.py <export.json> <archivo.zip> <recibo.json>
```

Si falla la creación del recibo, conservar los artefactos para diagnóstico y no inferir éxito ni sobrescribirlos. Ningún fallo de empaquetado inicia un DELETE o un reintento remoto. Mantener el ancla SHA256 del ZIP por separado.

## Verificación local

Pruebas en PostgreSQL aislado network=none y transacciones revertidas: exportación de dos ejecuciones sintéticas envejecidas, mensajes con apóstrofe y Unicode; archivado y lectura independiente; reconstrucción en tabla temporal con el tipo real de cron.job_run_details; coincidencia de todos los hashes completos tras recuperar. Se comprueba rollback de las inserciones sintéticas y preservación de la fuente local. Validación negativa de ámbito, job/hash, fila alterada, cutoff, duplicados, holds, orden, límites y flags. También lote vacío y no sobrescritura. 18 controles locales.

Resultado en `outputs/GEOFIELD_AUTOMATION_CRON_ARCHIVE_LOCAL.json`. Recuperar dos filas sintéticas en una tabla temporal no demuestra restauración completa de Supabase ni recuperación de una purga real. El recibo del futuro archivo remoto mantendrá recovery=false hasta su propia verificación.

## Estado remoto y puerta siguiente

La revisión automática rechazó la lectura/exportación completa porque puede devolver datos sensibles de comandos y mensajes internos y falta autorización explícita para el destino local. No se reintentó por otra vía ni se guardó un archivo remoto incompleto como si estuviera verificado. El último inventario de candidatos saneado había encontrado cero filas; no se utiliza ese resultado anterior como prueba de una exportación actual.

Siguiente autorización concreta: leer hasta cien candidatos del job principal de Supabase Preview `mujwsfhkocsuuahlrssn`, incluidos comandos/mensajes internos, y guardarlos únicamente en `C:/Users/pmuno/Documents/Codex/2026-11-27/files-pasted-by-the-user-proyecto/outputs/` para crear y comprobar el archivo y recibo locales. No incluye publicación, nueva política, restauración en Preview ni eliminación. Si se autoriza, comprobar la selección actual, exportar, verificar y registrar el resultado, incluso si el lote es vacío.

La retirada futura todavía requiere registro durable/recuperable, verificación independiente, lista exacta y autorización de SQL concreta. No se ha implementado camino de borrado ni limpieza periódica. Journal inmutable y otros jobs siguen excluidos.
