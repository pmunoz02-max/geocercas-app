# Evolution 2B.5B - Ejecucion real detenida por fallo material

El usuario completo la verificacion Vercel y amplio expresamente la autorizacion a la migracion auditada 2B.5A. Este registro sucede al preflight detenido, que se conserva como evidencia historica.

Destino exclusivo Supabase Preview mujwsfhkocsuuahlrssn; rama preview. Autorizadas 2B.3/2B.4/2B.5A, commit/push/deployment Preview y piloto acotado Test Limite Org sin ubicacion nueva. Produccion, main, DEMO, reparaciones y Promote excluidos.

Preflight de Vercel completado por UI: URL coincide con mujwsfhkocsuuahlrssn.supabase.co; claves anon/service_role con ref de Preview y rol esperado comprobados sin copiar valores ni archivos de credenciales. La lectura de claims sirve como comprobacion de configuracion, no reemplaza la autenticacion real de la RPC. No se modificaron claves. Indicador GEOFIELD_GEOFENCE_WRITES_ENABLED=false creado como Config, solo target Preview y gitBranch preview; Production/Development excluidos. Guardado confirmado por Vercel. No se pulso Redeploy de un deployment anterior.

Se reutilizan las 7184/7184 pruebas completas y build exit 0 de 2B.5A. Hashes de las tres migraciones revisados sin cambios. Remoto origin/preview sincronizado con el HEAD inicial 7d83a714. No archivos de entorno, secretos u outputs se incluyen en el commit.

Contadores iniciales y huellas en outputs/EVOLUTION_2B5B_PREFLIGHT_RESULTS.json: Test Limite Org tiene 2 canonicas, 1 activa, 0 legacy/mapas/asignaciones tracker, 2 versiones geometricas y 2 de referencias, sin discrepancias detectadas. Antes de instalar se contrastaran las huellas actuales; el piloto podra agregar solo registros sinteticos autorizados, conservando historia.

## Resultado: NO-GO

Se completo la verificacion de Vercel y la autorizacion adicional de 2B.5A. El bloqueo anterior ya no es la causa de parada. El despliegue seguro OFF se publico, pero la lectura autenticada de la organizacion falla con 403 antes de alcanzar el gate SQL. Por el runbook se detiene la secuencia en el paso 1: **no se instala 2B.3, 2B.4 ni 2B.5A y no se activa ni ejecuta el piloto**.

## Commit y deployment real

- Commit funcional publicado solo a origin/preview: `b6b1e23be8fdfbf3d902394a5afa25711cdb2a13`.
- Vercel Preview **Ready**, deployment `dpl_8oYw6urdVTBWsQqrRUbe2b47X8Qz`, fuente branch preview y SHA exacto acreditados por UI.
- URL del deployment: https://geocercas-app-v3-6h3hyrwwv-pietros-projects-338208c7.vercel.app. Alias preview.tugeocercas.com asignado a ese deployment.
- Respuesta real legacy acredita `X-Api-Version: geocercas-api-evolution-2b5a`.
- El aviso global de Node 20 discontinuado no fue un fallo del build: el deployment tuvo Node Version Override y termino Ready. No se modifico la configuracion global de Node ni Produccion.
- Se publicara/documentara el cierre en un commit solo de docs; el SHA y Ready finales se registran en outputs/EVOLUTION_2B5B_EXECUTION_RESULTS.json y en la entrega final, sin crear una cadena de commits autorreferentes.

## Evidencia HTTP real

Pruebas mediante la sesion existente de Chrome en preview.tugeocercas.com, obteniendo el token solo dentro de su mismo origen, sin copiarlo a chat, archivos o herramientas externas. No se modifico el estado de la pagina ni IndexedDB.

| Solicitud | Estado | Resultado |
| --- | ---: | --- |
| GET legacy sin token | 401 | missing_token |
| GET legacy con sesion administrativa real y org exacta | 403 | forbidden |
| GET canonico con la misma sesion y org | 403 | forbidden |
| POST canonico con UUID deliberadamente invalido | 403 | forbidden |
| POST legacy con UUID deliberadamente invalido | 403 | forbidden |

