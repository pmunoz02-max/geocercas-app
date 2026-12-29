# Evolution 2D.1 — Autoridad canónica: laboratorio y recuperación

Este procedimiento se ha preparado para uso local. **No autoriza instalación remota ni activación.** Mantener separación Preview/Producción; nunca main/DEMO ni promoción. [Implementación y resultados](changes/2026-12-28-evolution-2d1-canonical-authority-local.md).

## Paquete

- Migración: `supabase/migrations/20261228220000_evolution_2d1_canonical_authority_preview.sql`.
- Verificación solo lectura: `supabase/verification/evolution_2d1_verify.sql`.
- Rollback operativo: `supabase/verification/evolution_2d1_rollback.sql`.
- Recuperación explícita: `supabase/verification/evolution_2d1_recover.sql`.
- Suite: `python supabase/verification/evolution_2d1_local.py`.

El arnés usa exclusivamente contenedor propio de nombre aleatorio, red none, sin puertos PostgreSQL ni URL de conexión remota; datos inventados y eliminación del contenedor al terminar. Las pruebas HTTP usan loopback y adaptador local, no PostgREST remoto. No montar volúmenes con datos reales ni añadir credenciales.

## Orden local certificado

1. Instalar fixture sintético y los cuatro contratos auditados 2B.3, 2B.4, 2B.5A y FIX01 de organización activa, en ese orden. El arnés reutiliza las fuentes originales sin editarlas.
2. Ejecutar las regresiones certificadas 2B con sus verificadores originales. Recuperar su parada operativa usando el procedimiento 2B antes de aplicar 2D.
3. Registrar snapshot de fuentes, mapas, referencias e historial; confirmar disponibilidad 2B. El preflight 2D aborta ante definición no revisada o instalación repetida.
4. Aplicar únicamente la nueva migración 2D dentro del laboratorio. El DDL es atómico; una precondición fallida no debe dejar instalado parte del paquete.
5. Ejecutar `evolution_2d1_verify.sql`. Exigir ready=true, authority_revision=evolution-2d1-v1, ACL/guards correctos y cero capacidades residuales. Snapshot de negocio idéntico tras instalar.
6. Ejecutar los casos nuevos y HTTP locales. Los errores de proyección deben revertir ambas representaciones y versiones; no dar por confirmado un resultado desconocido ni reenviarlo.
7. Ensayar parada, recuperación fallida y recuperación segura; comparar snapshot de datos/historia. El arnés hace estos pasos y elimina su contenedor.

## Rollback operativo

Para una futura instalación Preview (requiere autorización independiente), primero gate API `GEOFIELD_GEOFENCE_WRITES_ENABLED=false` y esperar peticiones en curso; nunca cerrar Storage ni borrar IndexedDB. Confirmar proyecto exacto `mujwsfhkocsuuahlrssn` antes de cualquier SQL remoto autorizado.

Aplicar el archivo `evolution_2d1_rollback.sql`: revoca entrada de escritura para service_role/anon/authenticated/PUBLIC y exige ready=false. Conserva RLS, funciones endurecidas, identidades, proyecciones y todo el historial. La lectura autorizada permanece disponible. Los superusuarios de instalación siguen siendo una frontera de confianza, igual que en 2B.

No revertir a las definiciones antiguas del escritor/puente: reintroducirían la sobrescritura. No eliminar físicamente la migración ni sus tablas/funciones sin diseño de reemplazo e inventario de consumidores. No DROP CASCADE, backfill o restauración de ACL permisivas.

## Recuperación controlada

Mantener gate OFF. Corregir la causa mediante otra entrega revisada si procede. Ejecutar `evolution_2d1_recover.sql` solo con autorización: el GRANT y la comprobación completa están en la misma transacción; cualquier guard/definición/ACL incorrectos abortan y dejan EXECUTE revocado. Ejecutar el verificador 2D. Comparar integridad; no restaurar datos antiguos ni repetir operaciones de resultado desconocido. Activación del gate y piloto remoto son pasos posteriores no autorizados por este documento.

El verificador/readiness 2D sustituye la expectativa de hash del escritor 2B; los verificadores 2B permanecen como evidencia histórica y se ejecutan antes de instalar 2D, no como criterio para restaurar un escritor antiguo.

## Ejecución posterior autorizada 2D.2

El usuario autorizó expresamente inspección, instalación única, publicación Preview y piloto en la entrega posterior. [Estado real y evidencias](changes/2026-12-29-evolution-2d2-preview-rollout.md). Las prohibiciones de instalación anteriores describen el alcance local de 2D.1, no revocan esa autorización posterior.
