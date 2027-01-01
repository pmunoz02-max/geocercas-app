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
