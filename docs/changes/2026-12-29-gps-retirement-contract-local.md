# Contrato antirreintentos GPS — resultado local

Fecha 2026-12-29. Rama preview, base aba69942601f7d6ad66551adb16555d5a32d6c19. Sin SQL remoto, borrados reales, commit, push, deploy, cambios de entorno remoto ni acceso a Producción/main/DEMO. Las eliminaciones de las pruebas fueron exclusivamente sobre datos inventados en contenedores PostgreSQL 17.6 sin red ni puertos.

## Resultado
GO local del contrato y del procedimiento. NO-GO para ejecutar el piloto ahora: requiere instalación y publicación autorizadas, verificaciones de despliegue y aprobación expresa del archivo de retirada. No se declara instalada ni certificada remotamente esta implementación. Se mantiene sin cambios el último estado remoto acreditado OFF de 3B, retención y archivo; no se ha reconsultado SQL remoto en esta tarea.

## Implementación
Registro mínimo e inmutable sin coordenadas, payloads o recibos originales. UUID, claves, ámbito, decisión y huella legacy protegida con HMAC. El secreto se genera una vez dentro del esquema privado, sin exposición a clientes ni service_role. No se reutilizan marcas de otra organización o usuario; tampoco se inventa un recibo cuando nunca existió.

RPC autenticada de comprobación independiente de 3B. Se consulta antes de replay o inserción; éxito de la comprobación no confirma persistencia. PT410 se convierte en HTTP 410, stored:false, retryable:false, sin detalles internos. Cliente web y adaptador Edge conservan el rechazo. Triggers ALWAYS protegen inserciones/actualizaciones y obligan a que los borrados canónicos y de recibos pasen por una marca autorizada. La RPC 3B conserva su firma, cuerpo original y recibos activos; incorpora solo la comprobación antes de cursor y replay.

El gate HTTP GEOFIELD_GPS_RETIREMENT_ENABLED se entrega deshabilitado por defecto para coordinar el futuro rollout, no es un bypass de triggers. Si se habilita sin SQL disponible, devuelve 503. Un Preview legacy sin UUID ni tiempo declarado se rechaza incluso con ese gate apagado: no se transforma un reintento no identificable en una captura con hora nueva. No se cambian UUID, payloads, sesiones o IndexedDB reales. Los clientes antiguos pueden reenviar; no pueden recrear una identidad retirada verificable.

## Retirada preparada
Conserva el conjunto de 17 posiciones exteriores y 17 recibos identificado por READ ONLY en la tarea anterior. No se repitió esa inspección. La función privada comprueba permisos de administrador por organización, manifiesto/huellas exactos, guards efectivos, dependencias y estado derivado. Usa una transacción y bloqueo compartido con inserciones/replays. Marca antes de retirar; cualquier error revierte también las marcas y los recibos.

El script del piloto retira únicamente los 17 pares y las dos filas derivadas con huella verificada. Conserva los 32418 puntos canónicos ajenos al lote y las cinco posiciones + marcador legacy. La vista de cobertura se recalcula; no genera ENTER/EXIT ni borra eventos. Si aparecen eventos, copias no revisadas, nuevas posiciones legítimas del actor o proyecciones diferentes, aborta sin limpiar datos. No restaura ni fabrica una última posición.

La propuesta de custodia privada anterior queda sustituida: no existe custody_samples ni copia de coordenadas. Antes de COMMIT hay rollback completo; después no hay una fuente de restauración de coordenadas en este contrato. La recuperación posterior consiste en parada segura y conservación de claves, nunca en eliminar las marcas para que un cliente reenvíe la muestra. No se afirma erradicación inmediata de backups históricos del proveedor.

## Comprobaciones
- 59/59 SQL locales: instalación sin retirada, autenticación/revocación/aislamiento, permisos, borrado directo bloqueado, fuente cambiada, proyecciones obligatorias, eventos, guard desactivado, fallo FK intermedio con rollback total, retirada/idempotencia, esquema sin coordenadas, legacy sin UUID, aliases, escritura directa, replay 3B sin cursor/recibo nuevo, nueva captura legítima, cruce de organizaciones incluso con UUID de posición reutilizado, marcas y secreto inmutables, rollback bloqueado tras uso, carrera con reintento y parada conservadora.
- 97/97 pruebas afectadas en siete archivos: transporte, API, errores, frontera de confirmación y adaptador legacy. HTTP simulado; no se presenta como HTTP real desplegado.
- npm run build exit 0, advertencias previas no bloqueantes. No se modificaron pruebas anteriores para obtener este resultado.
- Resultados saneados: [GPS_RETIREMENT_LOCAL_RESULTS.json](../verification/GPS_RETIREMENT_LOCAL_RESULTS.json). El primer intento del fixture comparó antes/después de añadir columnas sintéticas para 4B; se corrigió la referencia al esquema completo antes de evaluar la migración. Ninguna corrección de datos remotos ni expectativa anterior alterada.

## Archivos definitivos
- [SQL de instalación](../../supabase/migrations/20261229220104_gps_retired_capture_contract_preview.sql), SHA256 f4df321766ac8a69ac24b7848b7f2ef84d899dc475dc6acd3d317e641b03abd8.
- [SQL del piloto](../../supabase/verification/gps_pilot_retirement_execute_review.sql), SHA256 c36a6d3c56977f90973f8271b623bfc5b557ee7f270fe071f2183ed5d6e8e67c.
- [Instalación, impacto y recuperación](../GPS_RETIREMENT_INSTALL_ROLLBACK.md).
- [Contrato detallado](../sql-proposals/GPS_PILOT_RETIREMENT_CONTRACT.md).
