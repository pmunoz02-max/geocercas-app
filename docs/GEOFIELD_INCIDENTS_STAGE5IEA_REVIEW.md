# GeoField 5I-E-A — base cerrada de fotos de formularios de incidencias

## Estado y autorización

REVISIÓN. SQL no aplicado. Destino único previsto: Supabase Preview mujwsfhkocsuuahlrssn. La instrucción avanzar autoriza preparar esta entrega; se requiere autorización del SQL concreto antes de ejecutarlo. No hay deploy funcional ni cambios de API/UI, respuestas existentes, usuarios, GPS, APK o Producción.

## Entrega concreta

Tabla nueva `incident_form_photos`, RLS activada, cero políticas y todos los privilegios directos revocados para PUBLIC/anon/authenticated/service_role. Bucket nuevo `incident-form-evidence-preview`, privado, JPG/PNG, límite2097152 bytes (2MiB). Sin políticas nuevas de Storage ni URL pública. Una colisión de ID o nombre aborta toda la migración y no modifica el bucket existente.

Cada registro guarda ID, organización, respuesta original, campo, autor, MIME, tamaño, SHA256, ruta determinista y estado reserved/ready. FK compuesta conserva ámbito de organización; el autor debe coincidir con el de la respuesta original. El trigger invoker privado tiene search_path vacío y ninguna ejecución concedida. Verifica la definición original schema2 y campo photo, manifiesto con referencia al ID exactamente una vez, máximo declarado1–3 y ruta org/incidencia/respuesta/campo/foto. Índices para consulta por respuesta y FK de autor.

La identidad y los metadatos no se editan; el único cambio permitido es reserved→ready una vez. Se exige un objeto del bucket/ruta con tamaño y MIME coincidentes; la hora confirmada la fija el servidor. No se borran registros. El hash queda declarado aquí: NO se acredita la imagen ni sus bytes por comprobar solo metadata. La API futura debe verificar bytes, firma de imagen y SHA256 antes de confirmar.

## Límites y siguiente etapa

5I-D-B sigue rechazando referencias de foto; 5I-D-C sigue sin selector de fotos. Esta base no permite a clientes subir ni leer ni reservar registros. No reemplaza ni enlaza fotos de órdenes o la evidencia general de incidencias. No cambia respuestas inmutables ni crea avances de trabajo.

5I-E-B deberá integrar RPC/API de reserva y confirmación idempotentes, autorización vigente del actor/organización/incidencia, validación semántica compartida de visibilidad/preguntas, carga con upsert=false, recuperación ante resultado incierto, verificación binaria/hash y lectura privada con URLs cortas. El replay no debe generar referencias distintas ni duplicar respuestas. 5I-E-C incorporará interfaz y piloto autenticado; offline y Android posteriores. No se certifican estas funciones futuras con esta entrega.

## Rollback

Archivo separado de revisión; nunca automático. Rechaza ejecución si hay metadatos o cualquier objeto del bucket. Bloquea tablas implicadas durante la comprobación y exige configuración original del bucket; no borra archivos ni respuestas. Elimina solo base vacía de esta etapa. No usa CASCADE.

## Evidencia local y remota

Baseline leído en Preview: incidencias3, respuestas1, operaciones1, vínculos2, fotos de formularios de órdenes6. Tabla y bucket nuevos ausentes; cuatro buckets anteriores privados. storage.objects sin políticas. Hashes y algoritmo reproducible en GEOFIELD_INCIDENTS_STAGE5IEA_BASELINE.json.

Pruebas PostgreSQL17 en Docker --network none con datos sintéticos. Se reutilizan SQL originales de etapas previas; dependencias de Storage, unidades y respuestas de órdenes tienen stubs mínimos locales. No es prueba de subida real a Supabase Storage, URLs firmadas ni autorización de la API futura. Sin llamadas de escritura remotas. El resultado detallado y SHA256 del SQL se adjuntan al concluir.

## Fuentes técnicas

- [Supabase Storage access control](https://supabase.com/docs/guides/storage/security/access-control): bucket privado, control por RLS y necesidad de mantener claves privilegiadas en servidor.
- [Supabase changelog](https://supabase.com/changelog.md): revisado durante esta preparación; no se ejecutan cambios de plataforma, CLI, SDK o rama remota de base.

Resultado final: 74 comprobaciones aprobadas. SHA256 exacto del SQL: `e220b7d5c54143c0e92477b0fd7d821bb43c707d8d2c57605582cb4558bdd6e5`. SQL sin aplicar; no hay subida real de fotos en esta etapa.

2026-11-30 — SQL exacto autorizado aplicado exclusivamente en Preview, migración20261130210442. RLS y cero políticas/grants directos verificados; nueve accesos reales SELECT/INSERT/función privada denegados para anon/authenticated/service_role. Bucket privado JPG/PNG2MiB y cero objetos/metadatos. Hashes anteriores de incidencias/respuestas/vínculos/fotos de órdenes/funciones públicas intactos; comparación de advisors sin avisos nuevos. 74 pruebas locales previas conservadas. Captura de fotos todavía no habilitada: siguiente5I-E-B RPC/API. Sin APK ni Producción. Evidencia GEOFIELD_INCIDENTS_STAGE5IEA_APPLIED.json.
