# FIX-02G.4E — Publicación controlada en origin/preview

## Preparación y controles locales

Leídos /docs y el cierre real 4D. La migración de reconciliación ya está instalada en Preview; este paso no ejecuta SQL adicional ni cambia sus permisos.

El archivo src/test/auth-router.test.js era un archivo **no versionado de cero bytes**, sin entradas en git log --all ni blob rastreado. Se eliminó exclusivamente ese artefacto vacío: no había contenido que restaurar. Las 38 pruebas reales del router siguen en auth-router-boundary.fix02g4c5c1.test.js. No se alteraron exclusiones, suites o expectativas para ocultar fallos.

- `npm test`: **exit 0**, 271 suites y **6569/6569 pruebas** aprobadas; 589.03 s.
- `npm run build`: **exit 0**; advertencias ordinarias de tamaño/Browserslist sin errores de compilación.
- Revisión del diff acumulado de historial offline, recibos, exportación, SQL auditado, router, parser/validación/transporte y endpoint.
- Escaneo de candidatos sin credenciales detectadas. Las tres evidencias remotas brutas de 4D se mantienen locales/no versionadas porque contienen identidades; se publica únicamente public-summary.json sin identidades. Esto no excluye pruebas.
- Rama local preview y origen esperado pmunoz02-max/geocercas-app, sin divergencia con origin/preview antes de los commits. No hay workflows .github que ejecuten migraciones automáticamente; el build no aplica SQL.

## Componentes de publicación

1. Historial offline: normalización/recibos/prerrequisitos, archivado trazable y exportación completa, con sus regresiones.
2. Lector SQL auditado y verificaciones reproducibles del laboratorio; registro en Git del artefacto ya aplicado, sin reaplicarlo.
3. Frontera HTTP: router exterior seguro, identidad, validación de 17 acciones, parser/transporte lossless, endpoint dedicado y regresiones.
4. Documentación, controles de publicación y separación de evidencia remota local.

Los commits de documentación usan [allow-docs]. No se publica evidencia privada de sesión, credenciales, token de servicio o usuario, volcados ni fotos.

## Verificación de deployment y endpoint

Pendiente de registrar el resultado real del push/deployment y las comprobaciones de lectura. No se declara Ready ni validación autenticada antes de realizarlas. Chrome está abierto en Preview, pero todavía no se expone una sesión Chrome utilizable al control del navegador; se ha solicitado su enlace. Las comprobaciones autenticadas no se sustituyen por un bearer inventado ni por consultas SQL adicionales.

Evidencias locales y resúmenes: supabase/verification/operations_reconciliation_fix02g4e. Los logs completos permanecen locales (*.log) y el resultado estructurado recogerá comandos, commits y deployment sin secretos.
