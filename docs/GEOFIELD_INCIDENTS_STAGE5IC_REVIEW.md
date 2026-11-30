# 5I-C: interfaz de configuración de formularios por incidencia

30 de noviembre de 2026. Solo web Preview, sobre SQL5I-A/5I-B ya autorizado y aplicado. Sin SQL adicional ni cambios en Producción, APK, GPS o captura de respuestas.

Sección desplegable «Formularios por tipo de incidencia» en Incidencias, exclusiva de gestores web owner/admin verificados. Los trackers y runtime nativo no la reciben. Permite elegir categoría activa, subcategoría opcional, formulario activo y versión publicada, crear un vínculo activo y consultar su revisión/historial. El motivo es obligatorio y los errores de campos y servidor se muestran en rojo. La categoría, formulario, versión y hash de un vínculo no se editan: se desactiva y se crea otro. Se puede reactivar si el servidor aún lo permite.

Se reutilizan los catálogos y formularios existentes. Directorios paginados completos con validación de organización, padre, orden, duplicados y límite10000; versiones borrador/retiradas no se ofrecen para nuevos vínculos. Los vínculos y su historial se cargan por páginas de100. El historial muestra actor, motivo, estados antes/después y hora local con zona explícita. Las etiquetas actuales del directorio sirven de ayuda visual; las identidades/versiones/hash originales quedan conservados, sin prometer snapshots de nombres de catálogos para esta configuración.

Journal IndexedDB separado por cuenta y organización, reserva atómica de un solo comando pendiente y operación/revisión/payload inmutables. El envío ocurre después de conservar el comando. Un fallo de almacenamiento impide escribir. Error, timeout, conflicto o respuesta incorrecta conservan el comando; reintentar envía exactamente el mismo. Confirmación válida elimina el pendiente; se puede exportar o archivar conservándolo. Archivar no revierte cambios del servidor. Cambiar de cuenta/organización desmonta la vista y descarta lecturas tardías. La administración requiere conexión; no se anuncia captura offline en este módulo.

El texto visible aclara que configurar el vínculo no integra todavía la captura de respuestas en incidencias. Los formularios de órdenes de trabajo, respuestas, fotos, catálogos previos e incidencias permanecen sin cambios funcionales.

Validación:147 pruebas de cliente/interfaz/API y regresión aprobadas;9 de interfaz repetidas tras ajustar nombres accesibles de los selects. Seis vistas simuladas ES/EN/FR escritorio/móvil, sin errores JS ni desbordamiento global; validación roja, respuesta perdida, recarga y reenvío idéntico con un vínculo y tres revisiones. Se inspeccionaron visualmente las seis capturas etiquetadas como simulación. Build2596 módulos aprobado. Evidencia GEOFIELD_INCIDENTS_STAGE5IC_TEST_RESULT.json y GEOFIELD_INCIDENTS_STAGE5IC_VISUAL_RESULT.json.

Antes del piloto remoto: vínculos/eventos/operaciones0; hashes incidents `da67fe7a4f2f554ff6b0ab9696777a7a`, respuestas `310c4eab207d372e7b68e4fbe6337482`, triage `4c62de9354b0a614f870ef1b41a91568`, acciones `41df5eba13922d0bb18262a902e8316d`.

Publicación y piloto autenticado pendientes al preparar este registro. Piloto previsto: sesión owner existente Test Limite Org de Preview, categoría de prueba explícita si hace falta, vínculo de formulario publicado, desactivación/reactivación e historial conservado, comprobación tras recarga y conciliación remota. No solicitar GPS, subir fotos ni registrar nuevas incidencias.
