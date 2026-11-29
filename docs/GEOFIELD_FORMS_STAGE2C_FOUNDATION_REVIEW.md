# Fase 2C-A — contrato y almacenamiento durable

Destino exclusivo: Supabase Preview `mujwsfhkocsuuahlrssn`, rama `preview`. SQL todavía sin aplicar. Esta entrega prepara la base; no habilita todavía captura offline, fotos o Formularios en la APK.

## Evidencia de cierre de 2B

El piloto produjo dos versiones publicadas y dos respuestas. Lectura remota del 29/11/2026: v1 `39c0eaf1-542d-4780-ae37-33cdb2d91bb0`, respuesta `add5fafd-62e5-4b8c-ad9b-bb6790d4689e`, Puembo / 2 / false; v2 `2c65ad1c-5aaf-4965-a396-e84bb16ed2b3`, respuesta `b4afdf55-7150-4cd6-a807-daca187e078b`, Sector C / 0 / false. El usuario comprobó que v1 conserva la etiqueta original y compartió el CSV de v2 con cero y FALSE. Ambas versiones usan contrato 1; el número de versión del formulario es independiente del contrato.

## Cambios preparados

Contrato 2 compatible con el contrato 1, sin reescribir versiones publicadas:

- `photo`: respuesta con UUIDs de evidencias, máximo 3 por pregunta y 6 por respuesta. Los bytes se guardan fuera de las respuestas; JPG/PNG, hasta 2 MiB por archivo. Un manifiesto completo no significa que todos los archivos ya estén recibidos.
- `location`: latitud, longitud, precisión en metros y captura declarada UTC. Límites y tipos estrictos; no acredita dónde se tomó una foto ni horas trabajadas.
- `quantity`: valor numérico con ID de unidad. La definición conserva ID, etiqueta, símbolo y decimales del catálogo de Operations de la misma organización. No convierte unidades ni suma cantidades a los avances. Publicar verifica el snapshot contra la unidad activa; leer la respuesta usa siempre el snapshot publicado.

IndexedDB separado `geofield-forms-v2`, sin modificar las bases de Operations/Incidencias ni el journal 2B. Guarda el contexto y esquema exactos; una asignación ya cacheada no puede adoptar otro hash. Cada respuesta se guarda atómicamente con UUID original y fotos como bytes, sin tokens ni URLs privadas. Si IndexedDB falla, la función de guardado rechaza y no envía. La interfaz de 2C-B deberá mostrar el guardado local solo después de que esta transacción termine.

Sincronización en dos etapas: confirmar respuesta, luego cada foto con UUID propio. Reintentar mantiene payload e IDs. Solo una confirmación válida permite liberar los bytes de esa foto; un timeout o confirmación incompleta los conserva. Rechazos 4xx quedan en conflicto/denegado para exportar o archivar expresamente, con datos intactos. Archivar no borra bytes. El cambio de identidad detiene el envío y no muestra otra cola. La exclusión entre pestañas usa Web Locks cuando está disponible; el servidor debe seguir imponiendo idempotencia aunque no exista Web Locks.

## SQL revisable

`GEOFIELD_FORMS_STAGE2C_FOUNDATION_REVIEW.sql`:

1. Amplía solo el CHECK estructural que permite contratos 1 y 2; conserva triggers de inmutabilidad y contenido publicado.
2. Comprueba la unidad canónica al publicar contrato 2, con referencia a la misma organización y lock de lectura.
3. Crea `dynamic_form_photos` con RLS y sin privilegios directos para PUBLIC, anon, authenticated o service_role. No añade RPC ni concede acceso de aplicación en este incremento.
4. Metadatos vinculados por organización a la respuesta y a un UUID de su manifiesto original. Autor, pregunta, ruta, MIME, tamaño y hash son inmutables. Solo permite reserva → confirmación con hora del servidor. Prohíbe DELETE y retroceso de estado.
5. Crea bucket privado `dynamic-form-evidence-preview`, límite 2 MiB y JPG/PNG. No crea políticas de Storage. Si el ID ya existe, falla sin modificarlo. La inspección remota no encontró políticas en storage.objects.

La tabla está deliberadamente cerrada. La confirmación de bytes, autorización contextual y entrega privada se implementarán en la API antes de dar acceso. No se debe conceder SELECT/INSERT directo para resolver esa ausencia. El backend 2B rechaza crear/guardar contrato 2 mientras su integración no esté habilitada. La validación semántica completa sigue siendo responsabilidad del código compartido y la API, no de este CHECK estructural.

## Validación y límites de la evidencia

Pruebas de contrato y cola en Vitest, incluyendo false/0, manifest UUID, datos ocultos, fechas imposibles, unidad incorrecta, reapertura de IndexedDB, identidad, timeout ambiguo, ACK incompleto, bytes pendientes y archivo conservado. SQL probado en PostgreSQL 17 aislado con tablas mínimas de Storage: 32 comprobaciones, incluida reversión vacía e impedimento de reversión con historial v2. No es una prueba HTTP de Storage, navegador offline cerrado ni Android físico.

Reversión revisable separada: solo si no hay versiones contrato 2, metadatos de foto ni objetos del bucket. Mantiene 2A/2B. No usa CASCADE ni borra evidencia para forzar la reversión.

## Integración posterior a esta base

2C-B: editor/renderer de los tres tipos, selección de unidades canónicas, captura de ubicación, preparación de fotos, reserva/subida/confirmación y lectura privada; API con contexto y rol actuales; conectar cola y caché a interfaz, exportación y resolución explícita de pendientes. Conservar el journal 2B y reconciliarlo sin reenvíos duplicados. La captura de pantalla offline y reinicio real del navegador son pruebas pendientes.

2C-C: puente Android con ruta fija `/api/forms`, runtime verificado y sin exponer credenciales a JavaScript; nuevas pruebas nativas y APK candidata. Verificar versión/firma y presentar actualización sin desinstalar ni borrar datos. Instalación solo tras autorización específica. Piloto físico: precargar, desconectar Wi-Fi/datos, guardar foto/ubicación/cantidad, cerrar/reabrir, reconectar y comprobar una sola respuesta y cada evidencia privada. La APK v23 y GPS permanecen intactos en esta entrega.

Documentación consultada: [control de acceso de Storage](https://supabase.com/docs/guides/storage/security/access-control). Las políticas controlan el acceso; un bucket privado por sí solo no reemplaza la autorización de la API.

Regresión completa: 523 pruebas/53 archivos, cero fallos. Ajuste final de validación seguido por 72 pruebas específicas/4 archivos, cero fallos. SQL SHA256: CC678585C0876C21F4B46C3158B724192A5BFAC71D6F4C2745DB672A937F9C56.
