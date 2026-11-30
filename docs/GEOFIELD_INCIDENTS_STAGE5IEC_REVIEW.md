# GeoField 5I-E-C — interfaz de fotos y piloto web

Implementación Preview; sin SQL nuevo ni cambios en Producción/APK. Captura mediante renderer compartido, tipos JPG/PNG, 2MiB por foto y máximo de la pregunta. Solo muestra selector cuando photos_supported=true. Reutiliza validación de requeridos y condiciones; cero/false se conservan.

Antes de enviar se reserva atómicamente en IndexedDB la respuesta junto con fotos base64/SHA256 e IDs de operación estables. Scope organización/usuario/incidencia. Solo se retira el comando tras confirmar respuesta y todas las fotos. Si una foto falla, se informa que la respuesta ya está confirmada y se conserva todo para reintentar/exportar/archivar. La reapertura reutiliza exactamente los cuerpos e IDs, incluso si se perdió la confirmación HTTP. No añade avances de trabajo. El archivo local incluye bytes; no se guardan enlaces privados. No se afirma captura offline: se requiere conexión al registrar y reintentar; borradores sin enviar no son durables.

Histórico readonly con definición original, metadata de cada foto y estado pendiente/confirmado. URLs solicitadas solo por acción del usuario, verificadas contra origen Supabase y ruta exacta de la foto, no persistidas. Caducan en UI antes del plazo120s y pueden renovarse. Error de imagen retira el enlace e informa cómo abrirlo otra vez. Las horas locales separan captura y recepción del servidor.

Validación: 208 pruebas API/UI/cliente/journal/renderer aprobadas; seis vistas sintéticas ES/EN/FR, escritorio/móvil, inspeccionadas sin desbordamiento ni errores de página. Simulación de pérdida de respuesta de foto después de commit, recarga y reintento: una respuesta y una foto, mismos cuerpos/IDs, bytes conservados, 0/false y lectura privada visibles.

Piloto real pendiente: imagen sintética generada PILOTO-5IEC-SINTETICA.png, sin fotos personales ni EXIF/GPS. Se reutilizará incidencia piloto5I-D-C en Test Limite Org; una configuración nueva con foto se vinculará sin alterar la respuesta histórica. No se solicitará otra ubicación. Publicación y conciliación se registran al completar.
