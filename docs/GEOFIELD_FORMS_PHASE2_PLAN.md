# Fase 2 — formularios dinámicos configurables

Destino: rama preview y Supabase Preview mujwsfhkocsuuahlrssn. Ningún SQL nuevo se aplica sin autorización del archivo exacto. Producción, facturación y seguimiento GPS permanecen fuera del cambio.

## Base inspeccionada y reutilización

No hay catálogo de formularios, versiones ni respuestas en Preview. `field_visits.document` es un documento de visita, no una definición versionada; Incidencias tiene observaciones, evidencias y operaciones propias. No se reutilizarán esas filas para almacenar respuestas ajenas ni se alterará su significado.

Se reutilizarán identidad Auth/runtime verificada, membresía canónica de org_members, permisos owner/admin/tracker, patrón de API Preview, UUID idempotente y respuesta persistida, transacciones durables de IndexedDB, preparación de fotos y entrega privada autorizada, y exportación segura. Operations aporta referencias a órdenes/participantes y unidades; Incidencias conserva sus estados y autorizaciones. La validación genérica queda en `lib/dynamic-forms.js`, compartida por futuro editor, renderer y servidor.

El backend de Incidencias también atiende Producción: no se cambiarán sus rutas activas para introducir formularios. El futuro handler de Forms se conectará al router existente con puerta doble de entorno y proyecto Preview, sin abrir otra función Vercel innecesaria. La APK v23 solo conoce sus puentes actuales: Forms necesitará un puente fijo y validado; no se usarán sus credenciales desde JavaScript ni se habilitará un fallback que eluda esa restricción. Una APK candidata se presentará antes de instalar.

## Incrementos y aceptación

| Etapa | Entrega | Puerta |
|---|---|---|
| 2A | Contrato compartido, catálogo y versiones cerradas | Validador probado; SQL de fundación autorizado y verificado |
| 2B | Editor/publicación administrativa y respuestas ligadas a una versión, inicialmente en orden de trabajo | Roles y referencias verificadas, idempotencia, versión original conservada, captura web y CSV |
| 2C | Fotos/coordenadas/unidades, cola durable y puente Android | Evidencia privada, repetición sin duplicados, cierre/reapertura offline físico y reconexión |
| 2D | Integración universal con Incidencias/geocercas y cierre de piloto | Permisos del contexto conservados, condiciones y exportación completas, regresión de módulos y ES/EN/FR |

No presentar toda Fase 2 como terminada tras aplicar 2A. Fotos, coordenadas, unidades, respuestas, editor visual y captura offline aún no están implementados por esta primera entrega. El SQL de respuestas y vínculos se presentará por separado antes de 2B/2C.

## Contrato v1 de definición

Documento JSON con `schema_version: 1`, `title`, descripción opcional y entre 1 y 50 campos. Etiquetas y ayudas usan ES/EN/FR; ES es obligatorio y sirve de fallback cuando falta otra traducción. No se traducen automáticamente las respuestas del trabajador.

Cada campo tiene ID estable, tipo, etiqueta y `required` booleano. Tipos iniciales: texto, número, fecha, fecha/hora UTC, selección simple, selección múltiple y booleano. Texto con límite explícito de 1 a 2.000 caracteres; opciones con entre 2 y 30 IDs únicos; números finitos acotados a ±100.000.000, con 0–6 decimales y min/max opcionales. Las definiciones del validador no superan 48.000 bytes UTF-8. IDs de campos y opciones: minúsculas ASCII, números y guion bajo, hasta 40 caracteres; no se aceptan claves de prototipo.

Una condición `visible_if` solo compara igualdad con una pregunta anterior booleana o de selección simple. No puede apuntar a sí misma o a una pregunta posterior. Si la pregunta controladora está oculta, su dependiente permanece oculto. No hay JavaScript, HTML ejecutable, fórmulas o expresiones arbitrarias. El futuro renderer mostrará las etiquetas como texto y eliminará expresamente del borrador los valores de campos que pasen a ocultarse, antes de someterlo a validación.

