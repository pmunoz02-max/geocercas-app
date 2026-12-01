# 7J-A — Fundación cerrada de reglas periódicas

2026-12-01. Propuesta exclusivamente para Preview mujwsfhkocsuuahlrssn. SQL aún no aplicado. No modifica las programaciones únicas7I ni la interfaz/API publicada. No instala cron, resolutor, ocurrencias, trabajador, entregas externas o retención automática.

Dos tablas nuevas: operation_automation_recurrences y su historial operation_automation_recurrence_events. RLS activa sin políticas y sin privilegios directos PUBLIC/anon/authenticated/service_role. Tres helpers privados SECURITY INVOKER, search_path vacío, UTC y sin EXECUTE cliente. FKs compuestas impiden referencias entre organizaciones; índices para referencias y selección futura por organización.

Definición diaria o semanal (un día ISO1–7), hora local sin zona y zona IANA explícita, fechas locales inclusivas y fin obligatorio hasta366 días desde el inicio. Inicio desde hoy local hasta90 días; ventana de1–1440 minutos. Máximo25 reglas no retiradas por organización, incluidas pausadas, con advisory lock para inserciones concurrentes. Todas nacen pausadas/version1. La plantilla es una solicitud original7B con sus versiones congeladas; se copia su hash y se exige fuente vigente. Esto repite la misma consulta original, no un período móvil ni las versiones más recientes.

La zona de recurrencia es independiente de la zona de presentación del informe almacenada en la plantilla. No se deduce de navegador/organización ni se cambia retroactivamente. Política almacenada: omitir hora inexistente durante salto DST, ejecutar una sola vez en el instante anterior cuando la hora se repite, y omitir ocurrencias perdidas sin recuperación masiva. Estas políticas no calculan ni generan nada en7J-A. El resolutor7J-B debe probar DST, zonas con cambios de30 minutos y cruces de fecha antes de habilitar materialización.

Identidad, creador, plantilla/hash, fechas y definición son inmutables. Para cambiar configuración se retirará la regla y se creará otra. Estados paused↔active, cualquiera→retired; retired terminal. Cada transición exige versión consecutiva y actor owner/admin vigente según el helper existente7B. Activar revalida creador original, fuentes y fecha final; un admin vigente puede pausar/retirar aunque el creador pierda acceso o la fuente quede obsoleta. Cambiar el actor o la hora sin transición no está permitido.

Cada versión genera automáticamente una instantánea completa inmutable con actor/hora de servidor. El guard de auditoría exige igualdad con la fila vigente. DELETE y TRUNCATE bloqueados en ambas tablas; rollback sin CASCADE solo con ambas vacías y bajo ACCESS EXCLUSIVE para evitar carreras. Con historia, el rollback aborta.

Verificación local: script local-test.py contra PostgreSQL17 en contenedor desechable con --network none, dependencias mínimas sintéticas y migraciones previas7A/7B/7C/7I-A. Verifica permisos, integridad/auditoría, estados, fuentes/membresías, cupo con dos sesiones y rollback. No certifica integración remota ni cálculo DST. La comprobación remota de solo lectura confirmó ambas tablas propuestas ausentes y conservó7 programaciones terminales/0 pendientes/9 solicitudes/3 artefactos.

Siguiente puerta: autorización del SQL exacto antes de migrar Preview. Después, verificar aislamiento y preservación de datos remotamente.7J-B se limitará primero al contrato de lectura y resolución determinista; idempotencia/materialización y ejecución supervisada requieren entregas posteriores. No habilitar cron por inferencia.

Referencias consultadas: [PostgreSQL17 fecha/hora](https://www.postgresql.org/docs/17/functions-datetime.html), [changelog Supabase](https://supabase.com/changelog.md). No se actualizan SDK ni configuración de Supabase en esta entrega.

Resultado:91 comprobaciones aprobadas, cero fallos. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JA_SQL_TESTS.json. SHA256 del SQL exacto: 1235773dd5582dc8ec61eac6e82d86d127afadbf2aeb7d15ecfdb3177b541e4b. No requiere build porque no hay cambios de aplicación.

2026-12-01 — SQL exacto autorizado/aplicado exclusivamente Preview mujwsfhkocsuuahlrssn: automation_stage7ja_preview /20261201163044, SHA2561235773dd5582dc8ec61eac6e82d86d127afadbf2aeb7d15ecfdb3177b541e4b. Verificadas creación pausada, activación/pausa/retiro, cuatro instantáneas, rechazo terminal, RLS y helpers cerrados;30 denegaciones directas reales para anon/authenticated/service_role. Transacción de pruebas revertida; reglas/eventos0/0, programaciones7/solicitudes9/artefactos3 y hashes previos idénticos.91 pruebas locales conservadas. Sin cron, resolutor, ocurrencias, trabajador o Producción. Siguiente7J-B: contrato de lectura y resolución determinista. Evidencia outputs/GEOFIELD_AUTOMATION_STAGE7JA_APPLIED.json.

