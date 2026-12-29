# Guard GPS y Evolution 4B — instalación Preview

2026-12-29. Proyecto verificado por conector: mujwsfhkocsuuahlrssn, pruebatugeo, ACTIVE_HEALTHY, PostgreSQL 17.6.1.063. Rama preview. Producción/main/DEMO no utilizados.

## Instalación real
Guard aplicado a las 21:30:38 UTC, registro Supabase 20261229213038. Única migración del guard: archivo local 20261229210307_evolution_gps_privacy_guard_preview.sql, SHA256 52ef0ec5e20e0528a3885e4e6001bc41a3a7ff303f6f7747a0ca5e7ce974c528. Su revisión RPC previa bd6e06ffe8897ea32e99e2e25ec2ec69 coincidía; posterior 29ceeab3f8c07a6a8f369491299a5ee8. No se reinstaló 3B.

La precondición encontró tracker_positions_legacy adicional: tabla vacía sin org_id ni consumidores SQL identificados, con grants antiguos. Antes de instalar se amplió la misma migración, se agregaron tres regresiones y se repitió solo su batería afectada: 56/56. La tabla queda protegida sin inferir organización desde usuario/nombre. Sus escrituras sin ámbito verificable fallan; no hay backfill ni correspondencias inventadas.

Ocho stores y los recibos tienen triggers ENABLE ALWAYS. Escritura directa anon/authenticated retirada; RLS restrictiva adicional. Autoridad privada sin acceso service_role, RLS forzada. Cero autorizaciones exteriores creadas, default futuro inside_only y cero organizaciones 3B habilitadas. Vercel mantiene GEOFIELD_GPS_3B_ENABLED=false exclusivamente en Preview.

## Verificación real del guard
8/8 controles en transacción revertida: exterior de persona por servicio directo PT422; cliente directo 42501; escritor legacy positions exterior PT422; legacy sin tenant PT422; INSERT interior válido por servicio aceptado; UPDATE exterior rechazado; recibo interior coherente aceptado; 3B OFF.

Las coordenadas se calcularon dentro de SQL desde una geocerca asignada vigente del entorno de prueba. Source simulation_privacy_install e is_mock=true. Son verificaciones controladas de base de datos, no una nueva captura física Android. Se revirtieron posición y recibo al final; no se habilitó 3B, no se inventó un token runtime ni se alteró una sesión. [SQL reproducible con rollback](../../supabase/verification/gps_privacy_preview_rollback_checks.sql).

## 4B instalada después del guard
Compatibilidad conjunta y recuperación: 28/28 comprobaciones PostgreSQL 17.6 local. Prerrequisitos remotos correctos, índice equivalente inexistente y v_billing_panel.effective_plan_code presente. Instalación independiente 20261229213254, archivo local 20261229204848_evolution_4b_lifecycle_preview.sql, SHA256 fa8303afe28e46065f7713cca4a79ac9ad3e5611150be6f74cccf83d0a9fa8a4.

8/8 controles reales: lectura administrativa paginada, configuración sin ejecución, tracker rechazado, aislamiento organizacional, cliente directo rechazado, tablas nuevas vacías, lifecycle_mode disabled en todas las filas y guard activo. Dos RPC SECURITY DEFINER con search_path vacío, propietario postgres, EXECUTE exclusivo postgres/service_role. Índice compuesto creado, 2531328 bytes. Cero jobs nuevos, cero políticas y cero manifiestos; no se activa retención ni archivo. [Comprobaciones](../../supabase/verification/evolution_4b_preview_read_checks.sql).

4B instala contratos de lectura/estructura, no integra aún un consumidor HTTP/UI nuevo. No se afirma que la interfaz ya use el nuevo índice mediante esas RPC.

## Integridad y controles reutilizados
Conteos y MD5 de filas completas, ordenadas por UUID, idénticos antes del guard y después de 4B: tracker_positions 32435; positions 30411; recibos 17; eventos 0; asignaciones 48. Las 17 posiciones/recibos del piloto siguen conservados. tracker_positions_legacy sigue vacía. [Resultados saneados](../verification/GPS_PRIVACY_4B_PREVIEW_RESULTS.json). La evidencia operativa detallada queda local en outputs/GPS_PRIVACY_4B_PREVIEW_EVIDENCE.json, fuera de Git.

74/74 pruebas afectadas de seis suites; build exit 0. Sin repetir auditorías históricas. Advisor no señala fallos bloqueantes en objetos nuevos; INFO de RLS sin políticas en tablas privadas es intencional, con grants revocados.

## Recuperación y límites
No fue necesaria parada ni rollback. Se conserva el procedimiento conservador del guard: bloquear nuevas capturas sin restaurar grants inseguros. 4B admite retirada vacía solo tras retirar consumidores, con DROP RESTRICT; no se ejecutó rollback remoto. [Runbook guard](../GPS_PRIVACY_GUARD_INSTALL_ROLLBACK.md), [impacto/rollback 4B](../EVOLUTION_GPS_PHASE4_SQL_REVIEW.md).

Personas offline requieren vigencia al capturar y al recibir; pendientes rechazados permanecen locales. No se autoriza exterior por perfil fleet o plan. Hardware ambiguo falla de forma segura. El propietario DB puede alterar sus controles; no se promete impedir a un superusuario malicioso. No se retiraron puntos del piloto, no se modificaron plazos comerciales ni se añadieron servicios.

## Publicación
Commit funcional e8bc451eff23648de8a5ee107eeb9c58b4a9db0e publicado solo origin/preview. Vercel dpl_4hqWkZ7BUv6h5d6sP64DGZfSJag6 Ready, rama preview, target no production, alias preview.tugeocercas.com y SHA exacto comprobados. [Deployment](https://geocercas-app-v3-cggkum7kv-pietros-projects-338208c7.vercel.app).

Adaptador Edge send_position empaquetado con los dos archivos y desplegado exclusivamente en mujwsfhkocsuuahlrssn como versión 186, ACTIVE, digest 5b5b49d9cb84d8bf945f56dcd2e0621e6174493f4ba0a90e878b89b33fb1cd84. verify_jwt=false preservado para su contrato runtime; no se elimina la autenticación del receptor. Pruebas HTTP reales sin coordenadas ni credenciales: receptor web 401 missing_bearer_token; Edge 401 missing_runtime_token. No se usó una credencial artificial ni se reenvió una captura histórica.

GO del bloque solicitado: protección y contratos 4B instalados, con operación GPS 3B y ejecución de retención/archivo apagadas. No fue necesario rollback. El cierre documental posterior no modifica el código certificado. Siguiente pendiente: integrar los lectores 4B mediante contexto autenticado en sus consumidores, sin habilitar retención.