La validación no convierte texto en número ni elimina datos silenciosamente. Rechaza respuestas a campos desconocidos u ocultos, opciones inexistentes, multiselecciones repetidas, fechas imposibles, valores fuera de límites y tipos incorrectos. Cero y false son respuestas válidas. Fechas: YYYY-MM-DD; fecha/hora: ISO UTC con Z, segundos y hasta tres decimales. La futura interfaz deberá indicar la zona y convertir explícitamente, sin interpretar horas ambiguas de forma silenciosa.

Los tipos foto, coordenadas y unidad requerirán un incremento del contrato o extensiones explícitas antes de publicarse. No se aceptan como texto opaco para eludir la validación. El catálogo existente de unidades se reutilizará; se conservará su significado en la versión.

## Versiones y publicación

Una definición editable es draft; publicada, su identidad, número y contenido quedan inmutables. Editar un formulario publicado crea una nueva versión; no reescribe la anterior. Puede haber varias versiones publicadas: publicar una nueva no retira automáticamente las anteriores. Solo hay un borrador por formulario. Los estados usan timestamps del servidor y revisión optimista. El hash SHA256 se calcula sobre la representación JSONB del servidor, no sobre JSON serializado por el navegador.

Cada futura respuesta se referirá por FK a la versión exacta y conservará su hash, autor original, contexto, captura declarada y recepción del servidor. El cliente no podrá cambiar la versión de un pendiente para hacer que pase una validación nueva. Retirar explícitamente una versión impedirá nuevas respuestas según la política de aceptación de 2B; un rechazo conservará el pendiente para resolución explícita. No se borran respuestas antiguas ni se reinterpretan con el esquema vigente.

Las guardas SQL de 2A comprueban estructura básica e inmutabilidad; no sustituyen el validador semántico completo. No hay API ni RPC pública de edición/publicación en 2A. Antes de abrirlas en 2B, la API deberá validar el contrato completo, y la escritura privilegiada deberá volver a comprobar organización, rol y contexto. No confiar en validación exclusiva del cliente.

## Captura, evidencias e idempotencia previstas

La futura operación se guardará atómicamente con org, autor, UUID estable, versión y cuerpo original antes del envío. Mismo UUID y contenido devolverá la confirmación original; contenido diferente será PT409. El cambio de identidad no enviará ni mostrará pendientes ajenos. El motor durable común debe mantener namespaces y bases existentes, sin migrar o reiniciar las colas de Operations/Incidencias.

Guardar una respuesta no incrementará cantidades de trabajo automáticamente. Los avances y su revisión siguen siendo explícitos. Vincular una respuesta con orden, incidencia o geocerca requiere autorización sobre ese contexto en cada petición y referencias compuestas por organización. La membresía en una cuadrilla no concede acceso adicional.

Fotos: reutilizar preparación y patrón de reserva/confirmación privada, con metadatos de respuesta/campo y UUID estable; no reutilizar permisos de un bucket ajeno para autorizar otra entidad. Ni el CSV ni el caché contendrán URLs firmadas permanentes. Coordenadas serán declaradas con precisión y fecha, sin atribuirles prueba de trabajo o de dónde se tomó una foto. La aceptación de respuestas y de adjuntos se conciliará por separado sin borrar bytes ante timeouts ambiguos.

## Pruebas por completar antes del cierre

Dos organizaciones y roles; cambio de membresía/runtime; publicación concurrente y edición de versión publicada; pendientes de versión antigua; error de validación sin pérdida; UUID repetido/cuerpo alterado; ramas condicionales y valores ocultos; texto, límites, fechas y decimales; fotos parciales; reapertura offline y reconexión; exportación paginada, fórmulas CSV y datos de versiones distintas. UI ES/EN/FR y Android físico se validarán además de pruebas unitarias/SQL.
