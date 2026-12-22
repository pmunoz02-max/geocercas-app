# FIX-02G.4B — auditoría adversarial independiente de la entrega SQL

ID: GEO-2026-12-21-fix02g4b-preview-audit.

## Dictamen

**NO-GO para aplicar FIX-02G.4A en Supabase Preview.** Se ejecutaron 70 pruebas adicionales en PostgreSQL 17.11: 55 superadas y 15 fallidas, agrupadas en nueve hallazgos. Las 127 pruebas anteriores no se utilizaron como garantía de seguridad ni se alteraron. La suite adversarial mantiene sus fallos visibles y termina con exit code 1. No es un fallo oculto del ejecutor ni una suite convertida artificialmente en verde.

No se reprodujo un hallazgo crítico o alto. Hay seis hallazgos de gravedad media y tres bajos. Se recomienda corregir ADV-01 a ADV-06 antes de aplicar y resolver/documentar los tres bajos. La implementación no se modificó durante la auditoría.

## Entorno y evidencia

- Rama de trabajo: preview. No se hizo commit, push ni deploy.
- No se ejecutó SQL remoto ni se accedió a Producción, al navegador o a IndexedDB real.
- Un contenedor PostgreSQL temporal, imagen cacheada, network none, sin puertos/montajes del host, con datos inventados. Eliminado al terminar.
- SQL auditado: `supabase/migrations/20261221053000_operations_reconciliation_fix02g4a_preview.sql`.
- SHA-256 antes/después: `ab82e737ac7652cfa1cb7ec21125844fc7037fec410f5c9415ef83b3cb714a94`.
- Suite nueva: `supabase/verification/operations_reconciliation_fix02g4b/run-adversarial.py`.
- Resultados completos: `supabase/verification/operations_reconciliation_fix02g4b/adversarial-results.json`.
- Se verificaron hashes de instalación, rollback, validación, ejecutor 4A, resultados 4A e informe 4A: intactos. Los cambios previos del checkout se conservaron.
- Las pruebas de Storage usan exclusivamente catálogo sintético, no bytes ni servicio Storage real. kg/tm reales no se consultaron ni tocaron.

## Hallazgos medios

### ADV-01 — Oráculo de existencia de recursos ajenos (3 pruebas)

Con un actor A autorizado sobre su contexto propio, consultar un UUID nuevo de sesión/avance/foto devuelve `not_found_as_of`, mientras sustituirlo por el UUID existente de otro actor B de la misma organización devuelve SQLSTATE 42501. No se obtuvo el contenido del recibo ajeno, pero la diferencia revela si existe ese UUID protegido.

Ubicación: comprobaciones de colisión ajena en la RPC, líneas 215-216 y 226. Las pruebas usan solicitudes nuevas y filas legítimas; no hay corrupción del ledger ni permisos privilegiados concedidos al actor atacante.

Corrección recomendada: uniformar la observación de objetivos no visibles y objetivos ausentes dentro del contexto autorizado, sin devolver recibos de otros actores. `not_found_as_of` debe seguir limitado al ámbito autorizado, no afirmar inexistencia global.

### ADV-02 — UUID válidos en mayúsculas no se reconcilian (1 prueba)

`save_operations_core` aceptó una unidad con el UUID textual en mayúsculas y produjo un recibo válido. La inspección encontró la solicitud con el mismo hash, pero devolvió `evidence_incomplete / invalid_receipt`: compara el UUID textual original con el texto canónico minúsculo del recibo.

Ubicación: helper `operations_reconciliation_receipt_valid`, comparaciones de identificadores como texto (por ejemplo líneas 18-19; el patrón aparece en más acciones).

Corrección recomendada: comparar identidades como UUID tipados manteniendo intacto el JSON original usado en el hash. No normalizar destructivamente el cuerpo ni cambiar el algoritmo C/W/E/D/P.

### ADV-03 — Reinterpretación de capturas históricas según reloj/TZ actuales (2 pruebas)

