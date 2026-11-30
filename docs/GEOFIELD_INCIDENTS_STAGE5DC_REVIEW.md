# Incidencias 5D-C — selector y piloto web

2026-11-30. Solo Preview `mujwsfhkocsuuahlrssn`. Reutiliza API/SQL5B y5D-B ya instaladas; no requiere SQL nuevo, APK ni cambios de Producción. Selector habilitado en web Preview/DEV con identidad conocida y sin puente nativo. El modo inicial conserva categorías anteriores; el usuario elige «Clasificación → Catálogo de la organización» para una captura universal. No se altera el contrato de clientes Android actuales.

## Captura e historial

Categorías/subcategorías activas con traducción ES/EN/FR y fallback ES, código y versión visibles. Subcategoría opcional. Selección nueva solo lista tras cargar la página de hijos; cambiar categoría elimina el hijo anterior. Páginas explícitas, sin afirmar completitud; cargar más no cambia el hijo elegido. Recargar catálogo exige elegir de nuevo, sin sustituir versiones de un borrador silenciosamente. Se valida organización, padre, orden/cursor y datos recibidos; no se cachean autores ni auditoría administrativa. El editor ya indica que la captura web puede usar el catálogo.

Lecturas web usan catalog=1 y muestran snapshots históricos en lista/detalle, con fallback legacy. No cambian severidad, estados, medidas ni evidencia. Esta entrega no modifica CSV, mapa o estadísticas antiguos, que aún usan la categoría legacy; su presentación universal requiere una entrega compatible posterior. La selección no acredita presencia ni horas de trabajo.

## Pendientes y límites offline

Se conserva la base IndexedDB existente y versión1: comando/UUID/organización/cuenta/selección/versiones/fotos originales antes de enviar. Los cachés de catálogo se separan por cuenta/org/padre y solo permiten elegir entre páginas ya guardadas cuando falta conexión. La versión se valida en servidor al sincronizar; el caché no prueba vigencia ni permite abrir la aplicación desde cero sin recursos disponibles. No se añade service worker ni se certifica arranque de la web sin red.

Reconocimiento de una captura con catálogo exige id,operation_id,observation_id y selección/versiones coincidentes antes de retirar el pendiente o enviar fotos. Una respuesta perdida conserva el mismo envío. Rechazos400/401/403/404/409/422 de captura con catálogo pausan sus reintentos automáticos y muestran error rojo. Permite reintentar exactamente ese comando, exportarlo o archivarlo conservando datos/fotos. Archivar no revierte algo ya aceptado por el servidor; no elimina el registro local ni produce una captura corregida. No hay reclasificación/UUID nuevo automático. Logout borra cachés pero conserva pendientes/archivos por su scope.

Cambios de cuenta/org/puente desmontan el panel para descartar respuestas tardías; solicitudes del selector se cancelan y tienen límite30s. La cola sigue soportando envíos legacy sin catálogo. Se retiró una declaración duplicada de validación del cliente del editor para conservar una sola validación estricta y se verificó su regresión.

## Verificación

131 pruebas relevantes aprobadas: selector, recarga offline, errores/pausa, reintento idéntico, reconocimiento inválido, archivo/fotos/logout, aislamiento de identidad, puente nativo, idiomas, paginación, editor/API/cola/transporte/informes legacy. Build Preview correcto,2580 módulos. Seis casos Chrome aislados ES/EN/FR × escritorio/móvil con frontend/IndexedDB reales y HTTP/identidad/GPS sintéticos: error rojo por selección faltante, respuesta perdida, recarga, mismo comando reenviado, una incidencia confirmada, nombres históricos y cero errores/desbordamiento. Capturas marcadas SIMULACIÓN; inspeccionadas escritorioES y móvilFR. Fixtures/servidor local retirados antes de compilar/publicar.

Artefactos outputs/GEOFIELD_INCIDENTS_STAGE5DC_TEST_RESULT.json, SELECTION_TEST_RESULT.json, VISUAL_RESULT.json y capturas desktop/mobile. Estas pruebas no sustituyen el piloto web autenticado. Piloto previsto con sesión existente de Test Limite Org: categoría/hijo claramente PILOTO5DC, selección/captura con ubicación autorizada, confirmación, recarga, renombrado sin alterar snapshot y cierre conservando historial. No crear cuentas ni sesiones Auth ni extraer credenciales. Si la sesión/UI o permiso GPS requieren intervención, registrar el bloqueo concreto y no declarar completada la captura real.

Estado de este registro: implementación y pruebas preparadas; publicación y piloto autenticado en curso. La herramienta encontró la sesión GeoField, pero detectó actividad manual del usuario y detuvo los clics. Sin escritura remota5D-C al preparar este documento. Fase5 sigue parcial.
