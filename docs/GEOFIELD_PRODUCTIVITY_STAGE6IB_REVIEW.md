# 6I-B: API autenticada de plantillas compartidas

Preparada el 12 de diciembre de 2026, America/Guayaquil. Requiere la base 6I-A aplicada en Preview. No introduce interfaz ni modifica las preferencias locales 6E.

## Comportamiento

Ruta /api/productivity-templates a través del router existente: POST recibe org_id, operation_id y comando cerrado create/update/retire. UUID de plantilla estable y expected_version decimal textual (0 al crear, versión vigente al cambiar). Nombre y motivo normalizados; definición v1 validada. Una edición agrega revisión, no sobrescribe. Retirada terminal conserva definición e historia. Identidad de actor siempre derivada de Auth y membresías vigentes, no del cuerpo.

GET permite list, detail y operation. Lista por UUID de plantilla, última revisión por identidad; detalle histórico descendente por versión, ambos con páginas de 25 y cursor explícito. No es una instantánea entre páginas: se verifica estado actual en cada petición. Los cambios insertados detrás del cursor requieren volver a la primera página. Recuperación por UUID de operación solo para el actor original actualmente autorizado; otros administradores pueden consultar el detalle compartido, no recuperar un recibo ajeno.

## Atomicidad y seguridad

Dos RPC SECURITY DEFINER con search_path vacío, solo EXECUTE service_role y comprobación interna de claim de servicio. Autoridad de gestor derivada de organización activa/no suspendida y membresías vigentes en ambas tablas. Esto responde al patrón de servidor del proyecto: no se usan claims de usuario editables ni se da acceso directo a tablas/helpers. Límites lock_timeout 2 s/statement_timeout 15 s. Se rechazan aislamientos distintos de READ COMMITTED para evitar snapshots antiguos tras esperas.

Orden de bloqueos: organización (exclusivo al escribir, compartido al leer), membresías y órdenes seleccionadas por ID. El bloqueo de organización serializa UUID de operación, versión esperada, nombre y cupo. Mismo UUID y comando normalizado retorna el recibo original incluso tras revisiones posteriores; actor/comando alterado produce conflicto. Antes de crear/editar se comprueba el conjunto completo de órdenes del mismo org con locks; ninguna selección parcial. No se congelan versiones productivas: son filtros reutilizables y ejecutar un informe exige lectura nueva.

Lista/detalle comprueban referencias actuales y devuelven orders_available/usable. Una referencia ausente o trasladada impide cargar el conjunto completo; conserva solo la definición original en la auditoría y no lee datos de otra organización. Revisiones antiguas y retiradas nunca son utilizables. Retirar y recuperar un recibo se permiten aun con referencias ausentes para no bloquear conservación/cierre. El futuro cliente 6I-C debe comprobar usable y volver a validar el catálogo antes de aplicar filtros; un recibo por sí solo no habilita uso.

HTTP exclusivo Preview con URL Supabase exacta, Bearer Auth, gestores, rechazo de runtime tracker, no-store/private y revalidación de identidad al responder. Body 20 KB, respuesta 600 KB, plazo de petición 25 s y cancelación. Respuestas SQL verificadas rigurosamente: identidad, operación/comando, fechas/versiones textuales, esquema, orden de página y cursor. No devuelve detalles internos. Resultado POST incierto (timeout, transporte o recibo inválido): retry_same_operation=true, recuperar por GET y conservar UUID/comando. Si se revoca identidad después de una escritura, no revela recibo y exige conservar el UUID. Un timeout HTTP no prueba cancelación de la transacción remota.

## Validación y alcance

36 controles aprobados en PostgreSQL nativo Windows 17.12, localhost, base temporal con esquema mínimo sintético y borrado específico al terminar. Carreras de versión esperada, mismo UUID, nombre, último cupo 99→100 y revocación durante espera; historia de 28 revisiones/paginación; referencias ausentes; lectura compartida; recibo ajeno; denegaciones; rollback API/reaplicación conservando historia y fuentes. No reproduce todos los triggers o configuración de Supabase/PostgREST. El verificador separado valida respuestas SQL reales con el contrato JS, sin archivos privados como dependencia de las pruebas unitarias.

177 pruebas JavaScript aprobadas en cinco archivos (60 nuevas de API/ruta/cancelación); compilación Preview aprobada y comprobaciones de sintaxis/diff correctas.

Evidencias en outputs/GEOFIELD_PRODUCTIVITY_STAGE6IB_NATIVE_TESTS.json, NATIVE_FIXTURE.json, TESTS.json y BUILD.txt. No hay piloto remoto de esta API todavía. Las pruebas previas 6I-A WASM no se presentan como concurrencia; aquí se utiliza PostgreSQL nativo con sesiones independientes.

## Entrega y siguiente paso

SQL exacto revisable outputs/GEOFIELD_PRODUCTIVITY_STAGE6IB_REVIEW.sql. Reversión en supabase/verification/productivity_shared_templates_stage6ib_rollback.sql, elimina solo funciones nuevas sin CASCADE y conserva toda la historia 6I-A. SQL NO aplicado y código NO publicado. Requiere autorización independiente de archivo/proyecto y commit/preview. Después verificar catálogo vacío y denegaciones remotas; piloto positivo con sesión e interfaz en 6I-C, sin crear plantillas remotas por esta preparación.

No genera informes, despacha trabajos, activa cron, captura ubicación, modifica órdenes/avances ni cambia APK, Producción o facturación. Costos con clientes reales, revisión global de Inicio y pilotos físicos continúan diferidos.

Reproducción local: ejecutar productivity_shared_templates_stage6ib_native.py con la ruta de un clúster PostgreSQL 17 dedicado cuyo data_directory sea <ruta>/data y puerto loopback 5432 (credencial local en local-test.password). El script valida directorio/destino, crea una base productivity6ib_native_<sufijo> y elimina exclusivamente esa base. Luego ejecutar productivity_shared_templates_stage6ib_contract.mjs con el NATIVE_FIXTURE.json generado. Las pruebas Vitest no dependen de ese archivo ni de credenciales locales.

Contrato cruzado: seis respuestas reales del PostgreSQL nativo (recibo, dos páginas de catálogo y tres vistas/páginas de historial) aceptadas por el validador JS. La preparación masiva del historial inicialmente superó el timeout del verificador; se sustituyó por 27 peticiones independientes sin alterar límites ni SQL de producto.
