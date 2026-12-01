# Fase 7E — Historial y descarga de informes privados

2026-12-01. Entrega de lectura exclusivamente Preview; no necesita SQL nuevo. Continúa7D sin activar cron, borrados, entregas externas, APK/GPS, facturación ni Producción.

## Cambio visible

En Productividad, owner/admin dispone de «Historial de informes privados» sin seleccionar órdenes ni abrir el modo de piloto. Cargar/actualizar historial es explícito. Cada solicitud muestra formato, fecha local, agrupación, cantidad de órdenes y un botón para consultar su estado real. El status=requested del registro inmutable7B no se confunde con el estado7C/7D: hasta consultar no se afirma que haya un archivo listo.

El detalle admite aún no ejecutada, reserva, espera, agotamiento, conflicto, cancelada, fallida y archivo confirmado. Muestra intentos, fechas de reserva/reintento y las últimas acciones; avisa si solo existen las últimas50. Solo un estado succeeded con manifiesto comprobado permite descargar. Textos ES/EN/FR con el mismo conjunto de claves; fechas en la zona local visible.

La descarga consulta de nuevo el manifiesto bajo permisos actuales y utiliza el endpoint privado7D. El navegador verifica tipo, tamaño, cabecera de hash y SHA256 de los bytes antes de crear el archivo. También admite transporte comprimido/chunked sin confundir longitud comprimida con bytes finales. No genera URLs públicas ni incluye rutas/tokens de Storage en el manifiesto público.

## API y coherencia

GET /api/automation?org_id=UUID&mode=artifact&id=JOB_UUID usa la RPC read_operation_automation_artifact ya autorizada/aplicada7D. Se valida el documento interno antes de exponer solo id,format,byte_size,sha256,source_sha256,verified_at. Misma verificación web owner/admin, organización, identidad, denegación runtime tracker y no-store. Una sola RPC de lectura, sin reintentos internos. No se añade ninguna escritura HTTP ni grant.

Historial usa la paginación existente7B de50 registros. Mantiene snapshot/cursor opaco, orden por fecha/ID descendentes y comprueba identidades, duplicados y continuidad entre páginas. «Cargar más» es explícito; máximo1000 solicitudes en memoria con aviso cuando se alcanza el límite, sin afirmar que se leyó todo el historial. Una nueva actualización reinicia el corte de paginación. Se conserva el límite conocido de una instantánea temporal de registros inmutables, no una transacción MVCC retenida entre peticiones.

Cambiar de usuario u organización desmonta el historial, aborta lecturas y descarta respuestas tardías. Un401/403 posterior retira la lista y detalle protegidos. No almacena el historial ni archivos privados en sessionStorage/localStorage; el piloto7D separado conserva únicamente sus identificadores como antes. Se bloquea Android/runtime en página/cliente y servidor. La página sigue ausente fuera de Preview, salvo desarrollo local.

Se extrajeron uuid/instantes y validación de ejecución a módulos puros compartidos con el servidor; sus rutas antiguas reexportan para mantener compatibilidad. La comprobación de bytes se comparte con el piloto7D. No se duplica un validador permisivo ni se importa Auth del navegador en Node.

## Verificación y cierre

212 pruebas aprobadas: historial/API/metadatos, paginación, integridad, cambio de organización, revocación, respuesta tardía, ausencia de ejecución al montar, locales y regresiones7B/7C/7D/piloto/Productividad. La fixture SQL de paginación se transforma mediante el validador real del servidor antes de probar el cliente, incluyendo el cursor opaco del contrato HTTP. Build Vite aprobado,2625 módulos; advertencias conocidas de tamaño de bundle y Browserslist antiguo. Sin nuevas dependencias.

Publicada en Preview, runtime96afb66acf29c6630c5f19f722479e0d6a6f8eb2. Piloto Chrome owner en Test Limite Org: dos solicitudes en orden descendente, hora America/Guayaquil y ambos estados succeeded con1/3 intentos. CSV2041 bytes y XLSX15263 bytes descargados y verificados con WebCrypto y hashes locales coincidentes. Conciliación posterior conserva2 jobs/2 fuentes/2 artefactos/2 objetos y attempts1/version4. UI real en ES; EN/FR cubiertos por pruebas automatizadas. Sin SQL nuevo ni escrituras del piloto7E.

Esta entrega es historial/lectura/descarga. Crear solicitudes desde una interfaz general, cancelar/reintentar desde esa interfaz, programación horaria, entrega y limpieza automática siguen fuera de7E; el trabajador manual y los controles del piloto7D conservan su alcance anterior.