Los POST son comprobaciones seguras del gate previas a SQL, no creaciones de prueba. El UUID invalido impide una mutacion incluso si la configuracion del gate fuese distinta a la esperada. El rechazo sucede en autorizacion; **no se presenta como un 503 acreditado del gate ni como una escritura confirmada**. Ningun reenvio ni confirmacion automatica.

## Causa confirmada, sin reparacion

La cuenta administrativa tiene exactamente un owner vigente en memberships y un owner activo en org_members de Test Limite Org. La org esta activa/no suspendida. No hay contradiccion ni revocacion que reparar.

`public.organizations` tiene RLS habilitado y SELECT concedido a authenticated, pero **cero politicas**. Por ello el JWT de usuario ve cero filas. La nueva frontera 2B.2/2B.5A usa ese JWT para verificar organizacion antes de crear un cliente privilegiado; `organization.data=null` produce 403/forbidden.

Se contrasto con una simulacion PostgreSQL **BEGIN READ ONLY / SET LOCAL ROLE authenticated / request.jwt.claims / ROLLBACK**, usando el actor real de la sesion: memberships visibles=1, org_members visibles=1, organizations visibles=0, auth.uid coincide y transaction_read_only=on. Esta simulacion no es una emision de JWT ni una prueba de firma; complementa el 403 real del navegador. No se cambio ningun rol persistente ni se escribieron datos.

La fixture local concedia SELECT sobre organizations sin reproducir esta RLS real; por eso las 7184 pruebas y 20 escenarios HTTP locales de 2B.5A no demostraban esta condicion de Preview. Las migraciones auditadas solo cierran el dominio geofences/geocercas/mapa; no agregan lectura de organizations. Instalarlas no resolveria este 403. No se anade una politica nueva ni un fallback service_role fuera del paquete autorizado.

## Parada segura e integridad

- GEOFIELD_GEOFENCE_WRITES_ENABLED permanece **false**, target Preview, gitBranch preview, sin Production/Development.
- Writer, scope y readiness siguen ausentes. No se invoco apply_migration ni una RPC de escritura. No corresponde ejecutar REVOKE sobre funciones inexistentes; no se ejecutaron scripts de recuperacion SQL inaplicables.
- Se conserva el codigo seguro OFF; no se hace rollback a un deployment con lecturas privilegiadas o DML antiguo.
- Contadores y cinco huellas de filas/historial **identicos** antes y despues: 2 canonicas, 1 activa; 0 legacy/mapas/asignaciones tracker; 2 versiones geometricas y 2 de referencias. Cero geometrias invalidas, divergencias JSON/geom, fuentes/mapas no verificables y flags legacy discrepantes.
- No geocercas o asignaciones de piloto creadas; no cuotas alteradas; no correspondencias/estados reparados. No acciones sobre kg/tm o colas offline.
- No acceso a datos de DEMO, cambios en main/Produccion ni Promote to Production.

Evidencia sin secretos en outputs/EVOLUTION_2B5B_EXECUTION_RESULTS.json, ademas del preflight previo. No se repite npm test/build: el unico cambio funcional desplegado es el paquete 2B.5A ya validado; el cierre de esta parada modifica solo DOCS. Vercel vuelve a compilar y se verificara Ready del cierre.

## Siguiente paso necesario

Corregir y probar la lectura autorizada de estado de organizacion contra la RLS real, con actor/org/rol/aislamiento y revocacion equivalentes al contrato aprobado. Requiere una entrega acotada de diseno/correccion antes de reintentar el rollout; no cambiar membresias, desactivar RLS ni usar una credencial privilegiada como fallback para ocultar la ausencia de filas. Mantener el gate OFF hasta resolver y acreditar esa correccion.
