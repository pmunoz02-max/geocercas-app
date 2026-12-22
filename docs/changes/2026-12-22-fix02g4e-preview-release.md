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

## Verificación real de deployment y endpoint — NO-GO

Publicados exclusivamente en origin/preview: 88ba13c9 (historial), 5e86bc64 (SQL auditado versionado), 91b31804 (HTTP) y 603663de (documentación). No se ejecutó SQL remoto adicional.

Vercel confirmó READY para dpl_BLCHraqDPeYdJqA6JRQzLqhWcLsE; inspect identifica target preview, alias https://preview.tugeocercas.com y gitSource.ref preview con SHA 603663de93e633c63cf1f09f1321a1e5e8373ff6. URL del deployment: https://geocercas-app-v3-74ixkulqk-pietros-projects-338208c7.vercel.app.

Chrome finalmente conectado. Se abrió exclusivamente Preview y se utilizó la sesión administrativa existente de Test Limite Org, con clave de sesión del proyecto mujwsfhkocsuuahlrssn. El token permaneció dentro del navegador y no se exportó.

Pruebas HTTP reales, exclusivamente al lector /api/operations-reconciliation:

| Caso | HTTP | Respuesta pública |
|---|---:|---|
| Sin token | 401 | authentication_required |
| GET | 405 | method_not_allowed |
| Bearer inválido, JSON válido | 400 | invalid_json_input |
| Sesión válida, configure de consulta | 400 | invalid_json_input |
| Organización ajena aleatoria | 400 | invalid_json_input |
| UUID de operación inválido | 400 | invalid_json_input |
| Intento de actor en cuerpo | 400 | invalid_json_input |

El rechazo anticipado de todos los cuerpos con bearer constituye un fallo material de transporte en el despliegue. No prueba autorización, aislamiento ni validación de recibos. Hipótesis pendiente: el adaptador Vercel no respeta bodyParser:false reexportado; no se declara causa confirmada ni se modifica la implementación en este paso.

**NO-GO para cerrar 4E.** Pruebas locales y build exit 0; publicación y Ready confirmados. Pendiente corregir el tratamiento de cuerpo crudo en la frontera desplegada y repetir una comprobación autenticada acotada antes del cierre. No se reenvió ninguna operación de escritura, no se invocó Storage ni se modificó IndexedDB. Los conflictos históricos no se archivaron ni borraron. Producción y main no se tocaron.

Las respuestas públicas observadas no incluyen stack, SQL, secretos ni detalles internos. No se afirma validación Android o Producción. Los dos fallos privilegiados SQL previamente aceptados no se reclasifican ni se ejecutan de nuevo.