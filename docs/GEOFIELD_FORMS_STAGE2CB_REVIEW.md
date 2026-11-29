# Fase 2C-B — interfaz, API privada y captura offline web

Destino: rama `preview`, Supabase Preview `mujwsfhkocsuuahlrssn`. Requiere la base 2C-A ya aplicada. SQL adicional pendiente de autorización. El código nuevo queda preparado con `formsStage2cReady=false`; Formularios 2B sigue disponible. No se ha actualizado Android ni modificado Producción.

## Resultado preparado

Editor de contrato 2: fotos (hasta 3 por pregunta, 6 por respuesta), ubicación declarada y cantidades con unidad del catálogo canónico. Cambiar un borrador a un tipo nuevo eleva su contrato a 2 y conserva los IDs de pregunta. Una versión publicada se modifica creando otra versión. La unidad publicada conserva ID, etiqueta, símbolo y decimales; el trigger 2C-A vuelve a contrastarlos con la unidad activa de la misma organización. La API valida definiciones y respuestas con el contrato compartido. Las versiones 1 y 2 del piloto existente siguen usando contrato 1 sin reescritura.

Renderer de captura y lectura: acepta cantidades cero, booleanos false, precisión y fecha UTC declaradas de la ubicación. No confunde coordenadas adjuntas con el lugar donde se tomó una foto. JPG/PNG hasta 2 MiB por archivo, con comprobación de firma y hash. Errores rojos por pregunta y guardas frente a campos ocultos. Las fotos se seleccionan explícitamente; no se solicita ubicación solo por adjuntar una foto. La ubicación tiene un control separado.

Guardar respuesta confirma primero la transacción IndexedDB y solo después muestra «Guardado en este dispositivo». Con conexión se intenta sincronizar; también hay un botón explícito de sincronización. Respuesta y fotos se confirman por separado. Tras un timeout, un cambio de identidad o un ACK inválido, se conservan el cuerpo, IDs originales y bytes pendientes. Un rechazo no adapta el payload a otra versión. Reintentar usa el mismo cuerpo; archivar requiere una acción explícita y conserva los datos. Exportar un registro local incluye los bytes pendientes en base64, el esquema original y los recibos disponibles.

El journal 2B no se migra ni se reenvía automáticamente: sus peticiones pendientes se resuelven con su UUID original antes de permitir nuevas operaciones. Las bases de Operations e Incidencias conservan sus namespaces. Se corrigió la limpieza de cambio de cuenta para no borrar pendientes/archivos de Formularios u Operations; se eliminan credenciales y cachés, y se retiran los selectores de identidad offline. Un usuario nuevo no ve la cola del anterior.

## Página de captura local

`forms-offline.html` es una entrada estática separada, sin sesión ni llamadas API. Utiliza únicamente la selección de la última sesión y los formularios que el participante descargó al abrir una captura autorizada. No inicia un envío ni autoriza acceso remoto. Al volver a Formularios se exige sesión válida y el servidor comprueba otra vez membresía, autor, versión y contexto. Una revocación que no podía conocerse offline rechazará el envío y conservará el pendiente.

El botón «Preparar captura sin conexión» descarga ese HTML, sus módulos y estilos con hash. El service worker solo actúa en `preview.tugeocercas.com`; no almacena API, tokens, respuestas de sesión, fotos ni URLs firmadas. IndexedDB guarda respuestas/evidencias por organización y usuario. La página local se puede reabrir sin ejecutar el arranque autenticado de la aplicación; si no se ha preparado el shell o no existen capturas descargadas, no puede inventarlas. Las capturas de más de 30 días requieren descargar de nuevo el contexto. La fecha de aceptación definitiva se decide en el servidor.

El cambio de cuenta elimina la selección local, no los registros pendientes. La página local escucha ese cambio y limpia su vista. Los cambios sin guardar tienen aviso de salida, pero no se afirma autosave de cada pulsación: hay que pulsar Guardar antes de cerrar.

## Fotos privadas y SQL adicional

El SQL propuesto solo crea cuatro funciones; no añade políticas de Storage ni privilegios de tabla:

- `dynamic_photo_context`: helper privado que reutiliza la autorización de la respuesta original; escribir exige autor propio y Operations habilitado.
- `reserve_dynamic_form_photo`: solo service_role. Reserva una identidad/ruta inmutable del manifiesto original; una repetición idéntica devuelve la misma reserva y metadatos diferentes producen conflicto.
- `confirm_dynamic_form_photo`: solo service_role. Comprueba objeto, tamaño y MIME en metadatos de Storage; confirma con tiempo del servidor y registra recibo idempotente y evento sin copiar respuestas. La membresía se verifica antes de devolver un recibo previo.
- `read_dynamic_form_photos`: solo service_role. Solo devuelve evidencias de una respuesta autorizada; un tracker ajeno no puede enumerarlas.

La API verifica bytes JPG/PNG y SHA256, reserva, sube con `upsert:false`, descarga el objeto para comprobar los bytes originales y después confirma. Un conflicto de objeto no equivale a éxito y no causa un overwrite o borrado. El tamaño máximo del POST de una foto es 2,9 MB para el envoltorio base64. Cada foto viaja por separado. El cliente libera bytes únicamente tras confirmar UUID de operación y de evidencia.

La lista de evidencias no incluye rutas ni URLs. Abrir una foto genera una URL de 120 segundos después de comprobar permisos actuales; no se guarda en IndexedDB, CSV ni service worker. El CSV de una respuesta usa la unidad/etiquetas de su versión original, coordenadas declaradas y UUIDs de evidencias, sin fotos ni enlaces privados.

El rollback revisable retira solo estas funciones, conservando 2C-A, respuestas, reservas, objetos y auditoría. Ocultar primero la interfaz si ya estuviera habilitada. No borra datos para simular una reversión completa.

## Validación y límites

SQL ensayado en PostgreSQL 17 aislado con metadatos mínimos de Storage: 32 comprobaciones de rol, autor, organización, manifiesto, reserva concurrente, hash, tamaño/MIME, reintento, revocación, retiro de versión y reversión con historial conservado. Las pruebas de API/Storage usan adaptadores controlados; comprueban orden de operaciones y comparación de bytes. La captura offline usa IndexedDB de prueba y simula desmontaje/reapertura y fallo de almacenamiento. No son una subida real de Storage ni una prueba de cierre offline de navegador físico.

La prueba real queda después de autorizar/aplicar SQL y habilitar el flag: un tracker descarga un formulario contrato 2 con foto, ubicación y cantidad; prepara la página local; desconecta red, guarda, cierra/reabre esa página; reconecta, vuelve a Formularios y sincroniza; verifica una sola respuesta y cada foto privada. Crear una versión posterior no reinterpreta las respuestas anteriores. Probar también un permiso de ubicación denegado y otro usuario/org.

El puente Android sigue siendo 2C-C: requiere transporte fijo, runtime verificado, APK candidata e instalación autorizada sin desinstalar. No se ha habilitado un fallback de credenciales del navegador dentro de la APK v23.

Referencias oficiales consultadas: [subida sin sobrescritura](https://supabase.com/docs/reference/javascript/storage-from-upload), [descarga de objetos privados](https://supabase.com/docs/reference/javascript/storage-from-download). La autorización de negocio permanece en la API/RPC, sin exponer service_role al navegador.

Verificación final: regresión completa 550 pruebas/58 archivos, cero fallos. Tras ajustes de etiquetas/errores, 86 pruebas específicas/11 archivos aprobadas; prueba adicional de POST de foto por tracker y regresión API: 33 aprobadas. Estas ejecuciones se solapan y no se suman. SQL: 32 comprobaciones locales. SHA256 del archivo SQL: D6CF5B34EC0496223333A5980BE776D5C4C3315EE2AA374FC8CAA82052A5C575.

Compilaciones finales Preview: candidata habilitada y publicación deshabilitada correctas. El flag fuente volvió a false. La página local referencia todos sus módulos y estilos con hash; comprobación del inventario de archivos correcta. No equivale aún a instalación del service worker ni subida HTTP en un navegador físico.
