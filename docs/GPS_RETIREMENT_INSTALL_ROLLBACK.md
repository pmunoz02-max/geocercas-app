> Ejecutado en Preview el 2026-12-30: contrato instalado y lote aprobado retirado. [Resultados y recuperaci�n posterior al uso](changes/2026-12-30-gps-retirement-preview-rollout.md). No ejecutar rollback f�sico de un contrato con 17 marcas; conservar protecci�n permanente.

# GPS retirado — instalación, impacto y recuperación

Estado: paquete definitivo local. No instalado ni publicado; piloto no ejecutado. Solo Preview mujwsfhkocsuuahlrssn. No autoriza Producción/main/DEMO ni reactivación de 3B, retención o archivo.

## Archivos
- [Migración](../supabase/migrations/20261229220104_gps_retired_capture_contract_preview.sql).
- [Preflight READ ONLY](../supabase/verification/gps_retirement_preflight_readonly.sql).
- [Verificación READ ONLY](../supabase/verification/gps_retirement_verify.sql).
- [SQL del piloto con UUID y huellas exactos](../supabase/verification/gps_pilot_retirement_execute_review.sql).
- [Parada segura](../supabase/verification/gps_retirement_stop.sql).
- [Rollback antes de uso](../supabase/verification/gps_retirement_rollback.sql).
- [Resultados y SHA256](verification/GPS_RETIREMENT_LOCAL_RESULTS.json).

## Secuencia futura, requiere autorización separada
1. Verificar proyecto exacto y rama preview. Ejecutar preflight: revisión 29ceeab3f8c07a6a8f369491299a5ee8 de ingesta, guards de privacidad, READ COMMITTED, pgcrypto en extensions y lifecycle_mode disabled. Si falta una dependencia, abortar y presentar el ajuste.
2. Registrar conteos y huellas sin extraer coordenadas. Como postgres, establecer SET geofield.preview_project_ref='mujwsfhkocsuuahlrssn' y aplicar únicamente la nueva migración. La instalación no crea marcas ni retira datos, no cambia org_policy, sesiones, tarifas o geometrías. No reinstalar privacidad, 3B ni 4B.
3. Verificar esquema mínimo, ACL/RLS forzada, ocho triggers de store más recibo, dos de DELETE, RPC restringida y 3B/retención OFF. No seleccionar ni mostrar el secreto privado.
4. Publicar los componentes HTTP en preview cuando se autorice y habilitar solo GEOFIELD_GPS_RETIREMENT_ENABLED=true para ese entorno/rama. Mantener GEOFIELD_GPS_3B_ENABLED=false y lifecycle apagado. Verificar SHA/Ready y autenticación. Sin SQL disponible el lector devuelve 503, sin escritura alternativa. El adaptador Edge hereda el estado del receptor canónico.
5. Después solicitar aprobación del script exacto del piloto. Reutilizar el manifiesto clasificado anteriormente; revisar solo cambios reales en huellas o dependencias. Una nueva posición legítima del actor o proyección diferente obliga a abortar, sin limpiar datos.
6. En la sesión aprobada establecer geofield.gps_retirement_approval='632bf86f-f817-56e8-86ad-c4088620d464' y geofield.retirement_http_reviewed='yes', además del proyecto. Este último parámetro registra revisión operativa, no prueba un deployment. Ejecutar solo el archivo aprobado: 17 pares y dos estados derivados, sin copias de coordenadas.
7. Tras commit, comprobar integridad y HTTP 410 al reintentar una captura retirada. Nunca stored:true ni recibo original. Refrescar mapa/cobertura sin borrar IndexedDB. El marcador legacy de febrero puede seguir visible con su fecha; no retirarlo ni simular otra ubicación.

## Impacto
Al activar el gate HTTP se añade una consulta por captura; hay bloqueo por ámbito e índices de claves. No se certifica rendimiento masivo. Un cliente legacy sin UUID ni hora original se rechaza en Preview en vez de inventar tiempo. Los borrados canónicos y de recibos pasan a exigir retirada autorizada.

Eventos o copias no revisadas bloquean la retirada. No se genera ejecutor automático, trabajo cron, custodia, servicio de Storage ni cambio comercial. Los recibos activos conservan su contrato. Las marcas no caducan ni se archivan mediante 4B.

## Recuperación segura
Antes de COMMIT, cualquier fallo revierte posiciones, recibos, estados y marcas. Después de COMMIT no hay coordenadas copiadas para restaurar: conservar marcas y secreto, aplicar parada segura si hay un fallo material. No recuperar disponibilidad borrando marcas, cambiando UUID o desactivando triggers; mantener el gate HTTP tras el primer uso.

La desinstalación solo se permite sin marcas ni decisiones, después de retirar consumidores y con geofield.retirement_consumers_removed='yes'. El rollback utiliza RESTRICT y aborta ante datos o consumidores detectados. La búsqueda de texto no prueba ausencia de SQL dinámico o consumidores externos: el operador debe acreditar su retirada. No eliminar 4B antes de este consumidor; tras usar el contrato, preservar estructuras y aplicar parada.

No se promete restauración de coordenadas ni purga de backups/logs preexistentes. El propietario PostgreSQL sigue siendo autoridad de mantenimiento.

## Evidencia local
59/59 SQL PostgreSQL 17.6 aislado, 97/97 pruebas afectadas y build exit 0. No SQL remoto ni certificación Android nueva. [Informe](changes/2026-12-29-gps-retirement-contract-local.md).
