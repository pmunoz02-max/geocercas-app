# Evolution 3A + 3B — Instalación controlada y certificación conjunta Preview

## Resultado
**GO para cerrar el piloto conjunto 3A/3B en Preview**, con alcance explícito: recepción HTTP real Android, persistencia fuera de geocerca, recibo y reintento idempotente de la RPC instalada. No equivale a habilitación permanente, certificación de Producción, rendimiento masivo o una transición física ENTER/EXIT. Las pruebas locales anteriores de eventos se reutilizan; el piloto no inventó una transición.

## Proyecto, instalación e integridad
- Proyecto verificado ACTIVE_HEALTHY: mujwsfhkocsuuahlrssn, db.mujwsfhkocsuuahlrssn.supabase.co, PostgreSQL17.6. Rama preview, sin main/DEMO/Producción ni promoción.
- Preflight READ ONLY: tipos/columnas e índice único org/user/client_position_id compatibles; sin triggers de posiciones/eventos que contradigan el fixture; contrato geocercas2D ready=true. Constraints existentes compatibles, FK de eventos hacia geofences.
- Única migración instalada: 20261229150239_evolution_3b_gps_ingestion_preview.sql, SHA256 2eb1cda288402465b8def340f4d19fb32919dd6debedc2a716633c05acc2beba. No reinstalación de migraciones anteriores.
- SECURITY DEFINER postgres; search_path vacío/UTC; EXECUTE service_role/postgres, anon/authenticated rechazados. Cinco tablas privadas con RLS forzada y sin SELECT/escritura directa service_role. Instalación inicialmente con enabled_orgs=0.
- Baseline 2026-12-29T15:51:00.472217Z:32418 posiciones, MD5 d7b8c15e8b181de5a2dabb7603bf30b3;0 eventos. Conteo/huella idénticos inmediatamente después de instalar y después del piloto sobre todas las filas anteriores al baseline. No alteración de UUID, coordenadas, timestamps, historial, geocercas, asignaciones, cuotas o permisos históricos.
- No cambios de flujo de consentimiento, emisión o renovación runtime; se usa la sesión Android ya autorizada, no credenciales artificiales. No se expone token ni hash de acceso en este informe.

## Publicación acreditada
Código 5a76025833f1a88d43016fd62f05a7a6c0a19224 publicado solo origin/preview. Vercel Ready, deployment dpl_5QeWwvxckBheYL5CnroYG8dGgNoF, alias preview.tugeocercas.com. GEOFIELD_GPS_3B_ENABLED=true se aplicó únicamente a Preview/rama preview; no a Producción ni Development.

Política piloto habilitada a 2026-12-29T15:56:59.561392Z únicamente en pruebatugeo ea4f7ebc-651a-48b9-9ac3-b0bdbee1db9a:full_route,2 confirmaciones,0 segundos de permanencia. Actor tracker 49715346-0f7b-4f81-9286-c27000263c0b; sesión d214d8f7-5f05-4de4-aafa-0fbccf221f37 activa/no revocada y vigente. QuitoA sigue vigente hasta2027-02-07 y frecuencia5min; no se modificó esa asignación en este paso.

## Captura real y recibo
- Android adquirió muestra 2026-12-29T15:57:11.962578Z, source tracker-native-android, client_position_id 9355dd01-b2dc-42bb-86c6-31ab3d79c92b.
- POST /api/send-position real a preview.tugeocercas.com; Vercel Network acredita HTTP200/665ms y User Agent Android12 TECNO CH7n. Request njnq5-1798559833613-8af0a972ad03; log01MB18A7JP6ZQP1E0FHVNA7GW6,15:57:13.686Z; ambiente y rama preview, deployment de código3B correcto.
- Persistencia real a15:57:14.151931Z: posición2480d8a6-b837-44b3-8114-6f02de236de8; recibo99133a78-f901-4bfd-b48c-9b1af586bc8d, stored=true,duplicate=false,idempotency=client_uuid,evaluation=processing_time_context,events_created=0. Identidades y hora original coherentes.
- Evaluación SQL con la geometría canónica de QuitoA0504daca-3d69-4175-985d-179ed71a874b:inside=false. Se demuestra almacenamiento fuera de geocerca sin cambiar coordenadas/geometría. El badge Seguimiento activo por sí solo no fue usado como evidencia de persistencia.

## Reintento controlado y conservación
Se llamó una vez a la RPC desplegada con el **raw_payload persistido exacto** y el hash de la sesión vigente resuelto dentro de PostgreSQL. No se extrajo token/hash al operador, no se reconstruyó JSON ni se inventó muestra. El reintento se acredita en RPC real, no se afirma haber forzado un segundo POST HTTP desde el teléfono (ADB no tenía dispositivo conectado).

Respuesta: mismo receipt_id y position_id,stored=true,duplicate=true,events_created=0. Fingerprint MD5 raw_payload89ded1f31669d5e96343dc571edaa500 antes/después. Consulta independiente15:57:48.067274Z:una posición para el UUID,un recibo para la posición,cero eventos del recibo. El recibo original permanece duplicate=false; la respuesta de reintento no lo reescribe.

Cierre SQL a16:03:20.814687Z:17 posiciones piloto,17 recibos,cero claves UUID duplicadas,cero eventos;una sola fila para el UUID de muestra. Las32418 posiciones originales conservan su huella MD5. El cero de eventos es esperable en baseline sin transición demostrada y no se interpreta como prueba física de entrada/salida.

## Cierre operativo y recuperación
Política piloto deshabilitada,enabled_orgs=0 a16:03:20Z; posiciones,recibos,contexto y eventos conservados. Sin fallo material ni necesidad de retirar esquema o restaurar datos. Vercel exigió verificación de identidad para editar el interruptor; completada por código aportado por el usuario, sin registrar el código en archivos. GEOFIELD_GPS_3B_ENABLED=false guardado solo Preview/rama preview. El commit documental de cierre provoca el despliegue que hace efectivo ese apagado y retorna al receptor3A inside_only. No activación permanente de3B ni automatización.

Durante el intervalo entre apagado de política y despliegue OFF,3B falla cerrado503; no se confirma una muestra no almacenada. No se borran colas móviles. No se afirma que cualquier cliente antiguo preserve muestras tras cualquier error: esa garantía no fue objeto del piloto.

Para nueva activación: mantener el esquema instalado,verificar runtime/consentimiento y alcance; habilitar política del org y flag solo preview, sin reinstalar migración. Ante fallo material, flagOFF y parada preservadora documentada; no borrar recibos ni retirar esquema después de uso.

## Comprobaciones imprescindibles
- Preflight y verificación SQL remotos de esta instalación correctos; integridad previa conservada.
- 35/35 pruebas focalizadas3B en2 archivos,exit0; npm run build exit0 (11.82s). Se reutilizan54/54 SQL locales y194/194 pruebas del bloque local ya acreditadas,sin nuevas rondas innecesarias.
- Sin modificaciones de Producción/main/DEMO,SQL ajeno,datos históricos,Storage,planes o cobros.

## Alcance residual no bloqueante
El reintento remoto fue RPC real con sesión Android existente,no inyección/reenvío por ADB. El piloto no certifica recorridos físicos multitransición ni carga prolongada. Legacy sin identidad/tiempo estables conserva sus límites documentados; no se deduplica por cercanía. No se amplía3B permanentemente por el éxito del piloto.
