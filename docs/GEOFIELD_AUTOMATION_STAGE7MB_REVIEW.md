# 7M-B: solicitud transaccional desde plantilla

En preparación local, 2026-12-13. Solo Preview; SQL remoto pendiente de autorización exacta.

Dos RPC de servicio: crear/repetir una solicitud con su procedencia inmutable y recuperar el recibo por operación del mismo actor. La autorización verifica ambas membresías y organización vigente; bloqueo de organización antes de la operación y las fuentes. La solicitud y su vínculo se crean juntos o se revierten juntos. No se adoptan solicitudes antiguas.

Repetir una operación devuelve el recibo original antes de comprobar versiones actuales; cambios de actor, plantilla, revisión, huella o solicitud producen conflicto. Recuperar exige permisos actuales y no consulta fuentes actuales. Resumen CSV/XLSX exclusivamente; HTTP/interfaz y piloto real corresponden a 7M-C. Sin cron, ejecución, generación ni entrega. Las funciones privilegiadas solo se conceden a service_role; ninguna tabla ni helper se abre.

## Contrato y permisos

Entrada exacta: plan 7M-A con organización/actor, revisión UUID, número de versión decimal como texto, SHA256 y solicitud canónica. Sin parámetros libres para sustituir formato, idioma, zona horaria, período o selección. El servidor coteja identidad/huella y el trigger 7M-A valida la revisión vigente, definición y versiones de las fuentes. El número de versión de la plantilla tiene hasta 18 dígitos; las versiones de órdenes conservan bigint como texto.

Respuesta: origin inmutable, versión completa de plantilla (puede tener otro autor administrativo) y recibo de la solicitud con evento original. Los validadores JavaScript comprueban relaciones entre los tres documentos, contexto, operación, parámetros y tiempos con microsegundos. Las huellas se derivan en PostgreSQL; el validador JS verifica formato/coherencia, no constituye una firma criptográfica independiente. `execution_enabled:false` describe que este endpoint no ejecuta; el estado `requested` del recibo original no es el estado posterior del trabajador.

Las funciones SECURITY DEFINER tienen search_path vacío y permisos limitados a service_role para atravesar tablas cerradas. Exigen el claim de servicio y dos membresías administrativas actuales del actor explícito. La futura capa HTTP debe obtener ese actor de la sesión autenticada, nunca del cuerpo del cliente. El helper de recibo permanece privado, SECURITY INVOKER y sin EXECUTE para roles de aplicación. No cambia RPC previas, RLS ni permisos de tablas.

## Recuperación y errores

Recuperación por organización/actor/operación original; otra persona no recibe el registro. Un recibo se mantiene tras editar/retirar la plantilla o variar las fuentes. Una autorización revocada impide tanto repetir como recuperar.

PT409: operación o revisión incompatible; 40001: aislamiento no admitido o fuente desactualizada. No renovar versiones silenciosamente. 55P03: espera de bloqueo limitada a dos segundos. Ante timeout/pérdida de respuesta, la siguiente capa deberá recuperar primero la misma operación y solo reenviar el mismo plan/UUID si no hay recibo; nunca generar un UUID nuevo para el reintento. P0002: no encontrado; 42501: denegado; 22023: entrada/tipo no admitido. READ COMMITTED obligatorio.

La reversión elimina solo las dos RPC y el helper; conserva todas las solicitudes, eventos, fuentes y vínculos. No se aplica aquí la reversión de 7M-A sobre una tabla con historia.

## Validación

Aprobados: 65 controles PostgreSQL 17.12 nativo (sesiones independientes), 165 pruebas JavaScript en cuatro archivos, seis verificaciones del contrato con recibos reales del PostgreSQL local y build Preview. Las carreras incluyen mismo UUID/planes distintos, revisión de plantilla, cambio de fuente y revocación; el timeout acotado se recupera con el mismo UUID. Reversión y reaplicación conservan recibos e historia; fuentes restauradas y funciones previas mantienen sus huellas. No equivale a piloto remoto autenticado, pendiente para 7M-C. Evidencias privadas: outputs/GEOFIELD_AUTOMATION_STAGE7MB_NATIVE_TESTS.json, GEOFIELD_AUTOMATION_STAGE7MB_NATIVE_FIXTURE.json, GEOFIELD_AUTOMATION_STAGE7MB_JS_TESTS.json y GEOFIELD_AUTOMATION_STAGE7MB_BUILD.log. Datos sintéticos, sin mutaciones remotas.

Referencias revisadas el 13 de diciembre: [funciones y privilegios Supabase](https://supabase.com/docs/guides/database/functions) y [changelog](https://supabase.com/changelog.md); sin cambio relevante identificado para estas funciones PostgreSQL.
