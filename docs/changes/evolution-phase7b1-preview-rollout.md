## Cierre 7B.1 — GO Preview web

Piloto tracker real completado con pmunoz02@gmail.com (49715346-0f7b-4f81-9286-c27000263c0b). Chrome conectado abrió inicialmente otra membresía tracker; se seleccionó pruebatugeo mediante el selector autorizado de Formularios. Organización ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a, correspondencia documentada en el cierre 2B/2C, sin inferir vínculos por nombre.

Contexto ready, role tracker, isAdmin false, isAppRoot false. Sin enlace /admins ni navegación administrativa; disponibles módulos tracker de Formularios/Operaciones/Fichajes/Incidencias. Formularios cargó en el ámbito seleccionado sin captura, preparación offline ni sincronización manual. GET del lector administrativo /api/auth?route=tracking-latest para esa misma organización respondió **403**; no se leyó el cuerpo ni coordenadas. Credenciales permanecieron en la sesión del navegador y no se exportaron. No se activó GPS.

Se reutilizan Ready/SHA/alias de 9af77a96 y el piloto owner → admin → owner ya acreditado. **GO para cerrar 7B.1 en Preview web e iniciar 7B.2 local.** No se certifica un nuevo flujo Android o toda la matriz de permisos; se conservan pruebas previas del servidor. Las secciones inferiores registran el rollout y pendientes históricos, sustituidos por este cierre.

Evidencia local sin credenciales ni coordenadas: outputs/GEOFIELD_EVOLUTION_7B1_TRACKER_PILOT.json y actualización del resultado de deployment en la carpeta de trabajo. 3B/retención/archivo sin cambios. Sin SQL remoto, commit/push/deploy en este cierre.

## Verificación posterior de la corrección — admin GO, tracker pendiente

Corrección publicada en 9af77a96cb94c4f7ec7702ce1472c556dd94ffa3. Vercel dpl_8LTBc1Xzi1vDv7PQ5DqL4GsVjwoR READY; SHA, rama preview y alias preview.tugeocercas.com coincidentes. HTML público y Chrome cargan main-DZ_MsVpS.js. Target no production. Sin activar flags ni SQL remoto.

Piloto real: owner en ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a; selección de 28b86cea-e91d-4926-8770-755fbc31a5d1 termina ready, role admin, isAdmin true, misma cuenta y sesión; vuelta a la organización original termina owner y conserva sesión. No se fabrican roles, no se borró almacenamiento ni se alteraron datos. Se respetó actualización SW mediante cierre/reapertura, sin recarga forzada.

**GO despliegue y comprobación administrativa. Piloto completo pendiente de sesión tracker real; 7B.2 NO iniciado.** La cuenta disponible solo tiene owner/admin en sus tres organizaciones. Se necesita acceso tracker auténtico antes de dar GO global. Evidencia reproducible local: outputs/GEOFIELD_EVOLUTION_7B1_DEPLOYMENT_RESULT.json en la carpeta de trabajo; sin credenciales ni coordenadas.

# Evolution 7B.1 — Publicación y comprobación breve Preview

## Publicación inicial

Commit 48c8db2446bd3a6b668188bbacaf49de7774e12d, publicado solo en origin/preview. Vercel dpl_3pfdKe6fcZeotMbVFX4AbCGTkhTh READY, proyecto prj_XAitX89OyfR7Jh79yZw4Mi1O3TmM, branch preview, target no production, alias preview.tugeocercas.com y alias de rama asociados. Sin SQL remoto ni promoción.

Chrome conservó la sesión SDK administrativa pruebatugeo@gmail.com. Se respetó aviso SW: cierre de la pestaña en lectura y reapertura, sin forzar activación ni borrar almacenamiento. Frontend 7B.1 cargado main-DS1OYvlD.js y contexto ready observado, con owner en organización seleccionada y admin en otra. Sin consultar coordenadas para este piloto.

## Regresión material observada y corrección

El cambio a una organización con membresía admin aceptó la persistencia, pero terminó unavailable. GET /api/auth/session devuelve authenticated:false cuando no hay cookie; la cuenta conservaba una sesión SDK verificada. La selección exigía solo el GET por cookie, aunque bootstrap ya soportaba SDK autenticado sin cookie. No es una falta de membresía ni se resuelve con fuentes legacy.

readOrganizationSelection reutiliza readClientOrganizationContext únicamente ante HTTP satisfactorio con authenticated:false y sin motivo de rechazo. Revalida getUser, actor y membresías activas bajo RLS; exige que el destino siga presente antes de guardar preferencia/aplicar contexto. 401/403/503, cookie explícitamente inválida, respuesta corrupta o revocación no activan recuperación. Se conserva la cancelación por generación/actor.

Pruebas nuevas focalizadas: **10 aprobadas, exit 0**, dos archivos. Se usó filtro por nombre para ejecutar nueve contratos nuevos y la regresión React nueva; las 27 pruebas anteriores del archivo React no se repitieron (no se eliminaron ni cambiaron expectativas). No se repitieron las 219 aprobadas. Build Preview exit 0, 2.846 módulos, 8.09 s, main-D6ss0yKl.js. Misma advertencia Browserslist/opciones de compilador, no bloqueante.

Comando:

~~~text
npm test -- src/test/organization-selection.evolution7b1-preview.test.js src/test/auth-context.evolution7b1.test.jsx -t 'SDK selection|HTTP .*never triggers|explicit expired cookie|SDK revocation|SDK membership denial|invalid HTTP JSON|fresh cookie membership|Preview SDK switch'
~~~

## Estado del piloto

NO-GO provisional para iniciar 7B.2 hasta republicar la corrección y verificar selección admin y sesión tracker reales. La sesión administrativa disponible no tiene membresías tracker; no se fabrican, añaden ni simulan roles. No se ha iniciado código 7B.2. Evidencia posterior se añadirá sin repetir las 219 pruebas.

Sin modificación de datos GPS/colas/historial, SQL remoto o tablas/APIs. 3B, retención y archivo no cambiados; permanecen OFF según cierre vigente. Producción/main/DEMO intactos.
