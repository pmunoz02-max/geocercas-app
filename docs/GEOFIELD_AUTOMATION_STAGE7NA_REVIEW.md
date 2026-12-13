# 7N-A: base cerrada para distribución interna

Preparación local, 2026-12-13. Continúa la brecha de distribución del plan maestro. Primera modalidad propuesta: asignación de un informe privado terminado a un administrador vigente de la misma organización, con acuse declarado separado. No envía correo, mensajes ni archivos; no configura destinos externos ni ejecuta informes.

Dos registros inmutables: asignación interna del artefacto y acuse del destinatario. Solo artefactos CSV/XLSX existentes con ejecución succeeded y bucket privado; datos de formato, huellas, tamaño y fechas derivados del servidor. El destinatario y remitente deben tener ambas membresías administrativas vigentes. Una misma solicitud/destinatario admite una sola asignación; un acuse por asignación. La hora del dispositivo no se usa como recepción.

RLS, sin políticas ni privilegios para roles de aplicación, helpers SECURITY INVOKER privados, FKs por organización e índices de soporte. Sin RPC ni API/UI activas. La futura lectura/descarga deberá revalidar al lector y la integridad real del objeto; este registro de metadatos no demuestra disponibilidad actual del archivo, entrega externa, lectura humana ni descarga.

La reversión se permite solo vacía, sin borrar historial. Siguiente 7N-B: RPC atómicas, idempotencia/recuperación y permisos actuales; después HTTP, bandeja y piloto autorizado. API futura debe cotejar el artefacto y SHA256 revisados antes de insertar; debe adquirir organización antes de operaciones/fuentes y preservar la operación original.

SQL exacto pendiente de autorización exclusivamente en Preview mujwsfhkocsuuahlrssn. Validación: 48 controles PostgreSQL17.12 nativos y 129 pruebas JavaScript en tres archivos aprobados. Concurrencia en sesiones independientes: una asignación y un acuse únicos ante dos inserciones simultáneas. Derivación de metadatos/horas, pertenencias, aislamiento de organización, canales cerrados, estados no terminados, bucket público, inmutabilidad, acceso denegado y reversión vacía/no vacía verificados. Regresiones de solicitudes y trabajador existentes incluidas. Sin nueva UI ni cambio de bundle de aplicación.

La prueba nativa instala la migración nueva y las migraciones reales de autorización6I-A/B sobre una base aislada. Las interfaces de artefactos, ejecuciones y storage son fixtures mínimos sintéticos compatibles con las columnas/UNIQUE referidas de7D: no es una prueba del ciclo real de subida, descarga o notificación. Ningún archivo ni mensaje enviado. Huellas de artefactos/ejecuciones de fixture idénticas al finalizar. El rol postgres con claim sintético permite probar los triggers, no acredita una API de servicio activa; service_role continúa sin acceso directo.

Evidencias privadas outputs/GEOFIELD_AUTOMATION_STAGE7NA_NATIVE_TESTS.json y GEOFIELD_AUTOMATION_STAGE7NA_TESTS.json. PostgreSQL local detenido y base sintética retirada al terminar.

Las dos FKs de artefacto (org/job y UUID de artefacto) se complementan con el trigger que exige su identidad exacta; no se añade ninguna clave ni índice a tablas existentes. La API futura deberá rechazar SHA256 revisada distinta, comprobar destinatario antes de nueva asignación y recuperar por operación original, sin reejecutar un informe ni conceder nuevos permisos por ser destinatario. El acuse solo lo puede declarar el destinatario actual autorizado y no certifica lectura de bytes.
 Sin escrituras remotas, publicación, destinatarios reales, cron, ubicación, Android ni Producción.
