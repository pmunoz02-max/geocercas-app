# Formularios 2B — paquete para revisión

Destino exclusivo propuesto: Supabase Preview **mujwsfhkocsuuahlrssn**, rama preview.
SQL **no aplicado**. SHA256: **7F95B7DA304808CE3A8C406D3718F1268A3047238133BA71918E2D4DD3D1D488**.

## Entrega preparada

- API `/api/forms` reutilizando la función auth existente, con puerta de entorno/proyecto y autenticación/membresía canónica de Operations. Producción devuelve 404 antes de abrir la base de datos. No se agrega otra función Vercel.
- Editor visual administrativo: título y etiquetas ES/EN/FR, siete tipos de pregunta, obligatoriedad, opciones, límites numéricos/texto y condiciones sobre preguntas anteriores. IDs estables se conservan al editar/clonar. Las versiones publicadas no se editan; los cambios de borrador sin guardar bloquean publicación.
- Crear borrador, publicar, crear otra versión, retirar una publicada y activar/desactivar catálogo. Publicar otra versión no retira automáticamente las anteriores.
- Asignar una versión publicada a una orden. Solo una versión activa del mismo formulario por orden; cambiar de versión exige desactivar la asignación anterior. La asignación conserva su versión y contexto para siempre.
- Captura web por participantes vigentes: validación compartida cliente/servidor, condiciones, cero/false válidos, hash de esquema, autor original y captura declarada separada de recepción del servidor. No incrementa ni aprueba avances de Operations.
- Respuestas inmutables, historial propio para tracker y completo por organización para owner/admin. Vista de una respuesta y CSV de esa respuesta con las etiquetas/opciones de su versión original, sin mezclar respuestas de otras versiones.

La entrada de formularios sigue deshabilitada mediante `formsStage2bReady=false` hasta aplicar y verificar el SQL autorizado. El editor y la captura aún no están disponibles para el piloto real. Habilitarlos después forma parte de 2B ya solicitada; no requiere otra migración distinta del archivo revisado.

## SQL concreto

Dos tablas nuevas: `dynamic_form_assignments` y `dynamic_form_responses`. Relaciones compuestas por organización/versiones, índices de acceso por orden, asignación y autor, y unicidad parcial de asignación activa por formulario/orden. Añade una referencia única compuesta a las versiones de 2A para soportar esas FK.

Dos funciones públicas de lectura/escritura, `read_dynamic_forms` y `save_dynamic_form`, con EXECUTE solo para service_role. Helper de contexto y funciones de trigger sin EXECUTE para roles de aplicación; todos los search_path vacíos. Las nuevas tablas tienen RLS habilitada y cero GRANT directos incluso para service_role.

Reutiliza `operations_requests` y `operations_events`, con namespace `forms` en el hash y acciones `forms:*`. Amplía el CHECK de tipos de evento para form/form_version/form_assignment/form_response, conservando los anteriores. No crea otro ledger. El evento y la respuesta de confirmación contienen metadatos de enlace, no otra copia de las respuestas completas.

La escritura comparte el bloqueo por organización, valida rol vigente y serializa idempotencia. Mismo UUID/cuerpo devuelve la confirmación original; alterarlo produce PT409. La identidad se comprueba antes del replay. El contexto, su versión, estado, hash y participante se vuelven a comprobar dentro de la transacción para evitar carreras con publicación o asignación. Un administrador no puede responder por un trabajador ajeno.

Las guardas SQL protegen contexto, formato básico, autoría e inmutabilidad. La validación semántica completa de preguntas/respuestas se ejecuta en el backend con `lib/dynamic-forms.js`, usando la definición obtenida de la base, nunca la remitida por el cliente para una respuesta. Ningún cliente recibe credenciales service_role ni puede ejecutar esas RPC directamente como authenticated/anon. El acceso directo privado con service_role es una frontera de confianza del backend, no una API para clientes.

## Límites y conservación