1. La RPC original de dispositivo aceptó `captured_at: "now"` y persistió ambas evidencias. La lectura posterior tiene ambos hashes coincidentes, pero vuelve a interpretar `now` en el instante de la inspección y devuelve `device_evidence_mismatch`.
2. Un timestamp absoluto sin zona, aceptado y guardado en una sesión UTC, deja de reconciliarse al inspeccionarlo con TimeZone America/Guayaquil.

Ubicación: comparación de device.captured_at con un nuevo cast del texto de entrada en la línea 244. Son datos aceptados por el escritor SQL original, no cambios manuales en las tablas. El caso `now` concierne a ejecución; no se afirma que el validador HTTP de fotos acepte ese valor.

Corrección recomendada: no reinterpretar el significado histórico con el reloj o la configuración actuales. Vincular la solicitud exacta y la captura persistida con sus dos hashes y procedencia; tratar de forma explícita los textos históricos relativos o sin zona, conservándolos y sin fabricar fechas nuevas.

### ADV-04 — Prerrequisitos de altas aplicados incorrectamente a bajas (3 pruebas)

Se contrastó cada caso con el escritor original dentro de una transacción local revertida:

- `set_participant(active:false)` acepta desactivar una persona no vigente; el lector marca personal como requisito incumplido.
- `set_crew_member(active:false)` permite cerrar la pertenencia de una persona no vigente; el lector marca el mismo incumplimiento.
- `bind_participant_crew(crew_id:null)` permite quitar la atribución de un participante inactivo en borrador; el lector exige que esté activo.

Ubicación: reglas genéricas de actividad/vigencia en líneas 127-128, independientemente de la intención de la acción. `can_dispatch:false` y el requisito adicional unknown evitan que estas observaciones se conviertan por sí solas en autorización de escritura, pero los resultados de prerrequisitos no equivalen a las RPC originales.

Corrección recomendada: distinguir incorporación/activación de retirada/desvinculación y aplicar solo sus requisitos correspondientes.

### ADV-05 — Ciertos recibos corruptos se consideran confirmados (2 pruebas)

Inyección de fallos limitada al ledger sintético del laboratorio:

- `progress.version` cambiado de número 1 a string "1": el SQL lo convierte a bigint y devuelve confirmed. El validador JavaScript existente devuelve false para ese mismo recibo.
- `session.participant_id` cambiado por otro participante: se conserva confirmed; esa relación inmutable no se contrasta para record_progress.

Ubicación: helper, especialmente línea 48, y validación relacional del recibo antes de devolverlo.

**Precondición importante:** estas dos pruebas necesitan corrupción previa/escritura privilegiada en el ledger. No demuestran que un usuario sin permisos pueda modificarlo ni constituyen una escalada de privilegios. Sí muestran un hueco de integridad al tratar históricos defectuosos.

Corrección recomendada: tipos numéricos estrictos y comprobación de las relaciones inmutables relevantes. Conservar el recibo defectuoso como evidencia; no corregirlo mediante coerción y etiquetarlo como confirmado.

### ADV-06 — Objeto huérfano indistinguible de ausencia total (1 prueba)

Se dejó un objeto de catálogo Storage en la ruta determinística de una foto propia, sin fila work_progress_photos ni recibo. Esta situación puede ocurrir tras una subida cuyo paso SQL no se confirmó. La respuesta de entidades/advertencias fue idéntica a la obtenida sin ese objeto: no consulta el catálogo cuando falta la fila fotográfica.

Ubicación: entidad photo (línea 77) y generación de advertencias (línea 256).

No hubo confirmación falsa y no se eliminó evidencia. Es una carencia funcional para diagnosticar subidas inciertas/huérfanas.

Corrección recomendada: observar separadamente objeto, metadatos y ledger, bajo autorización del avance propio; indicar orfandad como advertencia, nunca como confirmación ni como autorización de borrado/subida.

## Hallazgos bajos

### ADV-07 — Evento contradictorio no advertido (1 prueba)

Al cambiar únicamente el action de un evento sintético de record_progress a execution:finish, la lectura conservó confirmed y warnings vacío. Solo comprueba que exista algún evento para esa clave, no su coherencia (línea 251).

Precondición: corrupción privilegiada del evento; no es un ataque de un usuario sin permisos. El ledger válido puede seguir siendo la evidencia principal, pero debe advertirse la contradicción en vez de presentarla como auditoría sin incidencias.

