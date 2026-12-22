# FIX-02G.4C.4 — evidencia fotográfica por ámbito

Solo PostgreSQL local aislado. No se llama a Supabase remoto ni a la API de Storage; no hay bytes de imagen, URLs, subidas, descargas ni borrados de fotografías. Los objetos de prueba son únicamente filas inventadas de un catálogo PostgreSQL, manipuladas temporalmente dentro del laboratorio y restauradas con ROLLBACK.

```text
python supabase/verification/operations_reconciliation_fix02g4a/run-local.py supabase/verification/operations_reconciliation_fix02g4c4/original-127-results.json
python supabase/verification/operations_reconciliation_fix02g4c4/run-regressions.py
# Solo los nuevos escenarios y fixtures originales sintéticos:
python supabase/verification/operations_reconciliation_fix02g4c4/run-regressions.py --photo-only
```

El adaptador conserva las 493 aserciones anteriores: 127 originales, 70 adversariales, 39 de 4C.1, 56 de 4C.2 y 201 de 4C.3. Configura únicamente contenedor y salida y añade las regresiones nuevas antes del finally. No edita los cinco archivos originales ni sus expectativas. Sus SHA se comprueban antes/después en existing-test-checksums.json. La suite adversarial conserva visibles los fallos de ADV-08/09; no se suman repeticiones como pruebas diferentes.

Resultados: original-127-results.json, original-70-results.json, regression-results.json, new-regression-results.json, receipt-event-results.json y photo-evidence-results.json. focused/ contiene resultados de la ejecución focalizada. El contenedor usa imagen cacheada postgres:17-alpine, network none, sin puertos ni montajes, memoria/CPU/PIDs limitados y se elimina en finally.

## Contrato

photo_evidence es null fuera de attach_photo. Para fotos:

- historical_receipt: recibo confirmado según P, estructura completa, relaciones y eventos; el catálogo puede mostrar objeto presente o ausente.
- metadata_without_valid_receipt: metadatos visibles en org/foto/avance/actor exactos, sin confirmación válida de la operación solicitada.
- orphan_object: objeto en la ruta canónica autorizada sin metadatos visibles ni confirmación válida. No confirma la operación.
- no_evidence: sin recibo válido, metadatos visibles ni objeto en la ruta solicitada. El campo receipt sigue distinguiendo absent de not_verified si existe una solicitud defectuosa; no afirma inexistencia global de solicitudes.
- unverifiable: catálogo sin autorización de lectura o no disponible. object_present es null, nunca una ausencia inventada.

storage.status distingue present/absent/not_authorized/unavailable. verification=catalog_only y bytes_integrity=unverified siempre. uploader_verified=false: la ruta no acredita quién subió el objeto ni prueba sus bytes. actor_context_verified indica únicamente autorización del contexto org/avance/sesión/actor. metadata_identity_and_hash_match comprueba las identidades filtradas, ruta, SHA declarado, MIME, tamaño y ubicación; no es un digest de bytes descargados. request_hash_match pertenece al contrato P histórico, que conserva el payload original.

Los errores de autorización del contexto padre siguen devolviendo SQLSTATE 42501 antes de inspeccionar Storage, tanto para UUID ajenos existentes como inexistentes. No se devuelve photo_evidence en ese error. Esto se distingue de una inspección autorizada cuyo catálogo resulta no verificable.

El helper privado ya no sigue storage_path arbitrario: observa únicamente su ruta canónica derivada de los metadatos y devuelve null si esa ruta no coincide. El lector observa independientemente la ruta derivada del cuerpo normalizado de P: org/avance/foto/sha256.ext, con UUID canónicos. No lista prefijos, no sigue rutas ajenas y no devuelve filas ni URLs de objetos. Una discrepancia de metadatos produce advertencia y nunca eleva el estado a confirmed.

La prueba de falta de autorización del catálogo utiliza dentro de una transacción local revertida un propietario técnico NOLOGIN de prueba, con permisos de lectura del contexto público y sin acceso a Storage. La transacción restaura propietario, grants y rol; no modifica permisos de aplicación ni de la propuesta. Se comprueba su restauración y se compara el catálogo de permisos antes/después de lecturas. Otras pruebas revocan membresía/persona temporalmente, manipulan metadatos sintéticos o simulan una tabla de catálogo no disponible. Nada se aplica remotamente.

ADV-08 y ADV-09 siguen fuera de alcance. El informe DOCS contiene el dictamen global y resultados.
