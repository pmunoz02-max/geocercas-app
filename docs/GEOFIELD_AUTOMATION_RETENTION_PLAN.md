# Retención y archivo — base conservadora

4 de diciembre de 2026. Inventario remoto de solo lectura y paquete de evidencias local. No se instala tarea, se sube archivo ni se borra información.

## Estado comprobado

Preview `mujwsfhkocsuuahlrssn`, lectura 07:51:27 America/Guayaquil (12:51:27 UTC). Seis ticks y treinta eventos del disparador; guardas de inmutabilidad activas, cinco tablas con RLS. Historial cron global: 6.520 filas y 2.998.272 bytes asignados, incluyendo índices y otros jobs; siete filas pertenecen al principal. No deducir ahorro o costo de estas cifras. Programador instalado/válido/inactivo.

`position(after_org_id,last_tick_id)` referencia `ticks(org_id,id)` con RESTRICT. Los ticks referencian ciclos y miembros; eventos y posición referencian admisiones. El inventario no constituye el grafo completo de todos los módulos: se limita al esquema del disparador y FKs entrantes. No se puede retirar un tick referenciado sin otro diseño de cursor y evidencia.

Fuente reproducible: `supabase/verification/automation_retention_inventory_readonly.sql`. Snapshot externo: `outputs/GEOFIELD_AUTOMATION_RETENTION_INVENTORY.json`. La consulta no cambia reglas ni cron.

## Política propuesta, aún sin purga autorizada

| Tipo | Conservación propuesta | Exclusión de retirada |
|---|---|---|
| Evidencias de los cinco pilotos y cierre | Conservar durante toda esta validación; sin vencimiento automático en esta entrega | Todo el paquete constituye evidencia protegida hasta decisión explícita |
| Ticks, eventos, ciclos, recibos y ocurrencias | Conservar en la base; sin TTL por ahora | Journal inmutable, referencias, ciclos en curso y recibos recuperables |
| Control, admisión y posición | Conservar estado actual y auditoría | Nunca tratarlos como logs desechables |
| Historial del cron principal | Propuesta de ventana operativa de 90 días desde end_time UTC | Filas sin cierre, evidencia protegida, job no coincidente, archivo no verificado o retención suspendida |
| Historial de otros jobs, incluido hardware | Fuera de alcance | No consultar para borrar ni hacer limpieza global |
| Fotos, respuestas, informes privados y sus objetos | Fuera de alcance | No inferir política de objetos a partir de retención cron |

Los 90 días son una propuesta técnica, no una obligación legal ni una política vigente. El diagnóstico usa una ventana de 24 horas y no representa toda la evidencia retenida. Mantener un registro puede ser necesario por dependencia aunque tenga más de 90 días.

## Archivo implementado

`scripts/automation-evidence-archive.py` crea exclusivamente un ZIP local nuevo a partir de una lista explícita de archivos y SHA256 esperados. Incluye manifiesto con proyecto Preview, fecha de snapshot, nombres, tamaños y hashes. Verifica el SHA256 externo del ZIP y cada miembro; rechaza miembros extra/ausentes, rutas inseguras, duplicados y tamaños excesivos. No extrae, conecta a red/base ni elimina originales. Límites: 32 archivos, 8 MiB por archivo y 32 MiB expandidos.

Un ZIP no cifra ni controla por sí solo quién accede: conservarlo en el workspace privado actual. No se publica en GitHub, Storage ni otro destino. El hash acredita coincidencia con un ancla conocida, no firma digital, procedencia independiente ni inmunidad a cambios simultáneos de archivo y ancla. Guardar el SHA256 del ZIP por separado. El verificador puede leer y comprobar todos los miembros sin extraerlos.

El paquete de esta entrega incluye los cinco informes de pilotos con sus hashes previamente registrados, el cierre consolidado, el inventario y este diseño. Es un archivo de evidencias, **no un respaldo restaurable de PostgreSQL**: no contiene todas las filas, permisos, secretos ni dependencias necesarias para reconstruir la base. No autoriza borrar las fuentes. La exportación completa, firma/cifrado y almacenamiento privado redundante requieren su propia entrega y destino autorizado.

Pruebas locales: 12 controles de ida/vuelta, preservación de fuente, determinismo, no sobrescritura, alteración de fuente/miembro, ancla incorrecta, miembro ausente/extra, rutas, duplicados, entorno y tamaño. Comprobación del paquete real ejecutada por separado. No hay prueba de envejecimiento, purga ni recuperación de base de datos; un cron sano o backlog vacío no las sustituye.

## Puerta antes de cualquier limpieza

1. Aprobar plazo, alcance, evidencia protegida y destino privado. Inventariar de nuevo versiones, dependencias y filas concretas; no reutilizar IDs de job como identidad suficiente si un job fue recreado.
2. Diseñar exportación consistente de candidatos con corte UTC estable, identidad completa del job y recibos/manifest verificables. Excluir filas vivas y cambios concurrentes; limitar cada lote. No exportar comandos/mensajes crudos a clientes.
3. Verificar archivo en lectura independiente y ensayar recuperación local. Crear recibo durable con lista exacta, hashes, actor y aprobación. Un archivo perdido o inválido bloquea toda retirada.
4. Preparar SQL exacto y rollback/recuperación revisables. Probar límites, aislamiento de otros jobs, concurrencia, replay, fallo parcial y envejecimiento con fixtures. No desactivar triggers, dar permisos DELETE a clientes ni añadir un DELETE genérico al journal.
5. Solicitar autorización del SQL concreto en Preview. Comparar candidatos aprobados dentro de la misma transacción; si cambian, abortar. Tras una prueba autorizada, conciliar fuentes, archivo y recibos. No instalar limpieza periódica como efecto lateral.

La restauración de un archivo no deshace automáticamente una eliminación. El diseño debe probar la recuperación antes de permitirla; esta entrega carece deliberadamente de camino de purga. Producción, activación sostenida y entrega de informes continúan separados.

Referencia: [Supabase Cron quickstart](https://supabase.com/docs/guides/cron/quickstart), historial de ejecuciones. El ejemplo de limpieza de la documentación no autoriza una purga global en este proyecto.
