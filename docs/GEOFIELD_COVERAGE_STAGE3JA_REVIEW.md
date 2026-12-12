# 3J-A: atribución histórica GPS por persona y período

Preparada el 11 de diciembre de 2026, America/Guayaquil. Primera entrega del siguiente pendiente funcional tras 3I-C: lectura paginada de diagnósticos históricos sobre observaciones existentes. Solo revisión local, no aplicada ni publicada. Preview objetivo mujwsfhkocsuuahlrssn. SHA256 del SQL exacto: cbf65b7acc03dff17ea792dc71ee590044838bd455536939b011095969ae8c4e.

## Contrato y límites

Nueva RPC read_gps_attribution_page(org,actor,user,from,to,max_accuracy=50,limit=10,cutoff=null,before_at=null,before_id=null). Identidad administrativa vigente en ambas tablas, organización activa/no suspendida y claim de servicio; incluso para páginas vacías. EXECUTE exclusivo service_role; no acceso directo de anon/authenticated ni tablas nuevas. Reutiliza read_gps_observed_attribution sin cambiar su política ni permisos.

Una persona por consulta, intervalo de hora declarada [from,to), máximo 24 horas; precisión1–1000m, páginas1–10. Orden recorded_at DESC/id DESC, continuación por tupla estricta y una fila extra para detectar has_more sin COUNT global. La continuación exige corte de recepción explícito y fecha/UUID completos. No se exige pertenencia actual del trabajador para ocultar su historia; los permisos corresponden al gestor. No filtra asignaciones/geocercas/actividad por estado actual.

Devuelve schema_version/policy_version1, kind gps_attribution_page, org/user, extremos, received_before, snapshot_at, time_basis declared_recorded_at_unverified, consistency statement_snapshot_only, umbral/límite, items con contratos3I-A completos, page_counts por los cinco estados, has_more y next(before_at,before_id) o null. Conteos solo de página; no total del intervalo ni avance laboral. Mala precisión y simulación se conservan como excluded. Estados unknown/ambiguous/unmatched no se eliminan ni resuelven por prioridad arbitraria. Sin coordenadas ni geometrías en la respuesta.

El alcance es observaciones con identidad user_id coincidente, recorded_at dentro del intervalo y recepción created_at <= corte. Filas sin hora declarada o recepción no son seleccionables en esta búsqueda temporal; no se promete inventario de todo GPS malformado. El corte excluye llegadas posteriores, pero NO congela actualizaciones/borrados de filas, cambios de historial o permisos entre llamadas. Una página comparte instantánea de sentencia; varias páginas NO son un informe inmutable ni un replay. La API futura deberá vincular el cursor a actor/org/persona/intervalo/calidad/corte/límite y repetir permisos. La huella individual permite detectar cambios al reconsultar el punto; no certifica consistencia global.

Máximo diez diagnósticos y una fila de anticipación; límite de respuesta2,5MB, configuración de timeout10s en función,15s instalación y2s bloqueo. Se propagan errores de lectores/tamaño en vez de devolver una página parcial engañosa. La API siguiente debe imponer plazo/cancelación propios; la configuración SQL por función no reemplaza un plazo externo. El EXPLAIN remoto de selección equivalente usa el índice user_id/recorded_at existente; no mide costo de diez diagnósticos completos ni garantiza rendimiento máximo. No añade índice por conjetura.

## Verificación

55 controles PostgreSQL17.5 WASM aprobados: paginación con empates, límites, cursores parciales/fuera de rango, intervalo semiabierto, llegada tardía/corte conservado, cinco estados históricos mediante fixtures, aislamiento de organización, doble membresía/revocación, roles/claim, contrato compartido de diagnósticos, snapshot de página, fuentes intactas, rollback/reaplicación. Lectores históricos reales; operador espacial sustituido por rectángulo sintético. No equivale a PostGIS nativo, prueba física o carrera entre páginas. Evidencia privada outputs/GEOFIELD_COVERAGE_STAGE3JA_LOCAL_CHECKS.json.

80 pruebas de regresión JS de contrato/API3I-A/B aprobadas en dos archivos; no cambios de interfaz ni necesidad de nueva compilación web.

Preflight de solo lectura Preview: lector3I-A presente, lector nuevo ausente,47 versiones de asignación/15 geometrías/15 referencias intactas. Sin migración remota, escrituras de negocio, captura GPS, push, APK o Producción. Rollback separado elimina solamente nueva RPC, conservando fuentes y lectores anteriores; requiere autorización propia si se ejecuta fuera de pruebas locales.

## Próximas puertas

El documento maestro exige autorización del SQL concreto antes de migrar. Tras aprobación del archivo outputs/GEOFIELD_COVERAGE_STAGE3JA_REVIEW.sql, aplicar exclusivamente Preview y verificar metadatos/denegaciones/lectura existente. Después3J-B API autenticada y contrato cerrado;3J-C interfaz/listado y resumen explícito de página. Agrupación histórica por cuadrilla requiere diseño temporal propio; no unir a la cuadrilla actual. La falta de muestra GPS real posterior al inicio histórico sigue pendiente y no se fabrica. No acredita horas, asistencia, trabajo, hectáreas ni movimiento exclusivamente peatonal.

Referencias revisadas: https://supabase.com/changelog.md y https://supabase.com/docs/guides/database/functions. No cambios relevantes observados para este contrato PostgreSQL cerrado.
