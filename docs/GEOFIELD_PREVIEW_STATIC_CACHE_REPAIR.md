# Preview: reparación de caché estática

4 diciembre2026. Usuario confirma login blanco y error MIME: main-CTIPx7yE.js recibido como text/html. Mismo despliegue por URL directa de Vercel abre login; HTTP público del alias sirve JS válido. operations-sw.js conservaba cualquier200 sin validar MIME, por lo que podía persistir el fallback SPA como módulo.

Reparación Preview-only: validar MIME de JS/CSS en preparación y fetch, ignorar respuesta cacheada incompatible, recuperar con cache reload, conservar solo contenido estático válido y devolver503no-store ante nuevo fallback inválido. Priorizar caché actual reparada. No se borran caches/IndexedDB, no hay nuevas rutas, SQL, permisos ni cambios de autenticación. No se activa anticipadamente el worker: cerrar pestañas antiguas permite relevo natural; se conservan documentos estáticos previos.

17 pruebas del worker: límites de API/credenciales/Producción, preparación offline, recuperación de HTML corrupto, rechazo de fallback nuevo y reutilización offline de JS válido. Paquete publicado previo evaluado en VM con DOM y transporte sintéticos: arranque sin error de módulos; no equivale a piloto autenticado ni prueba Chrome real. Validación de acceso tras publicación pendiente. Fichajes piloto no enviados; jornada de prueba permanece publicada.