### ADV-08 — Error de fecha no normalizado (1 prueba)

`captured_at: "NOT_A_TIMESTAMP"` devuelve SQLSTATE 22007 y contexto interno PL/pgSQL. El manejador final de la RPC solo normaliza 22P02, 22003 y 22008 (línea 264).

No se reprodujo filtración de datos ajenos: el texto revelado era el input del propio llamante. Falta homogeneizar el contrato de error y asegurar que una futura API no reenvíe contexto SQL. La API de reconciliación todavía no existe.

### ADV-09 — RESTRICT no detecta consumidores PL/pgSQL indirectos (1 prueba)

Una vista dependiente sí bloqueó el rollback completo de forma atómica, como corresponde. En cambio, una rutina PL/pgSQL de prueba que llama al lector mediante cuerpo string no crea la dependencia necesaria en pg_depend. El rollback tuvo éxito y dejó ese consumidor con error 42883; la reinstalación lo recuperó.

Es un riesgo operativo futuro, no un consumidor defectuoso ya presente en la entrega. No se perdió historia ni se usó CASCADE.

Corrección recomendada: no afirmar que RESTRICT protege todos los consumidores posteriores; inventariar/coordinarlos antes de revertir y preservar la reinstalación como recuperación.

## Controles que resistieron las pruebas

- C/W/E/D/P coinciden con cálculos independientes; el orden de claves no cambia el resultado y los cambios de descriptor no recuperan recibos.
- Separación por organización incluso con el mismo UUID de operación y un actor legitimamente miembro de dos organizaciones.
- Denegación a no miembros, anon, authenticated y rol heredado de authenticated; helpers y tablas históricas cerrados a service_role.
- Propietario postgres; solo la entrada es SECURITY DEFINER; los cuatro cuerpos son STABLE con search_path vacío. PUBLIC sin EXECUTE sobre la entrada.
- Relaciones temporales maliciosas no suplantan las tablas calificadas con public.
- Transacciones realmente READ ONLY y fingerprints de contenido sin efectos laterales de las lecturas.
- Snapshot de identidad/entidades consistente: una revocación se confirmó entre dos lecturas de un mismo statement mediante barrera controlada del laboratorio; ambas lecturas vieron el mismo snapshot y el siguiente statement negó el acceso.
- Ausencia de espera por bloqueo explícito sobre la fila de membresía; revocación comprometida denegada en el siguiente statement.
- Rol viewer denegado, pérdida del rol tracker deniega runtime, y el mismo autor con rol admin web conserva acceso a su propia ejecución.
- Revocar EXECUTE de la nueva RPC tiene efecto; identidad de actor inyectada en data se rechaza.
- Actor incorrecto o padre de avance incorrecto dentro del recibo se detectan en los controles de corrupción correspondientes; contradicciones de acción/received_at del dispositivo también se rechazan.
- Rollback con dependencia de vista es atómico, no borra datos y la reinstalación recupera el recibo previo.

## Límites de la conclusión

No es una auditoría de Auth, token runtime, Android o HTTP extremo a extremo. El lector recibe p_actor/p_runtime del backend confiable y no recibe un token: la expiración/revocación de sesiones runtime y la membresía de compatibilidad siguen siendo comprobaciones de la API existente, igual que en los escritores. No se declara que esas comprobaciones estén realizadas dentro de SQL ni que una API nueva ya las integre.

Las pruebas con corrupción se identifican explícitamente y no se confunden con explotación por usuarios sin permiso. El oráculo de existencia no devolvió los recibos completos ajenos. No hay un hallazgo reproducido de escrituras del lector ni de filtración entre organizaciones. El catálogo Storage local no certifica bytes ni el proveedor real.

## Próximo paso recomendado

No aplicar esta versión en Preview. Corregir ADV-01 a ADV-06 en una fase autorizada, revisar ADV-07 a ADV-09, y ejecutar las regresiones adversariales junto con los contratos originales. Esta auditoría no implementa ninguna corrección ni modifica el dictamen histórico de pruebas 4A; aporta un dictamen posterior de preparación para aplicación.