2B es web y requiere conexión. Un diario local separado por organización/usuario conserva cada petición antes de enviarla; timeout o confirmación ambigua permite reintentar el mismo UUID sin reescribir el cuerpo. Las peticiones fallidas pueden exportarse o archivarse conservando sus bytes. No se envían peticiones nuevas si el almacenamiento durable falla. Una confirmación seguida de fallo al refrescar se identifica expresamente como confirmada, para evitar volver a guardar la misma respuesta.

Esto no acredita captura general offline: caché del editor/esquemas, persistencia completa de borradores offline, fotos, coordenadas, unidades y puente Android pertenecen a 2C. El runtime nativo se rechaza explícitamente en esta entrega. La APK v23 no se actualiza ni se modifica.

Una versión retirada o una asignación desactivada bloquea nuevas respuestas, sin cambiar las anteriores. Una confirmación ya persistida sigue siendo idempotente si el actor mantiene acceso; no se cambia automáticamente a una versión nueva. Nueva captura declarada: ventana de 30 días y hasta 5 minutos futuros, comprobada en el servidor. Las fechas/horas de respuestas son datos declarados, no prueba de trabajo ni de presencia.

Las listas se paginan completas con detección de páginas duplicadas/ciclos y límite explícito de 1.000 páginas: se muestra error, no se trunca en silencio. El CSV de esta entrega corresponde a una respuesta individual; no pretende exportar todo el catálogo o todas las respuestas. Comparte escape de CSV con Operations, incluye versión/hash y protege celdas de fórmula. Excel puede requerir delimitador coma.

## Pruebas

- **496 pruebas aprobadas en 50 archivos** de la regresión completa de la aplicación, incluidas API y permisos, editor, condiciones, journal por identidad, mismo UUID después de timeout, diferenciación entre fallo de guardado y fallo de refresco, y aislamiento del endpoint en Producción.
- **47 comprobaciones SQL locales** en PostgreSQL 17 con dependencias mínimas: autoría, dos trabajadores, separación de respuestas, FK y roles, hash, timestamps, publicación/asignación/retirada, lectura del esquema original, respuestas inmutables, concurrencia de publicación y envío, paginación y RLS.
- Reversión vacía ensayada en otra base; conserva 2A y Operations. Reversión con historial rechazada.

Las pruebas API usan adaptadores controlados y las pruebas SQL son locales; no son una prueba HTTP real con sesión del usuario contra Supabase. La validación visual, autenticación desplegada y piloto real quedan pendientes de aplicar el SQL y habilitar la entrada en Preview. No se han creado fixtures remotos, usuarios ni organizaciones para este trabajo.

## Aplicación, reversión y piloto

SQL transaccional, lock_timeout 5 s y statement_timeout 30 s. No activa organizaciones ni crea formularios/respuestas de negocio. No modifica filas de órdenes, avances, cuadrillas, GPS, Incidencias o facturación. Debe verificarse el hash y el destino antes de ejecutar.

El rollback revisable elimina 2B solo si sus tablas y eventos no contienen historial; conserva la fundación 2A. Si hay datos, revertir/ocultar la interfaz y conservar el esquema. Nunca borrar evidencia para forzar la reversión. Autorizar la instalación no autoriza un borrado posterior con datos.

Tras autorización: aplicar el archivo exacto, verificar grants/RLS/asesores, habilitar API/editor/captura web y desplegar Preview. Piloto: crear inspección simple, publicar v1 y asignarla a una orden de prueba; un participante responde; publicar v2 y cambiar la asignación; comprobar que la primera respuesta y su CSV siguen usando v1. El administrador debe ser participante de la orden si quiere responder por sí mismo; no se suplantará la identidad del móvil. Producción, main y planes quedan fuera de alcance.

Compilación final Vite: correcta. Comprobación ES/EN/FR: solo se añadió la pestaña Formularios; claves anteriores conservadas.
