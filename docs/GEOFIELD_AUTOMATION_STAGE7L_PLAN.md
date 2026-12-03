# 7L — Ciclos persistentes antes de ejecución periódica

2026-12-02. Continuación del piloto 7K-D-B completado en Preview. El lote del navegador ya conserva comandos y recibos, pero no constituye una infraestructura para ejecutar sin una pestaña abierta. La siguiente entrega empieza por coordinación persistente; la activación periódica tendrá su propia puerta explícita.

## Entregas

1. **7L-A:** dos tablas cerradas de ciclos/reservas y auditoría, restricciones de concurrencia, permisos denegados y reversión vacía. SQL exacto sujeto a autorización antes de aplicarlo en Preview.
2. **7L-B:** RPC de adquisición, recuperación y cierre idempotentes. Actor derivado de la sesión, operación estable, bloqueo de fila y comparación de versión/token en la misma transacción que cada efecto. Registro durable por candidata antes de escribir; reutilizar los recibos de 7J-F. El esquema 7L-A por sí solo no implementa este coordinador.
3. **7L-C:** API autenticada e interfaz de ejecución supervisada, con recibos y recuperación tras interrupción. Piloto antes de habilitar ejecución sin supervisión.
4. **7L-D:** configuración por organización desactivada por defecto, identidad delegada explícita, límites de carga y corte de emergencia. Base cerrada A, RPC/control atómico B e interfaz/piloto C; ver GEOFIELD_AUTOMATION_STAGE7LD_PLAN.md. Solo después de revisar y autorizar esa entrega se podrá conectar un disparador periódico exclusivamente de Preview.

El primer trabajador se limitará a materializar; el despacho de programaciones, generación de archivos, distribución y retención seguirán teniendo contratos separados. No encadenarlos implícitamente al terminar un ciclo.

2026-12-03 — Después del cierre 7L-E se preparó el diseño 7L-F en GEOFIELD_AUTOMATION_STAGE7LF_PLAN.md: Cron interno con una transacción acotada por tick, lista explícita de organizaciones, deduplicación por minuto, rotación global, bloqueo ante ciclos inciertos y materialización atómica sin despacho. Contrato de estado actual versionado antes de instalar, cortes y piloto temporal con topes explícitos. Solo diseño; no hay SQL nuevo aplicado ni job instalado/activo. Siguiente: 7L-F-A, base cerrada y pruebas locales.

## Contrato inicial

Una organización admite como máximo un ciclo `running`, incluso si su reserva ha caducado. Debe recuperarse ese ciclo o cerrarse explícitamente; empezar otro no permite saltar una incertidumbre. El minuto UTC del servidor deduplica inicios de la misma organización. La identidad de operación, creador, organización, tipo y fecha inicial son inmutables.

Reserva de 60 segundos, tres adquisiciones como máximo y plazo absoluto de diez minutos. Recuperar exige expiración, versión siguiente y un token nuevo generado por el servidor. El proceso anterior pierde el derecho a terminar o escribir. Esta garantía requiere que 7L-B compruebe y bloquee ciclo/versión/token al efectuar cada materialización; comprobar el token en una petición anterior no basta. No extender la reserva indefinidamente con heartbeats.

Completar exige reserva y creador vigentes. Un gestor vigente puede detener un ciclo cuyo creador perdió acceso; después de caducar solo se acepta el motivo `lease_expired`. Los terminales son inmutables. La auditoría conserva la fila exacta por versión. `completed` expresa cierre de coordinación, no prueba de informes, despacho o entrega.

El futuro coordinador procesará una sola página de hasta cinco reglas/candidatas por ciclo, con consulta y ventanas del servidor. Antes de convertir ese límite en un servicio periódico se deberá resolver la equidad entre páginas (no reiniciar siempre por los UUID más bajos), reanudación de selecciones y preservación de operaciones inciertas. El ledger existente seguirá impidiendo recrear la misma regla/fecha después de cancelarla.

## Límites de esta preparación

7L-A no incorpora RPC pública, permisos directos de servicio, filas de configuración, tareas cron, HTTP, trabajador, selección, materialización o despacho. No cambia las reglas pausadas del piloto ni sus programaciones canceladas. No certifica disponibilidad, rendimiento de un trabajador periódico ni funcionamiento en Android. Producción y facturación quedan fuera.

Cierre7L-A2026-12-02: SQL exacto autorizado/aplicado exclusivamente Preview, migration20261202165704. Pruebas remotas revertidas,30 denegaciones directas, tablas nuevas vacías y hashes previos intactos. Siguiente7L-B; ninguna ejecución periódica habilitada.

Preparación7L-B2026-12-02: contrato RPC y journal/planes implementados y verificados con133 controles locales sin red. RPC HTTP/UI siguen en7L-C. SQL exacto pendiente de autorización y aplicación; no se habilita ejecución periódica. Ver GEOFIELD_AUTOMATION_STAGE7LB_REVIEW.md.

Cierre7L-B2026-12-02: SQL exacto autorizado/aplicado Preview, migration20261202171533. Materialización/replay/recuperación y cierre verificados con candidata temporal en transacción revertida.45 denegaciones directas/4 RPC y hashes intactos; tablas de coordinación vacías. Siguiente7L-C HTTP/interfaz y piloto. No habilita ejecución periódica.

Actualización7L-C2026-12-02: HTTP/interfaz publicadas y pilotos autenticados de ciclo vacío y candidata positiva completados. Persistencia tras cierre real, recuperación GET y reclaim después de caducidad natural verificados; ciclo positivo completado v3/intento2 con una sola programación, después cancelada, y regla pausada v3.184 pruebas locales/12 recorridos handler→PostgreSQL/build2669 conservados. La puerta7L-D de configuración y límites sigue pendiente; no activar un disparador periódico como consecuencia de este cierre. Ver GEOFIELD_AUTOMATION_STAGE7LC_REVIEW.md y outputs/GEOFIELD_AUTOMATION_STAGE7LC_POSITIVE_PILOT.json.

Cierre7L-D-A2026-12-02: SQL exacto autorizado/aplicado Preview, migration20261203023502. Configuración/eventos0/0 después de prueba temporal revertida; corte, versiones, límites, auditoría y30 denegaciones remotas verificados. Hashes de datos/funciones anteriores intactos y109 controles locales conservados. Siguiente7L-D-B RPC y control atómico; no hay disparador periódico ni integración de política en el runtime todavía.
