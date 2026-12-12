# 3K-C: lectura y composición histórica por cuadrilla

Preparada el 12 de diciembre de 2026. Exclusivamente Supabase Preview `mujwsfhkocsuuahlrssn`. No aplicada ni publicada.

SQL: `outputs/GEOFIELD_COVERAGE_STAGE3KC_REVIEW.sql`. SHA256 `3d8516632ee968f05e496d31df37643a8a145cc987c9accbac7dd9b1ac1d3207`.

Tres lectores STABLE SECURITY DEFINER, search_path vacío, accesibles solo por service_role con claim de servicio y actor administrativo vigente en ambas tablas de membresía. Rechazan organización suspendida, actor ajeno y fechas futuras/no finitas. No abren tablas privadas ni modifican captura, GPS, órdenes o fuentes.

- read_crew_membership_history: catálogo de hasta 2.000 identidades observadas, incluidas eliminadas; detalle de una pertenencia a una fecha con versión, huella, intervalo y snapshot guardado. Catálogo usa última etiqueta observada, no etiqueta válida para cualquier fecha.
- read_user_observed_crews: reconstruye candidatas desde versiones guardadas al instante declarado. Intervalo [joined_at,left_at); excluye tombstones, otros usuarios conocidos y períodos cerrados. Conserva identidades/estados desconocidos. Deduplica cuadrillas, conserva pertenencias; varias cuadrillas son ambiguas y metadatos contradictorios impiden resolver. Cualquier identidad histórica todavía no observada impide afirmar un resultado completo. Sin sustitución por datos actuales.
- read_gps_observed_crew_context: conserva diagnóstico GPS existente y pertenencia histórica al mismo recorded_at. Contextos independientes; no atribuye trabajo a una orden. GPS excluido no infiere cuadrilla. Prioridad conservadora unknown, unmatched, ambiguous, resolved; ambos diagnósticos permanecen visibles.

Antes de activación/primera observación o después de parada devuelve unknown. Snapshot por sentencia, no hora certificada de commit. Hora GPS declarada/no verificada. No acredita horas, asistencia, hectáreas ni trabajo. crew_source_version se devuelve como texto decimal para preservar bigint.

Límites: 2.000 identidades por organización, respuesta máxima 2.500.000 bytes; falla explícitamente sin truncar. Configuración de statement_timeout 10s en funciones; la futura API deberá imponer su propio plazo HTTP/consulta. Sin total de personas o superficie de cuadrilla.

Validación: 25 controles en PostgreSQL 17 nativo Windows con captura 3K-B real y fuentes sintéticas (permisos, baseline, renombrado, cambio de usuario, borrado, duplicación por cuadrilla, intervalo, read-only, parada, rollback/reaplicación). La composición nativa usa un stub GPS explícito, no PostGIS. Otros 16 controles PostgreSQL WASM ejecutan la cadena histórica real 3I-A/3H-B y nuevos lectores, con fixture espacial rectangular: resolución, ambigüedad, contradicción, conservación de nombres, calidad, límite 2.001 y snapshot común. No equivalen a prueba nativa completa PostGIS ni muestra física positiva. Evidencias locales GEOFIELD_COVERAGE_STAGE3KC_NATIVE.json y GEOFIELD_COVERAGE_STAGE3KC_LOGICAL.json. Servidor nativo detenido; bases sintéticas eliminadas.

Rollback independiente elimina únicamente estos tres lectores; conserva versiones, captura activa y lectores anteriores. No ejecutado remotamente. Requiere autorización separada si se utiliza.

Pendiente: autorización exacta del SQL y verificación de solo lectura en Preview; después API HTTP autenticada con validadores de contrato, interfaz y piloto. No hay interfaz nueva ni push solicitado por esta entrega.

Preflight remoto de solo lectura: tres funciones nuevas ausentes; captura sigue activa, stopped_at nulo y dos versiones iniciales conservadas.
