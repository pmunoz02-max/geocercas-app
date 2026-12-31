# Fase 5 - validacion tracker y bloqueo de cierre

2026-12-30. Solo Preview, rama preview; base publicada 520b67bb (funcional c51a7312). Se reutiliza toda la evidencia administrativa previa y 104/104 pruebas locales; no se repiten mapas administrativos, compras o descargas. Sin cambios SQL, funcionales, permisos, datos ni Produccion.

## Sesion y metodo

Chrome conectado con pmunoz02@gmail.com, actor 49715346-0f7b-4f81-9286-c27000263c0b y rol Tracker visible. Las solicitudes de prueba usan exclusivamente el cliente Supabase y la sesion autenticada existentes dentro de la pagina. Nunca service_role, tokens artificiales, credenciales copiadas o modificaciones de IndexedDB. Solo GET/SELECT de id, org_id y user_id; no se consultaron coordenadas ni payloads ajenos.

El selector mostraba inicialmente 28b86cea-e91d-4926-8770-755fbc31a5d1; se intento seleccionar pruebatugeo, pero la seleccion no se conservo tras navegar. Las comprobaciones de datos usaron expresamente org_id ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a. No se afirma que la UI mantuviera la organizacion pedida. Se deja esta observacion de contexto separada del fallo confirmado de lectura.

## Evidencias nuevas

1. La ruta administrativa /dashboard redirige al tracker a /tracker-gps, segun el guard existente. No se aceptaron permisos de ubicacion ni se realizo una captura de prueba; la pagina se dejo en /inicio. No se certifica el arranque operativo del seguimiento.
2. GET /api/auth?route=tracking-latest&org_id=pruebatugeo con la identidad tracker: HTTP 403 forbidden, sin items.
3. Misma API para Test Limite Org: HTTP 403 forbidden, sin items.
4. Misma API en pruebatugeo enviando x-gps-user del propietario: HTTP 403 forbidden, sin items. No es posible concederse acceso administrativo cambiando ese encabezado.
5. Lectura directa autorizada de public.positions en pruebatugeo: HTTP 200, cinco registros, todos de la propia identidad/organizacion. Compatibilidad legacy conservada.
6. Lectura directa de public.tracker_positions filtrada por pruebatugeo: HTTP 200, nueve registros; no todos pertenecen al actor autenticado.
7. Confirmacion minima, sin repetir el conjunto: filtro org_id=pruebatugeo AND user_id<>actor, LIMIT 1, HTTP 200 y una fila de otro actor en la misma organizacion. Filtro propio equivalente: HTTP 200, cero filas canonicas propias. Cero propio no se interpreta como un fallo de persistencia ni se recrean las capturas retiradas.

## P5-TRACKER-01 - bloqueo material de aislamiento

Severidad alta para el cierre solicitado: el tracker puede consultar identificadores de registros GPS de otro actor de su organizacion mediante el acceso directo de datos. La restriccion de interfaz y el 403 de la nueva API administrativa no protegen por si solos ese camino. No se ha demostrado acceso a otra organizacion ni se afirma una descarga de coordenadas ajenas; las pruebas se limitaron a identificadores.

La observacion es real, no un escenario teorico. No se atribuye al nuevo lector ni a una politica concreta sin inspeccionar el contrato desplegado. No se propone ocultarla agregando solo un filtro de usuario en frontend: ese filtro se puede omitir en otra solicitud. No se modifican las RLS ni grants bajo la instruccion actual.

## Conclusion

NO-GO para certificar y cerrar el primer bloque de Fase 5. Se mantiene el GO administrativo ya acreditado, con el bloqueo de aislamiento ahora explicito. Ninguna de estas evidencias autoriza ampliar permisos, modificar SQL o iniciar cobros. Los controles de privacidad de insercion, marcas antirreintentos y estados OFF de 3B/retencion/archivo permanecen sin cambios; no se repiten sus auditorias.

## Siguiente bloque acotado

Prioridad 5B: resolver P5-TRACKER-01 antes de activar nuevos derechos o limites comerciales. Inspeccionar exclusivamente metadatos actuales de SELECT/RLS/grants de tracker_positions y consumidores legitimos; no repetir el inventario completo. Definir lectura tracker propia en organizacion autorizada y lectura administrativa por membresia/rol vigente. Conservar el acceso legacy autorizado, las asignaciones, revocacion y las lecturas administrativas certificadas.

Si se requiere SQL, presentar primero estructura actual, cambio minimo propuesto, impacto y rollback. No implementar una correccion solo en UI ni revocar indiscriminadamente permisos que usan lectores legitimos. Aceptacion focalizada: tracker lee sus filas; otro actor de la misma org no aparece; otra org no autorizada no aparece; API administrativa sigue 403 para tracker; administrador autorizado conserva 200; sin escrituras GPS, recibos o datos sinteticos remotos.

La uniformidad de derechos efectivos, overrides empresariales y consumo del alcance 5B previamente preparado se conserva como siguiente trabajo compatible, pero su activacion no precede al cierre de este bloqueo. No cambia el plan maestro ni introduce Fase 6, tarifas, compras, retencion o archivo.
