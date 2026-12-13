# 6I-C: interfaz de plantillas compartidas de productividad

Preparada el 12 de diciembre de 2026, America/Guayaquil. Consume exclusivamente la API 6I-B ya aplicada/publicada en Preview. No requiere SQL nuevo.

## Comportamiento

Panel independiente ES/EN/FR en Productividad, separado de las plantillas locales 6E. Consulta explícita de catálogo paginado y detalle/historial de versiones; estados activo/retirado, fecha local, autor y motivo. Editor guarda las órdenes/agrupación seleccionadas arriba, informe simple (período fijo opcional) o comparación con dos períodos explícitos, formato/idioma/zona preferidos y motivo obligatorio. Crear, actualizar y retirar presentan una revisión antes del envío. La actualización exige cargar antes la versión vigente; usa expected_version textual y muestra conflictos sin sobrescribir.

Cargar hace una nueva lectura del detalle, comprueba la misma revisión y el conjunto completo de órdenes contra el catálogo actual, aplica todos los filtros o ninguno. Retira informes anteriores y exige Consultar productividad/Comparar cantidades de forma explícita. La comparación se abre con sus cuatro fechas cargadas, sin consulta automática. Formato, idioma y zona son preferencias conservadas/visibles: no fuerzan idioma de la app ni disparan una descarga. Los filtros locales de fecha solo representan segundos enteros; períodos de mayor precisión se rechazan al cargar sin redondear ni cambiar filtros. Su detalle/historia y retirada siguen accesibles.

## Operaciones y conservación

Antes del POST se reserva un único comando inmutable por org/usuario en IndexedDB geofield-productivity-template-commands-v1. UUID y comando completo se conservan hasta confirmar o archivar. Abrir/reabrir solo recupera datos locales, sin reenvío automático. Resultado incierto: consultar recibo GET; el botón de reintento hace GET primero y POST del mismo comando únicamente si recibe 404. Un 403, timeout o respuesta inválida no cambia el UUID ni borra el pendiente. Confirmar comprueba identidad, comando persistido y recibo validado antes de liberar el slot. Fallo de almacenamiento impide enviar un comando nuevo.

Cerrar/cambiar identidad/cambiar filtros/cargar plantillas/cambiar conectividad cancela lecturas y descarta respuestas tardías. Cambiar filtros invalida la revisión; una escritura ya confirmada por el usuario conserva su comando aprobado y puede terminar, sin sustituirlo por filtros nuevos. Los comandos reservados permanecen en su ámbito. Un comando de otra pestaña ya reservado bloquea crear otro; archivar verifica el UUID en la misma transacción para no archivar el comando nuevo de otra pestaña. El guard opcional se añadió a commandJournal sin cambiar el comportamiento de sus consumidores previos.

Logout conserva pendientes y archivos de este almacén, incluso si falla su comprobación; no guarda tokens, credenciales o resultados de informes. La ayuda indica usar un dispositivo de confianza. Archivar conserva el comando y libera el slot, pero no cancela un posible efecto remoto. Los archivados permanecen visibles y permiten consultar su recibo, sin botón de reenvío. Historial de servidor y retirada son inmutables según 6I-A/B.

## Validación y alcance

Validación: 138 pruebas aprobadas en 8 archivos, build Preview aprobado y diff check correcto. Pruebas locales: cliente HTTP/contrato, scope, reserva concurrente, reapertura, confirmación/archivo con UUID, logout real, almacenamiento fallido, doble envío/reintento, GET antes de POST, recuperación sin segundo POST, filtros/precisión, carga de comparaciones, expected_version, retirada, respuesta tardía y claves ES/EN/FR. Regresiones de Productividad, comparaciones, plantillas locales/logout y colas previas incluidas. Evidencias outputs/GEOFIELD_PRODUCTIVITY_STAGE6IC_TESTS.json y GEOFIELD_PRODUCTIVITY_STAGE6IC_BUILD.txt.

QA Chrome con transportes de memoria claramente marcados SIMULACIÓN/SYNTHETIC QA/DONNÉES SYNTHÉTIQUES: catálogo/detalle ES, revisión de retirada a 390px, formulario/error FR y revisión/confirmación EN. Texto legible y controles accesibles; se corrigieron separadores Unicode mal codificados. No se afirma persistencia nativa ni envío real a partir de esa visual. Tamaño del navegador restaurado, pestaña y archivos/servidor temporales retirados. La persistencia IndexedDB y sus fallos se probaron con fake-indexeddb y cleanup real de logout, no todavía con sesión web de Preview.

## Piloto propuesto

Publicar el commit de entrega autorizado en preview. En sesión administrativa real pruebatugeo@gmail.com, exclusivamente Test Limite Org: crear «PILOTO 6I-C — plantillas compartidas» con una orden existente, cargar sus filtros sin informe automático, verificar lectura tras recarga/otra pestaña, actualizar nombre con motivo y retirar conservando tres revisiones. Comprobar cero pendientes locales al confirmar y fuentes intactas. Si hay conflicto o respuesta incierta, recuperar el mismo UUID, sin generar operaciones de reemplazo a ciegas. No enviar ubicación. Una sesión real no prueba por sí sola todos los permisos ni la colaboración de dos cuentas distintas; esos aislamientos ya tienen pruebas de API y PostgreSQL nativo 6I-B.

UI NO publicada; piloto real NO ejecutado. Sin SQL, APK, informes generados, nuevas automatizaciones, permisos de membresía, facturación ni Producción. Costos comerciales, revisión global de Inicio y pilotos físicos siguen diferidos.
