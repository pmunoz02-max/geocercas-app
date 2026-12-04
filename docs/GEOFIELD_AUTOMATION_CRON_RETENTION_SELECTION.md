# Retención cron — selección acotada de candidatos

4 de diciembre de 2026. Implementado y probado un inventario de candidatos de solo lectura. No es un ejecutor de borrado, RPC pública ni política instalada.

## Contrato

Consulta: `supabase/verification/automation_cron_retention_candidates_readonly.sql`. Una transacción READ ONLY con timeout de 15 segundos y un único instante de selección. Corte estricto `end_time < as_of - 90 days`, en UTC. Exactamente noventa días no es elegible. Los noventa días siguen siendo propuesta, no aprobación de conservación o eliminación.

Requiere el job `geofield-preview-materialize-v1` único, instalado, validado por el helper vigente e inactivo. Coteja database/username/command de cada ejecución contra el job verificado. Si los metadatos dejan de coincidir, devuelve `job_verified_inactive=false` y candidatos vacíos: no interpretar eso como inventario sano ni permiso de retirada. Protege los siete run IDs registrados en los cinco pilotos: 6420, 6443, 6450, 6460, 6475, 6478 y 6491. Esta lista inicial se debe ampliar si se produce nueva evidencia; no es un catálogo universal de retenciones legales.

Solo considera estados terminales conocidos succeeded/failed, con ambos horarios finitos y ordenados. Excluye filas sin end_time, otros jobs, otra identidad y evidencias protegidas, aunque envejezcan. Orden estable por end_time/runid; devuelve como máximo cien filas y `has_more` calculado examinando hasta 101 candidatos. No es el total exacto de elegibles si hay más de cien.

Cada candidato lleva ID, estado, horarios y SHA256 de la fila completa, incluido el mensaje interno que no se expone. También devuelve SHA256 de los metadatos completos del job. La serialización usada es `to_jsonb(row)::text` UTF8 de PostgreSQL: para una futura comparación deben mantenerse método y versión o registrarse una versión explícita de normalización. No es una firma ni una prueba de autenticidad independiente.

El inventario es una fotografía; no reserva ni bloquea candidatos para borrarlos. Una futura ejecución debe comparar exactamente las filas, identidad y archivo dentro de su transacción. No reutilizar la consulta dinámica como DELETE ni volver a calcular automáticamente un corte más amplio. El límite de cien restringe la salida, no garantiza un tiempo constante de escaneo; timeout y plan de consulta se deben reevaluar con volúmenes mayores.

## Evidencia

Lectura real solo consulta en Preview `mujwsfhkocsuuahlrssn`, 4 de diciembre a las 07:57:24 America/Guayaquil (12:57:24 UTC): job válido/inactivo, siete filas protegidas presentes, cero candidatos, sin truncamiento. Snapshot en `outputs/GEOFIELD_AUTOMATION_CRON_RETENTION_PREVIEW.json`.

Pruebas en contenedor PostgreSQL local network=none, transacciones revertidas, sin activar cron: 18 controles. Incluyen envejecimiento sintético, frontera exacta de noventa días con reloj fijo, estados terminales/no terminales, identidad de comando/usuario/job, timestamps invertidos/no finitos, lote de 105 limitado a cien, siete evidencias sintéticas envejecidas protegidas y cambio del hash al alterar un mensaje interno manteniendo los otros campos fijos. Resultado en `outputs/GEOFIELD_AUTOMATION_CRON_RETENTION_LOCAL.json`.

No se ha demostrado envejecimiento natural de noventa días ni eliminación remota. Cero candidatos no equivale a retención operativa terminada. No se modificaron tablas, roles, triggers, cron ni el journal en Preview.

## Antes de añadir una retirada

Falta exportación consistente de las filas candidatas completas hacia un destino privado aprobado y prueba de recuperación local, seguida de recibo durable de archivo (identidad, corte, lista exacta, hashes y evidencia de verificación). Después se puede preparar SQL de retirada de IDs concretos con comparación de hashes, bloqueo acotado, fallo cerrado ante cambios y recibo idempotente. Se deben probar concurrencia, replay y respuesta perdida, y obtener autorización exacta antes de ejecutarlo. Una copia local del cierre no reemplaza el archivo de las filas que se pretendan retirar.

Con el inventario actual no hay motivo para fabricar datos viejos en Preview o borrar evidencia para cerrar una prueba. El journal inmutable, su cursor y otros jobs continúan fuera del camino de retirada. No se instala limpieza periódica ni se concede DELETE a roles de API.
