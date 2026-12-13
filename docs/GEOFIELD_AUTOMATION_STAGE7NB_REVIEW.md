# 7N-B: asignación interna, acuse y recuperación

Preparación local, 2026-12-13. Exclusivamente Preview; SQL remoto pendiente de autorización exacta.

Tres RPC de servicio: asignar artefacto terminado a un administrador de la organización, declarar el acuse propio y recuperar un recibo propio por tipo/UUID. No implementa todavía bandeja HTTP/UI, envío de correo, notificaciones externas, descarga ni generación de archivos.

Autorización actual en ambas membresías y organización, bloqueo de organización antes de operación/fuentes, UUID original y comparación exacta de plan. Repetición estable antes de validar destinatario/fuente actuales; no concede acceso nuevo a un destinatario revocado. Reutilizar operación con otro actor/contenido/tipo produce conflicto. Otro UUID para la misma asignación o acuse no adopta el recibo anterior.

La asignación conserva un recibo separado del acuse: declarar el acuse no cambia retroactivamente la respuesta original. El acuse solo lo declara el destinatario vigente. Recuperar exige el actor original autorizado y tipo explícito; no enumera recibos de otras personas.

Validación: 64 controles PostgreSQL17.12 nativos, 121 pruebas JavaScript en tres archivos y seis comprobaciones de planes/recibos contra respuestas reales del PostgreSQL local, todos aprobados. Dos sesiones independientes prueban replay simultáneo de la misma asignación y acuse, así como UUIDs distintos compitiendo por la misma asignación. Reversión/reaplicación conserva historia; los cambios temporales en permisos/bucket/estado de fixture se restauran y sus huellas coinciden.

Pruebas locales instalan migraciones reales 6I-A/B, 7N-A y 7N-B sobre interfaces mínimas sintéticas de artefactos/ejecución/storage; no es un ciclo real 7D de subida o descarga ni un piloto de notificaciones. service_role llama las RPC; no puede leer tablas ni ejecutar helpers. No hay cambios de bundle/UI en esta etapa.

Evidencias privadas: outputs/GEOFIELD_AUTOMATION_STAGE7NB_NATIVE_TESTS.json, GEOFIELD_AUTOMATION_STAGE7NB_NATIVE_FIXTURE.json, GEOFIELD_AUTOMATION_STAGE7NB_CONTRACT_TESTS.json y GEOFIELD_AUTOMATION_STAGE7NB_TESTS.json. Base de prueba retirada; servicio local detenido al terminar.

## Contratos y límites

assign_internal_report_delivery exige el plan cerrado7N-A, org/remitente coincidentes con contexto, artefacto/UUID y digest revisados. El trigger7N-A revalida destinatario, éxito de ejecución y bucket privado al crear. acknowledge_internal_report_delivery exige plan de acuse propio y entrega destinada al actor. recover_internal_report_delivery usa tipo delivery/acknowledgement y UUID; solo devuelve la operación original del actor actual autorizado. La API HTTP siguiente deberá derivar ese actor de la sesión verificada, nunca aceptar credenciales de servicio en el cliente.

Las tres RPC son SECURITY DEFINER con search_path vacío y EXECUTE solo service_role; helpers invoker privados y tablas cerradas permanecen así. READ COMMITTED obligatorio y bloqueo de organización serializan ambos espacios de operación. Los recibos tienen horas UTC canónicas de seis decimales y metadatos exactos; no incluyen bucket, object_path, enlaces, correos ni bytes. Los hashes son huellas de metadatos verificados al generar el artefacto, no una nueva prueba de disponibilidad del objeto.

El replay de una asignación ya registrada no crea otra ni vuelve a habilitar un destinatario revocado. Recuperar exige siempre permisos actuales del solicitante de la operación. Un destinatario vigente puede declarar acuse de una asignación histórica aunque el remitente haya perdido acceso. El acuse no certifica lectura humana, integridad de bytes ni descarga.

PT409 distingue operation_conflict, delivery_already_assigned, acknowledgement_already_recorded, artifact_conflict y las guardas de artefacto; P0002 no encontrado; 42501 denegado; 22023 entrada no admitida. Ante 55P03/57014/40P01 o pérdida de respuesta, la siguiente capa debe consultar la misma operación antes de reenviar exactamente su cuerpo/UUID. No sustituir el UUID ni adoptar silenciosamente una asignación previa. SQL no crea una cola de reintentos desatendidos.

La reversión elimina solo tres RPC y cuatro helpers de serialización; conserva asignaciones, acuses, artefactos y sus guardas. No aplica la reversión de fundación7N-A a tablas con historia.
 La siguiente 7N-C deberá añadir lectura autorizada, API HTTP, bandeja y piloto específico sin interpretar un acuse como prueba de lectura del archivo.
