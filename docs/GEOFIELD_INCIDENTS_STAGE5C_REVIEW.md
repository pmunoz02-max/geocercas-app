# Incidencias 5C — editor de catálogos y piloto web

2026-11-30. Exclusivamente rama Preview y Supabase `mujwsfhkocsuuahlrssn`. No requiere SQL nuevo. Editor integrado bajo «Catálogos de incidencias» dentro del módulo existente, disponible para owner/admin web. No se muestra a trackers ni en el puente Android; el servidor5B sigue siendo la autoridad de acceso.

## Entrega

Editor de categorías y subcategorías con código estable, nombres ES/EN/FR, activación/desactivación, versión, motivo y auditoría antes/después. ES obligatorio, traducciones opcionales con fallback; errores en rojo por campo y de servidor. Código y padre no se cambian. Si el padre tiene hijos activos, la respuesta explica que deben desactivarse primero, sin cascadas automáticas. Registros inactivos e historial siguen visibles para administradores. Fechas locales con zona, versiones descendentes y paginación explícita de listas/historial, sin afirmar que una página es todo el catálogo.

El catálogo aún no sustituye las cuatro categorías del formulario de incidencias ni reclasifica registros antiguos. Vincular incidencias nuevas con catálogo/snapshots requiere una entrega posterior compatible; no se introducen campos que5B/legacy no acepten. No cambia el seguimiento de personas, vehículos, GPS, formularios, coberturas, jornadas ni facturación.

## Recuperación y aislamiento

Cliente dedicado usa authFetch con identidad esperada y el contrato5B. Valida organización, entidad, cursor, versiones y coincidencia entre detalle y último evento. Las respuestas tardías se descartan al cambiar cuenta/organización o cerrar el editor. Los catálogos solo se administran con conexión; los borradores no enviados no son persistentes.

Antes de enviar una mutación se conserva el comando completo y UUID en IndexedDB por organización/cuenta. Reserva atómica entre pestañas. Una respuesta incierta bloquea nuevos cambios y permite reintentar exactamente el mismo envío tras recargar, exportarlo o archivarlo conservando datos; archivar no revierte una operación ya aceptada en el servidor. Un rechazo definitivo inicial permite corregir; un reintento denegado o un operation_conflict conserva el comando para revisión. Sin reintentos automáticos ni credenciales almacenadas en el journal. Si el almacenamiento falla, no se envía el cambio.

Se extrae el mecanismo transaccional común a commandJournal.js. Jornadas conserva el nombre y versión de su base existente y sus exports; el catálogo usa una base separada. No se migran ni mezclan los pendientes de jornadas/incidencias.

## Validación

99 pruebas relevantes aprobadas: cliente/editor nuevo, almacenamiento, scopes, identidad tardía, conflictos, traducciones y regresión de Incidencias/API/Jornadas. Repetición final7/7 del editor después de limpiar mensajes antiguos al iniciar una acción. Build Preview correcto. Seis casos Chrome aislados ES/EN/FR × escritorio/móvil con frontend/IndexedDB reales y HTTP/identidad simulados: errores rojos, respuesta perdida, recarga, replay con mismo UUID/cuerpo, una mutación/un evento, auditoría y cero desbordamiento horizontal o errores de navegador. Imágenes marcadas como simulación, inspeccionadas visualmente. Fixtures temporales y servidor local retirados antes de compilar/publicar.

No se confunde esa simulación con validación Auth o Android. Piloto siguiente con sesión owner existente de Test Limite Org: crear categoría/subcategoría claramente marcadas PILOTO5C para flotas, editar nombre con motivo, comprobar rechazo de padre con hijos activos, desactivar hijo/padre, comprobar historial y recarga; conservar las filas inactivas y su auditoría sin borrar ni crear cuentas/sesiones Auth. Conciliar contra el baseline de0 catálogos/journal/eventos nuevos,1 incidencia,1 evento antiguo y26.644 posiciones. Resultado del piloto se registra al terminar.

Artefactos del espacio de trabajo: outputs/GEOFIELD_INCIDENTS_STAGE5C_TEST_RESULT.json, UI_FINAL_RESULT.json, VISUAL_RESULT.json y capturas desktop/mobile ES/EN/FR. Sin SQL, APK, dependencias nuevas ni Producción. Reversión de código no borra catálogos o auditoría; desactivación conserva el historial. No usar el rollback de5B sobre un catálogo ya utilizado.

2026-11-30 — 5C publicada en Preview, runtime 4548e146b3fb8fefce8dd26e85a014fd121db8a7 y Vercel confirmado correcto. Piloto con sesión owner web existente de Test Limite Org: crear categoría/subcategoría PILOTO 5C de flotas, editar con motivo, errores rojos de requeridos/motivo y bloqueo del padre con hijo activo, desactivar hijo/padre y verificar persistencia tras recarga. Conciliación SQL de solo lectura: cinco operaciones y cinco eventos; categoría inactiva v3 y subcategoría inactiva v2, últimos after_state iguales a filas actuales. Hashes de incidencia/configuración iguales; una incidencia y un evento antiguo. Posiciones aumentaron de 26.644 a 30.411 durante el trabajo: no se afirma invariancia ni causa; el piloto no escribió GPS. Las filas de prueba se conservan inactivas con auditoría. 99 pruebas relevantes, repetición final UI 7/7 y seis casos visuales simulados aprobados; replay por respuesta perdida validado con HTTP simulado, distinto del piloto autenticado normal. Sin SQL nuevo, APK, usuarios/sesiones Auth nuevos ni Producción. Catálogos aún no vinculados a captura de incidencias nuevas. Evidencia GEOFIELD_INCIDENTS_STAGE5C_WEB_PILOT_RESULT.json.
